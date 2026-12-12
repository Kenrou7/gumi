import { Pressable, Text, View } from 'react-native';

import type { Role } from './accessState';
import { useAuth } from './AuthProvider';

const OPTIONS: { area: Role; label: string }[] = [
  { area: 'profe', label: 'Mi comercio' },
  { area: 'alumno', label: 'Mis clases' },
];

/**
 * Lets someone who teaches (and also studies elsewhere) hop between both sides. Renders nothing
 * for plain students. Switching moves to that side's home (AuthGate follows `access.area`).
 */
export function AreaSwitch() {
  const { access, switchArea } = useAuth();
  if (access.status !== 'ready' || access.role !== 'profe') return null;

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel="Cambiar de vista"
      className="flex-row self-stretch gap-1 rounded-pill bg-raspberrySoft p-1"
    >
      {OPTIONS.map(({ area, label }) => {
        const selected = access.area === area;
        return (
          <Pressable
            key={area}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            onPress={() => void switchArea(area)}
            className={`min-h-touch flex-1 items-center justify-center rounded-pill px-4 ${
              selected ? 'bg-raspberryPressed' : 'bg-transparent'
            }`}
          >
            <Text
              className={`font-bodyStrong text-body ${selected ? 'text-white' : 'text-raspberry'}`}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
