import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { loadMyBusinesses } from '@/features/myBusinesses/myBusinessesApi';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { TextField } from '@/ui/TextField';
import { TextLink } from '@/ui/TextLink';
import { useToast } from '@/ui/toast/ToastProvider';

import { deleteAccount } from './accountApi';
import {
  DELETE_CONFIRMATION,
  deleteAccountErrorMessage,
  deletionWarning,
  isDeleteConfirmed,
} from './accountLogic';

/** A teacher can't delete the account while they run a business (closing or pausing it comes first). */
function TeacherBlocked() {
  return (
    <View className="gap-1">
      <Text className="font-body text-body text-inkSoft">
        Para eliminar tu cuenta primero tenés que cerrar o pausar tu comercio.
      </Text>
      <TextLink standalone label="Ir a Ajustes" href="/ajustes" />
    </View>
  );
}

/** Deletes the account after spelling out what goes, what stays and asking to type ELIMINAR. */
function DeleteForm() {
  const showToast = useToast();
  const { refresh } = useAuth();
  const [confirming, setConfirming] = useState(false);
  const [upcoming, setUpcoming] = useState(0);
  const [typed, setTyped] = useState('');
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
      await deleteAccount(getSupabase(), DELETE_CONFIRMATION);
    } catch (cause) {
      console.error('No se pudo eliminar la cuenta', cause);
      showToast(deleteAccountErrorMessage(cause), 'error');
      setBusy(false);
      return;
    }
    // The user no longer exists: only the local session is left to clear.
    const { error } = await getSupabase().auth.signOut({ scope: 'local' });
    if (error) console.error('No se pudo limpiar la sesión local', error);
    await refresh().catch(() => undefined);
  }

  if (!confirming) {
    return (
      <Button label="Eliminar mi cuenta" variant="ghost" onPress={() => setConfirming(true)} />
    );
  }
  return (
    <View className="gap-3">
      <Text className="font-body text-body text-ink">{deletionWarning(upcoming)}</Text>
      <TextField
        label={`Para confirmar, escribí ${DELETE_CONFIRMATION}`}
        value={typed}
        onChangeText={setTyped}
        autoCapitalize="characters"
        autoCorrect={false}
        editable={!busy}
      />
      <View className="flex-row flex-wrap gap-2">
        <Button
          label="Sí, eliminar mi cuenta"
          loading={busy}
          disabled={!isDeleteConfirmed(typed)}
          onPress={() => void confirm()}
        />
        <Button
          label="No, quedarme"
          variant="ghost"
          disabled={busy}
          onPress={() => {
            setTyped('');
            setConfirming(false);
          }}
        />
      </View>
    </View>
  );
}

export function DeleteAccount({ isTeacher }: { isTeacher: boolean }) {
  return isTeacher ? <TeacherBlocked /> : <DeleteForm />;
}
