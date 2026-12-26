import { useEffect, useState } from 'react';

import { useAuth } from '@/features/auth/AuthProvider';
import { loadMyBusinesses } from '@/features/myBusinesses/myBusinessesApi';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { ConfirmModal } from '@/ui/ConfirmModal';
import { useToast } from '@/ui/toast/ToastProvider';

import { deactivateAccount, signOutEverywhere } from './accountApi';
import { deactivationWarning } from './accountLogic';
import { TeacherBlocked } from './TeacherBlocked';

/** Pauses the account after spelling out what happens (future bookings are cancelled). */
function DeactivateForm() {
  const showToast = useToast();
  const { refresh } = useAuth();
  const [confirming, setConfirming] = useState(false);
  const [upcoming, setUpcoming] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!confirming) return;
    loadMyBusinesses(getSupabase())
      .then((rows) => setUpcoming(rows.reduce((sum, row) => sum + row.upcomingBookings, 0)))
      .catch((cause: unknown) => console.error('No se pudieron contar las reservas', cause));
  }, [confirming]);

  async function confirm() {
    setBusy(true);
    try {
      await deactivateAccount(getSupabase());
      await signOutEverywhere(getSupabase());
    } catch (cause) {
      console.error('No se pudo desactivar la cuenta', cause);
      showToast('No pudimos desactivar tu cuenta. Probá de nuevo.', 'error');
      // The pause may have gone through before the sign-out failed: re-read the state.
      await refresh().catch(() => undefined);
      setBusy(false);
    }
  }

  return (
    <>
      <Button label="Desactivar mi cuenta" variant="ghost" onPress={() => setConfirming(true)} />
      {confirming ? (
        <ConfirmModal
          title="¿Desactivar tu cuenta?"
          message={deactivationWarning(upcoming)}
          confirmLabel="Sí, desactivar"
          dismissLabel="No, quedarme"
          busy={busy}
          onConfirm={() => void confirm()}
          onClose={() => setConfirming(false)}
        />
      ) : null}
    </>
  );
}

/** `blocked`: a teacher whose business is still active has to pause it first. */
export function DeactivateAccount({ blocked }: { blocked: boolean }) {
  return blocked ? <TeacherBlocked action="desactivar" /> : <DeactivateForm />;
}
