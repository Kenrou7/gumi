import { useState } from 'react';
import { Text, View } from 'react-native';

import { useSessionIdentity } from '@/features/auth/AuthProvider';
import { isGoogleSignInAvailable } from '@/features/auth/authApi';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { useToast } from '@/ui/toast/ToastProvider';

import { linkGoogle, unlinkGoogle } from './accountApi';
import { googleLinkErrorMessage, googleLinkState } from './accountLogic';

/** Link or unlink the Google account; the mailed code always stays as a way in. */
export function GoogleSection() {
  const showToast = useToast();
  const { linkedProviders } = useSessionIdentity();
  const [unlinked, setUnlinked] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const state = unlinked ? 'notLinked' : googleLinkState(linkedProviders);

  async function link() {
    setBusy(true);
    try {
      await linkGoogle(getSupabase(), window.location.href);
    } catch (cause) {
      console.error('No se pudo vincular Google', cause);
      showToast(googleLinkErrorMessage(cause), 'error');
      setBusy(false);
    }
  }

  async function unlink() {
    setBusy(true);
    try {
      await unlinkGoogle(getSupabase());
      setUnlinked(true);
      setConfirming(false);
      showToast('Desvinculamos Google. Seguís entrando con un código por mail.', 'success');
    } catch (cause) {
      console.error('No se pudo desvincular Google', cause);
      showToast(googleLinkErrorMessage(cause), 'error');
    } finally {
      setBusy(false);
    }
  }

  if (state === 'notLinked' && !isGoogleSignInAvailable()) return null;
  return (
    <View className="gap-2">
      <Text className="font-bodyStrong text-small text-ink">Google</Text>
      {state === 'notLinked' ? (
        <>
          <Text className="font-body text-caption text-inkSoft">
            Vinculá tu cuenta de Google para entrar con un toque.
          </Text>
          <Button
            label="Vincular Google"
            variant="secondary"
            loading={busy}
            onPress={() => void link()}
          />
        </>
      ) : null}
      {state === 'onlyWayIn' ? (
        <Text className="font-body text-caption text-inkSoft">
          Tu cuenta está vinculada a Google y es tu única forma de entrar, así que no se puede
          desvincular. Si entrás una vez con un código por mail, vas a poder hacerlo.
        </Text>
      ) : null}
      {state === 'linked' && !confirming ? (
        <>
          <Text className="font-body text-caption text-inkSoft">
            Tu cuenta está vinculada a Google. Si la desvinculás, seguís entrando con un código por
            mail (o con tu contraseña, si la creaste).
          </Text>
          <Button
            label="Desvincular Google"
            variant="secondary"
            onPress={() => setConfirming(true)}
          />
        </>
      ) : null}
      {state === 'linked' && confirming ? (
        <View className="gap-2">
          <Text className="font-body text-body text-ink">¿Desvincular tu cuenta de Google?</Text>
          <View className="flex-row flex-wrap gap-2">
            <Button label="Sí, desvincular" loading={busy} onPress={() => void unlink()} />
            <Button
              label="No, dejarla"
              variant="ghost"
              disabled={busy}
              onPress={() => setConfirming(false)}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}
