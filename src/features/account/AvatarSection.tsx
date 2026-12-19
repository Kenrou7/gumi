import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { useSessionIdentity, useUserId } from '@/features/auth/AuthProvider';
import { getSupabase } from '@/lib/supabase/client';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { useToast } from '@/ui/toast/ToastProvider';

import { copyGoogleAvatar, loadAvatarPath, removeAvatar, uploadAvatar } from './avatarApi';
import { loadProfileName } from './accountApi';
import { avatarErrorMessage } from './avatarErrors';
import { pickSquareAvatar } from './pickAvatar';

/** Own profile photo: upload, change or remove. Without one, the initials show instead. */
export function AvatarSection() {
  const userId = useUserId();
  const showToast = useToast();
  const hasGoogle = useSessionIdentity().linkedProviders.includes('google');
  const [confirmingGoogle, setConfirmingGoogle] = useState(false);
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

  async function applyGooglePhoto() {
    setBusy(true);
    try {
      const result = await copyGoogleAvatar(getSupabase(), true);
      if (result.copied) {
        setPath(result.path);
        showToast('Ahora usás tu foto de Google.', 'success');
      } else {
        showToast('Tu cuenta de Google no tiene una foto que podamos usar.', 'error');
      }
      setConfirmingGoogle(false);
    } catch (cause) {
      console.error('No se pudo usar la foto de Google', cause);
      const detail = cause instanceof Error ? cause.message.trim().slice(0, 120) : '';
      showToast(
        `No pudimos traer tu foto de Google. Probá de nuevo.${detail ? ` (Detalle: ${detail})` : ''}`,
        'error',
      );
    } finally {
      setBusy(false);
    }
  }

  function askGooglePhoto() {
    if (path) setConfirmingGoogle(true);
    else void applyGooglePhoto();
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
        <Avatar fullName={name} path={path} size={72} enlargeable />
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
        {hasGoogle && !confirmingGoogle ? (
          <Button
            label="Usar mi foto de Google"
            variant="secondary"
            disabled={busy}
            onPress={askGooglePhoto}
          />
        ) : null}
      </View>
      {confirmingGoogle ? (
        <View className="gap-2">
          <Text className="font-body text-body text-ink">
            ¿Reemplazar tu foto actual por la de Google?
          </Text>
          <View className="flex-row flex-wrap gap-2">
            <Button label="Sí, reemplazar" loading={busy} onPress={() => void applyGooglePhoto()} />
            <Button
              label="No, dejar la mía"
              variant="ghost"
              disabled={busy}
              onPress={() => setConfirmingGoogle(false)}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}
