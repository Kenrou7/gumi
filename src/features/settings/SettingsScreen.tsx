import { Text } from 'react-native';

import { APPEARANCE_OPTIONS } from '@/design/appearance';
import { MOTION_OPTIONS } from '@/design/motion';
import { useMotion } from '@/design/MotionProvider';
import { useTheme } from '@/design/ThemeProvider';
import { useUserId } from '@/features/auth/AuthProvider';
import {
  DEFAULT_WEEK_START,
  parseWeekStart,
  useWeekStart,
  WEEK_START_OPTIONS,
} from '@/features/calendar/calendarPrefs';
import { REMINDER_OPTIONS, useReminder } from '@/features/calendar/reminder';
import { DEFAULT_VIEW_OPTIONS, useDefaultViewChoice } from '@/features/classView/viewMode';
import { Card } from '@/ui/Card';
import { Screen } from '@/ui/Screen';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { TextLink } from '@/ui/TextLink';

/** App settings only (appearance, reminders…); personal data is in Perfil, the shop in Comercio. */
export function SettingsScreen() {
  const { preference, setPreference } = useTheme();
  const { preference: motion, setPreference: setMotion } = useMotion();
  const [reminder, setReminder] = useReminder();
  const [weekStart, setWeekStart] = useWeekStart();
  const [defaultView, setDefaultView] = useDefaultViewChoice(useUserId());
  return (
    <Screen>
      <ScreenHeader title="Ajustes" subtitle="Cómo funciona la app para vos." />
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
        <Text accessibilityRole="header" className="font-heading text-lead text-ink">
          Animaciones
        </Text>
        <SegmentedControl
          label="Animaciones"
          options={MOTION_OPTIONS}
          value={motion}
          onChange={setMotion}
        />
        <Text className="font-body text-caption text-inkSoft">
          “Menos” saca los deslizamientos y desvanecidos de las ventanas. “Según el sistema” sigue
          la opción de reducir movimiento de tu teléfono o navegador. Se guarda en este dispositivo.
        </Text>
      </Card>
      <Card>
        <Text accessibilityRole="header" className="font-heading text-lead text-ink">
          Recordatorio de clases
        </Text>
        <SegmentedControl
          label="Recordatorio de clases"
          options={REMINDER_OPTIONS}
          value={reminder}
          onChange={setReminder}
        />
        <Text className="font-body text-caption text-inkSoft">
          Al sumar un turno a tu calendario con el archivo .ics (Apple u Outlook), lleva una alarma
          con este aviso. En Google Calendar, ajustalo desde el evento. Se guarda en este
          dispositivo.
        </Text>
      </Card>
      <Card>
        <Text accessibilityRole="header" className="font-heading text-lead text-ink">
          Calendario
        </Text>
        <SegmentedControl
          label="Vista por defecto de las clases"
          options={DEFAULT_VIEW_OPTIONS}
          value={defaultView}
          onChange={setDefaultView}
        />
        <Text className="font-body text-caption text-inkSoft">
          Cómo se abren las clases. “Automática”: calendario para profes, lista para alumnos. Al
          cambiarla se olvida la vista que elegiste con el selector. Se guarda en este dispositivo.
        </Text>
        <SegmentedControl
          label="La semana empieza el"
          options={WEEK_START_OPTIONS}
          value={String(weekStart) as '1' | '0'}
          onChange={(value) => setWeekStart(parseWeekStart(value) ?? DEFAULT_WEEK_START)}
        />
        <Text className="font-body text-caption text-inkSoft">
          Día en que empieza la semana en el calendario. Se guarda en este dispositivo.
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
