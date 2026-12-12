import { useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import { canCreateBusiness } from '@/features/auth/accessState';
import { AreaSwitch } from '@/features/auth/AreaSwitch';
import { useAuth, useSessionIdentity, useUserId } from '@/features/auth/AuthProvider';
import { SignOutButton } from '@/features/auth/SignOutButton';
import { validateProfile } from '@/features/auth/validation';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';

import { loadProfileName, updateProfileName } from './accountApi';
import { signInMethodLabel } from './accountLogic';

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
  return (
    <View className="gap-3">
      <TextField
        label="Nombre y apellido"
        value={name}
        onChangeText={setName}
        error={error}
        autoComplete="name"
      />
      <Button
        label="Guardar nombre"
        variant="secondary"
        loading={busy}
        disabled={saved === null || name.trim() === saved}
        onPress={() => void save()}
      />
    </View>
  );
}

/** The account screen both areas share: personal data, security and session. */
export function AccountScreen() {
  const router = useRouter();
  const { access } = useAuth();
  const { email, provider } = useSessionIdentity();

  return (
    <Screen>
      <ScreenHeader title="Perfil" subtitle="Tu cuenta." />
      <AreaSwitch />
      <Section title="Datos">
        <NameForm />
        <View className="gap-1">
          <Text className="font-bodyStrong text-small text-ink">Mail</Text>
          <Text selectable className="font-body text-body text-ink">
            {email}
          </Text>
          <Text className="font-body text-caption text-inkSoft">{signInMethodLabel(provider)}</Text>
        </View>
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
        <Text className="font-body text-body text-inkSoft">
          Ingresás sin contraseña: no hay nada que administrar por ahora.
        </Text>
      </Section>
      <Section title="Cuenta">
        <SignOutButton />
      </Section>
    </Screen>
  );
}
