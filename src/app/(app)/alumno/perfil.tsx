import { useRouter } from 'expo-router';

import { canCreateBusiness } from '@/features/auth/accessState';
import { AreaSwitch } from '@/features/auth/AreaSwitch';
import { useAuth } from '@/features/auth/AuthProvider';
import { SignOutButton } from '@/features/auth/SignOutButton';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Text } from 'react-native';

export default function StudentProfileRoute() {
  const router = useRouter();
  const { access } = useAuth();
  return (
    <Screen>
      <ScreenHeader
        title="Perfil"
        subtitle="Tus datos y tus créditos."
        action={<SignOutButton />}
      />
      <AreaSwitch />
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
    </Screen>
  );
}
