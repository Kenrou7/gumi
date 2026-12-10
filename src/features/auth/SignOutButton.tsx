import { useState } from 'react';

import { Button } from '@/ui/Button';
import { useToast } from '@/ui/toast/ToastProvider';

import { useAuth } from './AuthProvider';

export function SignOutButton() {
  const { signOut } = useAuth();
  const showToast = useToast();
  const [busy, setBusy] = useState(false);

  async function handlePress() {
    setBusy(true);
    try {
      await signOut();
    } catch (error) {
      console.error('No se pudo cerrar la sesión', error);
      showToast('No pudimos cerrar la sesión. Probá de nuevo.', 'error');
      setBusy(false);
    }
  }

  return <Button label="Cerrar sesión" variant="secondary" loading={busy} onPress={handlePress} />;
}
