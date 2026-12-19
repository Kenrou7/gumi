import { useState } from 'react';
import { Text, View } from 'react-native';

import { avatarErrorMessage } from '@/features/account/avatarErrors';
import { pickSquareAvatar } from '@/features/account/pickAvatar';
import { getSupabase } from '@/lib/supabase/client';
import { BusinessLogo } from '@/ui/BusinessLogo';
import { Button } from '@/ui/Button';
import { useToast } from '@/ui/toast/ToastProvider';

import { removeLogo, uploadLogo } from './logoApi';

type LogoSectionProps = {
  businessId: string;
  name: string;
  slug: string;
  path: string | null;
  onChange: (path: string | null) => void;
};

/** The shop's logo: upload, change or remove. Without one, the initials show instead. */
export function LogoSection({ businessId, name, slug, path, onChange }: LogoSectionProps) {
  const showToast = useToast();
  const [busy, setBusy] = useState(false);

  async function change() {
    setBusy(true);
    try {
      const jpeg = await pickSquareAvatar();
      if (!jpeg) return;
      onChange(await uploadLogo(getSupabase(), businessId, jpeg, path));
      showToast('Guardamos el logo.', 'success');
    } catch (cause) {
      console.error('No se pudo subir el logo', cause);
      showToast(avatarErrorMessage(cause), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await removeLogo(getSupabase(), businessId, path);
      onChange(null);
      showToast('Quitamos el logo.', 'success');
    } catch (cause) {
      console.error('No se pudo quitar el logo', cause);
      showToast('No pudimos quitar el logo. Probá de nuevo.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-4">
        <BusinessLogo name={name} slug={slug} path={path} size={72} enlargeable />
        <View className="flex-1 gap-1">
          <Text className="font-bodyStrong text-body text-ink">Logo</Text>
          <Text className="font-body text-small text-inkSoft">
            Lo ven tus alumnos en Explorar, Mis comercios y tu página.
          </Text>
        </View>
      </View>
      <View className="flex-row flex-wrap gap-2">
        <Button
          label={path ? 'Cambiar logo' : 'Subir logo'}
          variant="secondary"
          loading={busy}
          onPress={() => void change()}
        />
        {path ? (
          <Button
            label="Quitar logo"
            variant="ghost"
            disabled={busy}
            onPress={() => void remove()}
          />
        ) : null}
      </View>
    </View>
  );
}
