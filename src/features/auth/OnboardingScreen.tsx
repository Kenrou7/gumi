import { useState } from 'react';
import { Text, View } from 'react-native';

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
import { rememberTeachIntent } from './teachIntent';
import { firstName, validateProfile, type ProfileErrors } from './validation';

/** The sign-up answer to "¿Venís a tomar clases o a dar clases?". */
type Purpose = 'learn' | 'teach';

/**
 * First sign-in: the name (unless Google already gave it), the mandatory acceptance of terms and
 * privacy, and whether the person comes to take or to give classes. Giving classes goes straight
 * to creating the business. The phone is asked later, when a feature needs it. Later changes of
 * the legal texts are accepted in `LegalUpdateModal`, not here.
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
  const [busy, setBusy] = useState<Purpose | null>(null);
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

  async function submit(purpose: Purpose) {
    const found = validateProfile({ fullName });
    setErrors(found);
    setConsentError(!accepted);
    if (Object.keys(found).length > 0 || !accepted || !userId) return;

    setBusy(purpose);
    try {
      // Stored before the save: once the profile exists the gate moves on and reads it. A retry
      // after a failed save may change the answer, so "tomar clases" clears it.
      await rememberTeachIntent(purpose === 'teach');
      await completeOnboarding(getSupabase(), userId, { fullName });
      await copyProviderPhoto();
      await refresh();
    } catch (error) {
      console.error('No se pudo guardar el perfil', error);
      showToast('No pudimos guardar tus datos. Probá de nuevo.', 'error');
    } finally {
      setBusy(null);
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
        <ScreenHeader title="Bienvenida/o a Gumi" subtitle="Un par de datos y listo." />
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
        <View className="gap-3 self-stretch">
          <Text accessibilityRole="header" className="font-bodyStrong text-body text-ink">
            ¿Venís a tomar clases o a dar clases?
          </Text>
          <Button
            label="Tomar clases"
            block
            loading={busy === 'learn'}
            disabled={busy !== null}
            accessibilityHint="Seguís a reservar turnos en los comercios."
            onPress={() => void submit('learn')}
          />
          <Button
            label="Dar clases"
            variant="secondary"
            block
            loading={busy === 'teach'}
            disabled={busy !== null}
            accessibilityHint="Seguís a crear tu comercio para que tus alumnos reserven."
            onPress={() => void submit('teach')}
          />
          <Text className="font-body text-caption text-inkSoft">
            Si das clases, con la misma cuenta también podés tomar en otros comercios.
          </Text>
        </View>
      </Card>
      <Button label="Salir" variant="ghost" onPress={() => void signOut()} />
    </Screen>
  );
}
