import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { useUserId } from '@/features/auth/AuthProvider';
import { getSupabase } from '@/lib/supabase/client';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { useToast } from '@/ui/toast/ToastProvider';

import { loadAvatarPath, removeAvatar, uploadAvatar } from './avatarApi';
import { loadProfileName } from './accountApi';
import { avatarErrorMessage } from './avatarErrors';
import { pickSquareAvatar } from './pickAvatar';

/** Own profile photo: upload, change or remove. Without one, the initials show instead. */
export function AvatarSection() {
  const userId = useUserId();
  const showToast = useToast();
  const [path, setPath] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!userId) return;
    Promise.all([loadAvatarPath(getSupabase(), userId), loadProfileName(getSupabase(), userId)])
      .then(([avatarPath, fullName]) => {
        setPath(avatarPath);
        setName(fullName);
      })
      .catch((cause: unknown) => console.error('No se pudo leer la foto de perfil', cause));
  }, [userId]);

  async function change() {
    if (!userId) return;
    setBusy(true);
    try {
      const jpeg = await pickSquareAvatar();
      if (!jpeg) return;
      setPath(await uploadAvatar(getSupabase(), userId, jpeg, path));
      showToast('Guardamos tu foto.', 'success');
    } catch (cause) {
      console.error('No se pudo subir la foto', cause);
      showToast(avatarErrorMessage(cause), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!userId) return;
    setBusy(true);
    try {
      await removeAvatar(getSupabase(), userId, path);
      setPath(null);
      showToast('Quitamos tu foto.', 'success');
    } catch (cause) {
      console.error('No se pudo quitar la foto', cause);
      showToast('No pudimos quitar tu foto. Probá de nuevo.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-4">
        <Avatar fullName={name} path={path} size={72} />
        <View className="flex-1 gap-1">
          <Text className="font-bodyStrong text-body text-ink">Foto de perfil</Text>
          <Text className="font-body text-small text-inkSoft">
            La ve tu profe (y tus alumnos, si das clases).
          </Text>
        </View>
      </View>
      <View className="flex-row flex-wrap gap-2">
        <Button
          label={path ? 'Cambiar foto' : 'Subir foto'}
          variant="secondary"
          loading={busy}
          onPress={() => void change()}
        />
        {path ? (
          <Button
            label="Quitar foto"
            variant="ghost"
            disabled={busy}
            onPress={() => void remove()}
          />
        ) : null}
      </View>
    </View>
  );
}
