import { useState } from 'react';

import { LegalConsent } from '@/features/legal/LegalConsent';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';

import { completeOnboarding } from './authApi';
import { useAuth, useUserId } from './AuthProvider';
import { validateProfile, type ProfileErrors } from './validation';

/** First sign-in: name, optional phone, and the mandatory acceptance of terms and privacy. */
export function OnboardingScreen() {
  const userId = useUserId();
  const { refresh, signOut } = useAuth();
  const showToast = useToast();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [consentError, setConsentError] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit() {
    const found = validateProfile({ fullName, phone });
    setErrors(found);
    setConsentError(!accepted);
    if (Object.keys(found).length > 0 || !accepted || !userId) return;

    setBusy(true);
    try {
      await completeOnboarding(getSupabase(), userId, { fullName, phone });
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
      <ScreenHeader title="Bienvenida/o a Gumi" subtitle="Dos datos y listo." />
      <Card>
        <TextField
          label="Nombre y apellido"
          value={fullName}
          onChangeText={setFullName}
          autoComplete="name"
          textContentType="name"
          error={errors.fullName}
        />
        <TextField
          label="Teléfono (opcional)"
          hint="Para que tu profe pueda avisarte si hay un cambio."
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          error={errors.phone}
        />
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
