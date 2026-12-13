import { useState } from 'react';
import { Text } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { SignOutButton } from '@/features/auth/SignOutButton';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { useToast } from '@/ui/toast/ToastProvider';

import { reactivateAccount } from './accountApi';

/** Where a paused account lands when it signs in again: reactivate, or sign out. */
export function ReactivateScreen() {
  const { refresh } = useAuth();
  const showToast = useToast();
  const [busy, setBusy] = useState(false);

  async function reactivate() {
    setBusy(true);
    try {
      await reactivateAccount(getSupabase());
      await refresh();
    } catch (cause) {
      console.error('No se pudo reactivar la cuenta', cause);
      showToast('No pudimos reactivar tu cuenta. Probá de nuevo.', 'error');
      setBusy(false);
    }
  }

  return (
    <Screen>
      <ScreenHeader title="Tu cuenta está desactivada" subtitle="¿Reactivarla?" />
      <Card>
        <Text className="font-body text-body text-ink">
          Si la reactivás, vuelve todo como estaba, menos las reservas que se cancelaron al
          desactivarla.
        </Text>
        <Button
          label="Reactivar mi cuenta"
          block
          loading={busy}
          onPress={() => void reactivate()}
        />
      </Card>
      <SignOutButton />
    </Screen>
  );
}
