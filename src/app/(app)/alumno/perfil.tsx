import { useRouter } from 'expo-router';

import { SignOutButton } from '@/features/auth/SignOutButton';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Text } from 'react-native';

export default function StudentProfileRoute() {
  const router = useRouter();
  return (
    <Screen>
      <ScreenHeader
        title="Perfil"
        subtitle="Tus datos y tus créditos."
        action={<SignOutButton />}
      />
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
    </Screen>
  );
}
