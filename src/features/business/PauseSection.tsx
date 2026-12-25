import { useState } from 'react';
import { Text, View } from 'react-native';

import { PanelModal } from '@/features/schedule/PanelModal';
import { notifyPrefsChanged } from '@/lib/prefsChanged';
import { getSupabase } from '@/lib/supabase/client';
import { useBusinessVocabulary } from '@/features/vocabulary/useBusinessVocabulary';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { useToast } from '@/ui/toast/ToastProvider';

import { setBusinessPaused } from './businessApi';
import { pauseWarning, pausedMessage } from './pauseLogic';

type Props = {
  businessId: string;
  paused: boolean;
  onChange: (paused: boolean) => void;
};

/** Pause or reactivate the business. Pausing is also the way out for a teacher leaving the app. */
export function PauseSection({ businessId, paused, onChange }: Props) {
  const showToast = useToast();
  const { booker } = useBusinessVocabulary(businessId);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function apply(next: boolean) {
    setBusy(true);
    try {
      const cancelled = await setBusinessPaused(getSupabase(), businessId, next);
      showToast(next ? pausedMessage(cancelled) : 'Reactivamos tu comercio.', 'success');
      onChange(next);
      // Perfil (already mounted) decides if the account can be left from this state.
      notifyPrefsChanged();
      setConfirming(false);
    } catch (error) {
      console.error('No se pudo cambiar el estado del comercio', error);
      showToast('No pudimos cambiar el estado del comercio. Probá de nuevo.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <Text accessibilityRole="header" className="font-heading text-title text-ink">
        Pausar el comercio
      </Text>
      {paused ? (
        <>
          <Text className="font-body text-body text-ink">
            Tu comercio está pausado: no aparece en Explorar ni recibe reservas.
          </Text>
          <Button
            label="Reactivar comercio"
            variant="secondary"
            loading={busy}
            onPress={() => void apply(false)}
          />
        </>
      ) : (
        <>
          <Text className="font-body text-body text-inkSoft">
            Si querés dejar de recibir reservas un tiempo (o desactivar o eliminar tu cuenta),
            pausalo primero.
          </Text>
          <Button label="Pausar comercio" variant="secondary" onPress={() => setConfirming(true)} />
        </>
      )}
      {confirming ? (
        <PanelModal onClose={busy ? () => undefined : () => setConfirming(false)}>
          <Text accessibilityRole="header" className="font-heading text-title text-ink">
            ¿Pausar tu comercio?
          </Text>
          <Text className="font-body text-body text-ink">{pauseWarning(booker)}</Text>
          <View className="flex-row flex-wrap gap-2">
            <Button label="Sí, pausar" loading={busy} onPress={() => void apply(true)} />
            <Button
              label="No, dejarlo activo"
              variant="ghost"
              disabled={busy}
              onPress={() => setConfirming(false)}
            />
          </View>
        </PanelModal>
      ) : null}
    </Card>
  );
}
