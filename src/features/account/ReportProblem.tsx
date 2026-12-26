import { usePathname } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, Text, useWindowDimensions, View } from 'react-native';

import { useAuth, useUserId } from '@/features/auth/AuthProvider';
import { PanelModal } from '@/features/schedule/PanelModal';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { ModalHeader } from '@/ui/ModalHeader';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';

import { sendFeedback } from './accountApi';
import {
  FEEDBACK_KIND_LABELS,
  FEEDBACK_MAX_LENGTH,
  buildFeedbackContext,
  contextLines,
  feedbackErrorMessage,
  validateFeedbackMessage,
  type FeedbackKind,
} from './feedbackLogic';

const KINDS: FeedbackKind[] = ['problem', 'suggestion'];

function deviceDescription(): string {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined') return navigator.userAgent;
  return `${Platform.OS} ${String(Platform.Version)}`;
}

function KindPicker({
  value,
  onChange,
}: {
  value: FeedbackKind;
  onChange: (kind: FeedbackKind) => void;
}) {
  return (
    <View accessibilityRole="radiogroup" className="flex-row self-stretch gap-2">
      {KINDS.map((kind) => {
        const selected = kind === value;
        return (
          <Pressable
            key={kind}
            accessibilityRole="radio"
            accessibilityLabel={FEEDBACK_KIND_LABELS[kind]}
            accessibilityState={{ selected }}
            onPress={() => onChange(kind)}
            className={`min-h-touch flex-1 items-center justify-center rounded-pill px-4 ${
              selected ? 'bg-raspberryPressed' : 'bg-raspberrySoft'
            }`}
          >
            <Text
              className={`font-bodyStrong text-body ${selected ? 'text-white' : 'text-raspberry'}`}
            >
              {selected ? '✓ ' : ''}
              {FEEDBACK_KIND_LABELS[kind]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function ContactCheckbox({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel="Pueden contactarme por mail"
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      className="min-h-touch flex-row items-center gap-3 self-stretch"
    >
      <View
        className={`h-6 w-6 items-center justify-center rounded-input border-2 ${
          checked ? 'border-raspberry bg-raspberry' : 'border-outline bg-surface'
        }`}
      >
        {checked ? <Text className="font-bodyStrong text-small text-white">✓</Text> : null}
      </View>
      <Text className="flex-1 font-body text-body text-ink">Pueden contactarme por mail</Text>
    </Pressable>
  );
}

function SentContext({ lines }: { lines: string[] }) {
  return (
    <View className="gap-1 self-stretch rounded-input bg-raspberrySoft p-3">
      <Text className="font-bodyStrong text-small text-ink">Con tu mensaje enviamos:</Text>
      {lines.map((line) => (
        <Text key={line} className="font-body text-caption text-inkSoft">
          {line}
        </Text>
      ))}
    </View>
  );
}

/** Lets anyone report a problem or leave a suggestion; the app attaches where they were and what device. */
export function ReportProblem() {
  const showToast = useToast();
  const userId = useUserId();
  const { access } = useAuth();
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<FeedbackKind>('problem');
  const [message, setMessage] = useState('');
  const [contactOk, setContactOk] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [thanks, setThanks] = useState(false);

  const ready = access.status === 'ready';
  const context = buildFeedbackContext({
    pathname,
    role: ready ? access.role : 'sin definir',
    commit: process.env.EXPO_PUBLIC_APP_COMMIT,
    device: deviceDescription(),
    width,
  });

  async function send() {
    const found = validateFeedbackMessage(message);
    setError(found);
    if (found || !userId) return;
    setBusy(true);
    try {
      await sendFeedback(getSupabase(), userId, { kind, message, contactOk, context });
      setMessage('');
      setContactOk(false);
      setOpen(false);
      setThanks(true);
    } catch (cause) {
      // The text stays in the form so a bad connection doesn't lose it.
      console.error('No se pudo enviar el reporte', cause);
      showToast(feedbackErrorMessage(cause), 'error');
    } finally {
      setBusy(false);
    }
  }

  function close() {
    setError(undefined);
    setOpen(false);
  }

  return (
    <View className="gap-2">
      {thanks ? (
        <Text accessibilityLiveRegion="polite" className="font-bodyStrong text-body text-ink">
          ¡Gracias! Lo vamos a leer.
        </Text>
      ) : null}
      <Button
        block
        label="Reportar un problema o sugerir algo"
        variant="secondary"
        onPress={() => {
          setThanks(false);
          setOpen(true);
        }}
      />
      {open ? (
        <PanelModal onClose={busy ? () => undefined : close} dirty={message.trim().length > 0}>
          <ModalHeader
            title="Reportar un problema o sugerir algo"
            disabled={busy}
            onClose={close}
          />
          <KindPicker value={kind} onChange={setKind} />
          <TextField
            label={kind === 'problem' ? 'Qué pasó' : 'Qué te gustaría'}
            value={message}
            onChangeText={setMessage}
            error={error}
            hint={`${message.trim().length}/${FEEDBACK_MAX_LENGTH}`}
            multiline
            numberOfLines={5}
            maxLength={FEEDBACK_MAX_LENGTH + 200}
          />
          <ContactCheckbox checked={contactOk} onChange={setContactOk} />
          <SentContext lines={contextLines(context)} />
          <View className="flex-row flex-wrap gap-2">
            <Button label="Enviar" loading={busy} onPress={() => void send()} />
            <Button label="Cancelar" variant="ghost" disabled={busy} onPress={close} />
          </View>
        </PanelModal>
      ) : null}
    </View>
  );
}
