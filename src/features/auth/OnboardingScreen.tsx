import { useState } from 'react';

import { copyGoogleAvatar } from '@/features/account/avatarApi';
import { LegalConsent } from '@/features/legal/LegalConsent';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';

import { completeOnboarding } from './authApi';
import { useAuth, useProviderName, useUserId } from './AuthProvider';
import { firstName, validateProfile, type ProfileErrors } from './validation';

/**
 * First sign-in: the name (unless Google already gave it) and the mandatory acceptance of
 * terms and privacy. The phone is asked later, when a feature needs it.
 */
export function OnboardingScreen() {
  const userId = useUserId();
  const providerName = useProviderName();
  const { refresh, signOut } = useAuth();
  const showToast = useToast();
  const [typedName, setTypedName] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [consentError, setConsentError] = useState(false);
  const [busy, setBusy] = useState(false);
  const fullName = providerName || typedName;

  /** Best effort: a failed copy must never block the sign-up, the person just has no photo yet. */
  async function copyProviderPhoto() {
    if (!providerName) return;
    try {
      await copyGoogleAvatar(getSupabase(), false);
    } catch (error) {
      console.error('No se pudo copiar la foto de Google', error);
    }
  }

  async function submit() {
    const found = validateProfile({ fullName });
    setErrors(found);
    setConsentError(!accepted);
    if (Object.keys(found).length > 0 || !accepted || !userId) return;

    setBusy(true);
    try {
      await completeOnboarding(getSupabase(), userId, { fullName });
      await copyProviderPhoto();
      await refresh();
    } catch (error) {
      console.error('No se pudo guardar el perfil', error);
      showToast('No pudimos guardar tus datos. Probá de nuevo.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      {providerName ? (
        <ScreenHeader
          title={`¡Hola, ${firstName(providerName)}!`}
          subtitle="Aceptá los términos y arrancamos."
        />
      ) : (
        <ScreenHeader title="Bienvenida/o a Gumi" subtitle="Un dato y listo." />
      )}
      <Card>
        {providerName ? null : (
          <TextField
            label="Nombre y apellido"
            value={typedName}
            onChangeText={setTypedName}
            autoComplete="name"
            textContentType="name"
            error={errors.fullName}
          />
        )}
        <LegalConsent
          checked={accepted}
          onChange={setAccepted}
          error={consentError ? 'Para seguir tenés que aceptar los textos.' : undefined}
        />
        <Button label="Continuar" block loading={busy} onPress={submit} />
      </Card>
      <Button label="Salir" variant="ghost" onPress={() => void signOut()} />
    </Screen>
  );
}
