import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { loadMyBusinesses } from '@/features/myBusinesses/myBusinessesApi';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { TextLink } from '@/ui/TextLink';
import { useToast } from '@/ui/toast/ToastProvider';

import { deactivateAccount, signOutEverywhere } from './accountApi';
import { deactivationWarning } from './accountLogic';

/** A teacher can't pause the account while they run a business (pausing it comes first). */
function TeacherBlocked() {
  return (
    <View className="gap-1">
      <Text className="font-body text-body text-inkSoft">
        Para desactivar tu cuenta primero tenés que pausar o cerrar tu comercio.
      </Text>
      <TextLink standalone label="Ir a Ajustes" href="/ajustes" />
    </View>
  );
}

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

  if (!confirming) {
    return (
      <Button label="Desactivar mi cuenta" variant="ghost" onPress={() => setConfirming(true)} />
    );
  }
  return (
    <View className="gap-2">
      <Text className="font-body text-body text-ink">{deactivationWarning(upcoming)}</Text>
      <View className="flex-row flex-wrap gap-2">
        <Button label="Sí, desactivar" loading={busy} onPress={() => void confirm()} />
        <Button
          label="No, quedarme"
          variant="ghost"
          disabled={busy}
          onPress={() => setConfirming(false)}
        />
      </View>
    </View>
  );
}

export function DeactivateAccount({ isTeacher }: { isTeacher: boolean }) {
  return isTeacher ? <TeacherBlocked /> : <DeactivateForm />;
}
