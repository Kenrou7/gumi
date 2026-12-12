import { useState } from 'react';
import { Text, View } from 'react-native';

import { useSessionIdentity } from '@/features/auth/AuthProvider';
import { isCompleteCode, normalizeCode } from '@/features/auth/validation';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';

import { confirmEmailChange, requestEmailChange } from './accountApi';
import {
  canChangeEmail,
  emailChangeErrorMessage,
  signInMethodLabel,
  validateNewEmail,
} from './accountLogic';

type Step = 'idle' | 'newEmail' | 'code';

/** Shows the mail; code sign-ins can change it (code to the new mail), Google accounts cannot. */
export function EmailSection() {
  const { email, provider } = useSessionIdentity();
  const showToast = useToast();
  const [step, setStep] = useState<Step>('idle');
  const [newEmail, setNewEmail] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  function cancel() {
    setStep('idle');
    setNewEmail('');
    setCode('');
    setError(undefined);
  }

  async function sendCode() {
    const found = validateNewEmail(newEmail, email);
    setError(found);
    if (found) return;
    setBusy(true);
    try {
      await requestEmailChange(getSupabase(), newEmail);
      setCode('');
      setStep('code');
    } catch (cause) {
      console.error('No se pudo pedir el cambio de mail', cause);
      setError(emailChangeErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    setBusy(true);
    try {
      await confirmEmailChange(getSupabase(), newEmail, code);
      cancel();
      showToast('Listo, cambiamos tu mail.', 'success');
    } catch (cause) {
      console.error('No se pudo confirmar el cambio de mail', cause);
      setError(emailChangeErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="gap-2">
      <Text className="font-bodyStrong text-small text-ink">Mail</Text>
      <Text selectable className="font-body text-body text-ink">
        {email}
      </Text>
      <Text className="font-body text-caption text-inkSoft">{signInMethodLabel(provider)}</Text>
      {!canChangeEmail(provider) ? (
        <Text className="font-body text-caption text-inkSoft">Lo maneja tu cuenta de Google.</Text>
      ) : step === 'idle' ? (
        <Button label="Cambiar mail" variant="secondary" onPress={() => setStep('newEmail')} />
      ) : step === 'newEmail' ? (
        <View className="gap-3">
          <TextField
            label="Mail nuevo"
            value={newEmail}
            onChangeText={setNewEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            textContentType="emailAddress"
            error={error}
          />
          <Button label="Enviarme el código" loading={busy} onPress={() => void sendCode()} />
          <Button label="Cancelar" variant="ghost" disabled={busy} onPress={cancel} />
        </View>
      ) : (
        <View className="gap-3">
          <Text className="font-body text-body text-inkSoft">
            Escribí el código de 6 dígitos que enviamos a {newEmail.trim()}. Tu mail cambia recién
            cuando lo confirmás.
          </Text>
          <TextField
            label="Código"
            value={code}
            onChangeText={(text) => setCode(normalizeCode(text))}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={12}
            autoFocus
            error={error}
          />
          <Button
            label="Confirmar mail"
            loading={busy}
            disabled={!isCompleteCode(code)}
            onPress={() => void confirm()}
          />
          <Button label="Cancelar" variant="ghost" disabled={busy} onPress={cancel} />
        </View>
      )}
    </View>
  );
}
