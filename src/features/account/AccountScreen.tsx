import { useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';

import { canCreateBusiness } from '@/features/auth/accessState';
import { useAuth, useUserId } from '@/features/auth/AuthProvider';
import { SignOutButton } from '@/features/auth/SignOutButton';
import { validateProfile } from '@/features/auth/validation';
import { tabBarPositionFor } from '@/navigation/tabBarPlacement';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { IconButton } from '@/ui/IconButton';
import { ReadField } from '@/ui/ReadField';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';

import { loadProfileName, updateProfileName } from './accountApi';
import { AvatarSection } from './AvatarSection';
import { ContactSection } from './ContactSection';
import { DeactivateAccount } from './DeactivateAccount';
import { DeleteAccount } from './DeleteAccount';
import { DownloadMyData } from './DownloadMyData';
import { useTeacherBlocked } from './useTeacherBlocked';
import { EmailSection } from './EmailSection';
import { GoogleSection } from './GoogleSection';
import { PasswordSection } from './PasswordSection';
import { ReportProblem } from './ReportProblem';
import { SignOutEverywhere } from './SignOutEverywhere';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <Text accessibilityRole="header" className="font-bodyStrong text-body text-ink">
        {title}
      </Text>
      {children}
    </Card>
  );
}

function NameForm() {
  const userId = useUserId();
  const showToast = useToast();
  const [saved, setSaved] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!userId) return;
    loadProfileName(getSupabase(), userId)
      .then((value) => {
        setSaved(value);
        setName(value);
      })
      .catch((cause: unknown) => {
        console.error('No se pudo leer el perfil', cause);
        setFailed(true);
      });
  }, [userId]);

  async function save() {
    const found = validateProfile({ fullName: name });
    setError(found.fullName);
    if (found.fullName || !userId) return;
    setBusy(true);
    try {
      await updateProfileName(getSupabase(), userId, name);
      setSaved(name.trim());
      setName(name.trim());
      setEditing(false);
      showToast('Guardamos tu nombre.', 'success');
    } catch (cause) {
      console.error('No se pudo guardar el nombre', cause);
      showToast('No pudimos guardar tu nombre. Probá de nuevo.', 'error');
    } finally {
      setBusy(false);
    }
  }

  if (failed) {
    return <Text className="font-body text-body text-ink">No pudimos cargar tus datos.</Text>;
  }
  if (saved === null) return null;
  if (saved !== '' && !editing) {
    return <ReadField label="Nombre y apellido" value={saved} onEdit={() => setEditing(true)} />;
  }
  function cancel() {
    setName(saved ?? '');
    setError(undefined);
    setEditing(false);
  }
  return (
    <View className="gap-3">
      <TextField
        label="Nombre y apellido"
        value={name}
        onChangeText={setName}
        error={error}
        autoComplete="name"
      />
      <View className="flex-row flex-wrap gap-2">
        <Button
          label="Guardar nombre"
          variant="secondary"
          loading={busy}
          disabled={name.trim() === saved}
          onPress={() => void save()}
        />
        {saved !== '' ? <Button label="Cancelar" variant="ghost" onPress={cancel} /> : null}
      </View>
    </View>
  );
}

/** The account screen both areas share: personal data, security and session. */
export function AccountScreen() {
  const router = useRouter();
  const { access } = useAuth();
  const isTeacher = access.status === 'ready' && access.role === 'profe';
  const blocked = useTeacherBlocked(isTeacher);
  const { width } = useWindowDimensions();
  // On wide windows the side rail already has Ajustes; on phones this is the only way in.
  const showSettings = tabBarPositionFor(width) === 'bottom';

  return (
    <Screen>
      <ScreenHeader
        title="Perfil"
        subtitle="Tu cuenta."
        action={
          showSettings ? (
            <IconButton
              icon="settings-outline"
              label="Ajustes"
              onPress={() => router.push('/ajustes')}
            />
          ) : null
        }
      />
      <Section title="Datos">
        <AvatarSection />
        <NameForm />
        <EmailSection />
        <ContactSection />
      </Section>
      {canCreateBusiness(access) ? (
        <Card>
          <Text className="font-bodyStrong text-body text-ink">¿Das clases?</Text>
          <Text className="font-body text-body text-inkSoft">
            Creá tu comercio y dejá que tus alumnos reserven turno.
          </Text>
          <Button
            label="Crear mi comercio"
            variant="secondary"
            onPress={() => router.push('/comercio/nuevo')}
          />
        </Card>
      ) : null}
      <Section title="Seguridad">
        <PasswordSection />
        <GoogleSection />
      </Section>
      <Section title="Ayuda">
        <ReportProblem />
      </Section>
      <Section title="Cuenta">
        <SignOutButton />
        <SignOutEverywhere />
        <DownloadMyData />
        <DeactivateAccount blocked={blocked} />
        <DeleteAccount blocked={blocked} />
      </Section>
    </Screen>
  );
}
