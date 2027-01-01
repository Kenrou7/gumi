import { useState } from 'react';
import { Text, View } from 'react-native';

import { PanelModal } from '@/features/schedule/PanelModal';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { ModalHeader } from '@/ui/ModalHeader';
import { useToast } from '@/ui/toast/ToastProvider';

import { startPremiumTrial } from './planApi';
import { trialErrorMessage } from './planLogic';

type Props = {
  businessId: string;
  onClose: () => void;
  /** The trial started: the caller reloads the plan. */
  onStarted: () => void;
};

/**
 * Offer of the 14-day premium trial. Pressing the main button is the consent: the trial never
 * starts by itself, asks for no card and does not renew.
 */
export function TrialOfferModal({ businessId, onClose, onStarted }: Props) {
  const showToast = useToast();
  const [busy, setBusy] = useState(false);

  async function start() {
    setBusy(true);
    try {
      await startPremiumTrial(getSupabase(), businessId);
      showToast('¡Empezó tu prueba premium de 14 días!', 'success');
      onStarted();
      onClose();
    } catch (error) {
      console.error('No se pudo empezar la prueba premium', error);
      showToast(trialErrorMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <PanelModal onClose={busy ? () => undefined : onClose}>
      <ModalHeader title="Probá premium 14 días gratis" onClose={onClose} disabled={busy} />
      <Text className="font-body text-body text-ink">
        Probá el plan Intermedio: hasta 500 clientes activos y hasta 5 packs. Sin tarjeta.
      </Text>
      <Text className="font-body text-caption text-inkSoft">
        Es una sola vez por comercio y nunca se activa sola. Al terminar, volvés al plan Gratis
        salvo que te suscribas.
      </Text>
      <View className="flex-row flex-wrap gap-2">
        <Button label="Probar 14 días gratis" loading={busy} onPress={() => void start()} />
        <Button label="Ahora no" variant="ghost" disabled={busy} onPress={onClose} />
      </View>
    </PanelModal>
  );
}
