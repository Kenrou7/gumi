import { Pressable, Text, View } from 'react-native';

import type { Word } from '@/features/vocabulary/vocabulary';

import { modeCopy, type BookingMode } from './bookingModeLogic';

const MODES: readonly BookingMode[] = ['fixed', 'free'];

type Props = {
  value: BookingMode;
  onChange: (mode: BookingMode) => void;
  /** Word of who books in this business, for the descriptions. */
  booker: Word;
  disabled?: boolean;
  /** Off: only fixed hours are offered. Defaults to on (the Crear comercio screen hides the whole block). */
  freeHoursEnabled?: boolean;
};

/** "¿Cómo reservan tus clientes?": two cards with an example each; the chosen one has the edge. */
export function BookingModeCards({
  value,
  onChange,
  booker,
  disabled = false,
  freeHoursEnabled = true,
}: Props) {
  const offered = freeHoursEnabled ? MODES : MODES.filter((mode) => mode === 'fixed');
  return (
    <View accessibilityRole="radiogroup" className="gap-3 self-stretch">
      {offered.map((mode) => {
        const copy = modeCopy(mode, booker);
        const selected = mode === value;
        return (
          <Pressable
            key={mode}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected, disabled }}
            accessibilityLabel={`${copy.title}. ${copy.description} ${copy.example}`}
            disabled={disabled}
            onPress={() => onChange(mode)}
            className={`min-h-touch gap-1 self-stretch rounded-card border-2 p-4 ${
              selected ? 'border-raspberry bg-surface' : 'border-hairline bg-surface'
            }`}
          >
            <Text className="font-bodyStrong text-body text-ink">
              {selected ? '● ' : '○ '}
              {copy.title}
            </Text>
            <Text className="font-body text-body text-ink">{copy.description}</Text>
            <Text className="font-body text-caption text-inkSoft">{copy.example}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
