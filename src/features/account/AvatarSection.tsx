import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { useSessionIdentity, useUserId } from '@/features/auth/AuthProvider';
import { getSupabase } from '@/lib/supabase/client';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { EditableImage, type ImageOption } from '@/ui/EditableImage';
import type { EditableImageTexts } from '@/ui/editableImageLogic';
import { useToast } from '@/ui/toast/ToastProvider';

import { copyGoogleAvatar, loadAvatarPath, removeAvatar, uploadAvatar } from './avatarApi';
import { loadProfileName } from './accountApi';
import { avatarErrorMessage } from './avatarErrors';
import { avatarUrl } from './avatarLogic';
import { pickSquareAvatar } from './pickAvatar';

const PHOTO_SIZE = 88;

const TEXTS: EditableImageTexts = {
  openLabel: 'Tu foto de perfil, tocá para cambiarla',
  uploadLabel: 'Subir foto',
  changeLabel: 'Cambiar foto',
  removeLabel: 'Quitar foto',
  removeQuestion: '¿Quitar tu foto? Se van a ver tus iniciales.',
  keepLabel: 'No, dejarla',
};

/** Own profile photo: tap it to change or remove it. Without one, the initials show instead. */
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

  const base = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const googleOption: ImageOption[] = hasGoogle
    ? [{ icon: 'logo-google', label: 'Usar mi foto de Google', onPress: askGooglePhoto }]
    : [];
  return (
    <View className="gap-3">
      <EditableImage
        uri={path && base ? avatarUrl(base, path) : null}
        title={name}
        size={PHOTO_SIZE}
        round
        texts={TEXTS}
        busy={busy}
        onPick={() => void change()}
        onRemove={() => void remove()}
        extraOptions={googleOption}
      >
        <Avatar fullName={name} path={path} size={PHOTO_SIZE} />
      </EditableImage>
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
