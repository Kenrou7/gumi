import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { Platform, Text } from 'react-native';

import { useUserId } from '@/features/auth/AuthProvider';
import { PanelModal } from '@/features/schedule/PanelModal';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { ModalHeader } from '@/ui/ModalHeader';

import { readDeviceState, resyncThisDevice } from './pushDevice';
import { PUSH_OWNER_KEY, PUSH_PROMPT_DISMISSED_KEY, shouldOfferAfterBooking } from './pushLogic';
import { usePushOfferRequests } from './pushPromptStore';
import { usePushDevice } from './usePushDevice';

/** Signing in on a browser the same account had turned on: the server row follows the account. */
function useResyncOnSignIn() {
  const userId = useUserId();
  useEffect(() => {
    if (Platform.OS !== 'web' || !userId) return;
    AsyncStorage.getItem(PUSH_OWNER_KEY)
      .then((owner) => (owner === userId ? resyncThisDevice(getSupabase()) : undefined))
      .catch((cause: unknown) => console.error('No se pudo reactivar los avisos', cause));
  }, [userId]);
}

/** After a booking, once per device: explain what push is for, then ask the browser. */
function useOfferAfterBooking() {
  const requests = usePushOfferRequests();
  const handled = useRef(0);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (requests === handled.current) return;
    handled.current = requests;
    Promise.all([readDeviceState(), AsyncStorage.getItem(PUSH_PROMPT_DISMISSED_KEY)])
      .then(([state, dismissed]) => setOpen(shouldOfferAfterBooking(state, dismissed === '1')))
      .catch((cause: unknown) => console.error('No se pudo preparar el aviso de push', cause));
  }, [requests]);
  return { open, close: () => setOpen(false) };
}

function PushPromptModal({ onClose }: { onClose: () => void }) {
  const { enable, busy } = usePushDevice();
  const [failed, setFailed] = useState(false);

  function remember() {
    AsyncStorage.setItem(PUSH_PROMPT_DISMISSED_KEY, '1').catch((cause: unknown) =>
      console.error('No se pudo guardar la elección de avisos', cause),
    );
  }

  async function activate() {
    const allowed = await enable();
    // A "no" in the browser dialog counts as an answer: don't ask again after the next booking.
    remember();
    if (allowed) onClose();
    else setFailed(true);
  }

  return (
    <PanelModal
      onClose={() => {
        remember();
        onClose();
      }}
    >
      <ModalHeader
        title="¿Te avisamos?"
        onClose={() => {
          remember();
          onClose();
        }}
      />
      <Text className="font-body text-body text-ink">
        Activá los avisos en este dispositivo y te mandamos una notificación 30 minutos antes de
        cada reserva y cuando algo cambie, aunque tengas la app cerrada.
      </Text>
      <Text className="font-body text-caption text-inkSoft">
        Podés desactivarlos cuando quieras desde Ajustes.
      </Text>
      {failed ? (
        <Text accessibilityRole="alert" className="font-body text-body text-ink">
          No se activaron. Si cambiás de idea, podés hacerlo desde Ajustes.
        </Text>
      ) : null}
      <Button
        label="Activar avisos"
        icon="notifications-outline"
        loading={busy}
        onPress={() => void activate()}
      />
    </PanelModal>
  );
}

/** Mounted once under the providers: push housekeeping that no single screen owns. */
export function PushHost() {
  useResyncOnSignIn();
  const offer = useOfferAfterBooking();
  if (Platform.OS !== 'web' || !offer.open) return null;
  return <PushPromptModal onClose={offer.close} />;
}
