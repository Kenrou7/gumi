import { useState } from 'react';

import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { ConfirmModal } from '@/ui/ConfirmModal';
import { useToast } from '@/ui/toast/ToastProvider';

import { signOutEverywhere } from './accountApi';

/** Closes the session on every device (useful after losing a phone). Asks first. */
export function SignOutEverywhere() {
  const showToast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    try {
      await signOutEverywhere(getSupabase());
    } catch (cause) {
      console.error('No se pudo cerrar la sesión en todos los dispositivos', cause);
      showToast('No pudimos cerrar las sesiones. Probá de nuevo.', 'error');
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        label="Cerrar sesión en todos los dispositivos"
        variant="ghost"
        onPress={() => setConfirming(true)}
      />
      {confirming ? (
        <ConfirmModal
          title="¿Cerrar sesión en todos lados?"
          message="Vas a salir de Gumi en este y en todos tus otros dispositivos. Para volver a entrar vas a necesitar un código por mail."
          confirmLabel="Sí, cerrar todas"
          dismissLabel="No, quedarme"
          busy={busy}
          onConfirm={() => void confirm()}
          onClose={() => setConfirming(false)}
        />
      ) : null}
    </>
  );
}
