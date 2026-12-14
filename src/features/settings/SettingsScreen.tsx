import { Text } from 'react-native';

import { APPEARANCE_OPTIONS } from '@/design/appearance';
import { useTheme } from '@/design/ThemeProvider';
import { AreaSwitch } from '@/features/auth/AreaSwitch';
import { Card } from '@/ui/Card';
import { Screen } from '@/ui/Screen';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { TextLink } from '@/ui/TextLink';

/** App settings only (appearance, reminders…); personal data is in Perfil, the shop in Comercio. */
export function SettingsScreen() {
  const { preference, setPreference } = useTheme();
  return (
    <Screen>
      <ScreenHeader title="Ajustes" subtitle="Cómo funciona la app para vos." />
      <AreaSwitch />
      <Card>
        <Text accessibilityRole="header" className="font-heading text-lead text-ink">
          Apariencia
        </Text>
        <SegmentedControl
          label="Apariencia"
          options={APPEARANCE_OPTIONS}
          value={preference}
          onChange={setPreference}
        />
        <Text className="font-body text-caption text-inkSoft">
          Se guarda en este dispositivo. “Según el sistema” sigue el modo de tu teléfono o
          navegador.
        </Text>
      </Card>
      <Card>
        <Text className="font-body text-body text-inkSoft">
          Tus datos y tu cuenta están en Perfil.
        </Text>
        <TextLink standalone label="Ir a Perfil" href="/perfil" />
      </Card>
    </Screen>
  );
}
