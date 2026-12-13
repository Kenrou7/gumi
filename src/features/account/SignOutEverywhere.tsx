import { useState } from 'react';
import { Text, View } from 'react-native';

import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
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

  if (!confirming) {
    return (
      <Button
        label="Cerrar sesión en todos los dispositivos"
        variant="ghost"
        onPress={() => setConfirming(true)}
      />
    );
  }
  return (
    <View className="gap-2">
      <Text className="font-body text-body text-ink">
        Vas a salir de Gumi en este y en todos tus otros dispositivos. Para volver a entrar vas a
        necesitar un código por mail.
      </Text>
      <View className="flex-row flex-wrap gap-2">
        <Button label="Sí, cerrar todas" loading={busy} onPress={() => void confirm()} />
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
