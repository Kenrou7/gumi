import { useState } from 'react';
import { Text, View } from 'react-native';

import { copyGoogleAvatar } from '@/features/account/avatarApi';
import { LegalExitOptions } from '@/features/account/LegalExitOptions';
import { HealthPledgeConsent } from '@/features/legal/HealthPledgeConsent';
import { LegalConsent } from '@/features/legal/LegalConsent';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';

import { completeOnboarding, reacceptLegal } from './authApi';
import { useAuth, useProviderName, useUserId } from './AuthProvider';
import { rememberTeachIntent } from './teachIntent';
import { firstName, validateProfile, type ProfileErrors } from './validation';

/** The sign-up answer to "¿Venís a tomar clases o a dar clases?". */
type Purpose = 'learn' | 'teach';

/**
 * First sign-in: the name (unless Google already gave it), the mandatory acceptance of terms and
 * privacy, and whether the person comes to take or to give classes. Giving classes goes straight
 * to creating the business. The phone is asked later, when a feature needs it.
 */
export function OnboardingScreen() {
  const userId = useUserId();
  const providerName = useProviderName();
  const { access, refresh, signOut } = useAuth();
  const showToast = useToast();
  // Someone who already has a profile only accepts the updated texts (and the owner's pledge).
  const reaccepting = access.status === 'needsOnboarding' && access.hasProfile;
  const pledgeRequired = access.status === 'needsOnboarding' && access.pledgeRequired;
  const [typedName, setTypedName] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [pledged, setPledged] = useState(false);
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

  async function reaccept() {
    setConsentError(true);
    if (!accepted || (pledgeRequired && !pledged) || !userId) return;
    setBusy('learn');
    try {
      await reacceptLegal(getSupabase(), userId, { pledge: pledgeRequired });
      await refresh();
    } catch (error) {
      console.error('No se pudo guardar la aceptación', error);
      showToast('No pudimos guardar tu aceptación. Probá de nuevo.', 'error');
    } finally {
      setBusy(null);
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
      {reaccepting ? (
        <ScreenHeader
          title="Actualizamos los textos"
          subtitle="Leelos y aceptá la nueva versión para seguir."
        />
      ) : providerName ? (
        <ScreenHeader
          title={`¡Hola, ${firstName(providerName)}!`}
          subtitle="Aceptá los términos y arrancamos."
        />
      ) : (
        <ScreenHeader title="Bienvenida/o a Gumi" subtitle="Un par de datos y listo." />
      )}
      <Card>
        {providerName || reaccepting ? null : (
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
          isUpdate={reaccepting}
          error={consentError ? 'Para seguir tenés que aceptar los textos.' : undefined}
        />
        {pledgeRequired ? (
          <HealthPledgeConsent
            checked={pledged}
            onChange={setPledged}
            error={consentError ? 'Para seguir tenés que confirmarlo.' : undefined}
          />
        ) : null}
        {reaccepting ? (
          <>
            <Button
              label="Aceptar y seguir"
              block
              loading={busy !== null}
              onPress={() => void reaccept()}
            />
            <LegalExitOptions />
          </>
        ) : (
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
        )}
      </Card>
      <Button label="Salir" variant="ghost" onPress={() => void signOut()} />
    </Screen>
  );
}
