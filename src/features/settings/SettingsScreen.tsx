import { Text } from 'react-native';

import { AreaSwitch } from '@/features/auth/AreaSwitch';
import { Card } from '@/ui/Card';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { TextLink } from '@/ui/TextLink';

/** App settings only (appearance, reminders…); personal data is in Perfil, the shop in Comercio. */
export function SettingsScreen() {
  return (
    <Screen>
      <ScreenHeader title="Ajustes" subtitle="Cómo funciona la app para vos." />
      <AreaSwitch />
      <Card>
        <Text className="font-body text-body text-ink">
          Todavía no hay nada para configurar. Acá van a aparecer las opciones de la app.
        </Text>
        <Text className="font-body text-body text-inkSoft">
          Tus datos y tu cuenta están en Perfil.
        </Text>
        <TextLink standalone label="Ir a Perfil" href="/perfil" />
      </Card>
    </Screen>
  );
}
