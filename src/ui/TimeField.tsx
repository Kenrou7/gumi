import { useId, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';

import { IconButton } from './IconButton';
import {
  FINE_MINUTE_STEPS,
  MINUTE_STEPS,
  hoursInOrder,
  joinTime,
  maskTime,
  parseTime,
  spokenTime,
} from './timeFieldLogic';

type Props = {
  label: string;
  /** "HH:MM" (24 h), or whatever is half written while typing. */
  value: string;
  onChange: (time: string) => void;
  hint?: string;
  error?: string;
};

/**
 * A time of day in 24 h: type it ("1530" becomes 15:30) or pick it from the hour and minute
 * grids behind the clock button. Never AM/PM.
 */
export function TimeField({ label, value, onChange, hint, error }: Props) {
  const colors = useColors();
  const helpId = useId();
  const [open, setOpen] = useState(false);
  const [fine, setFine] = useState(false);
  const [focused, setFocused] = useState(false);
  const help = error ?? hint;
  const parts = parseTime(value);
  const border = error ? 'border-danger' : focused || open ? 'border-raspberry' : 'border-outline';

  return (
    // z-10 while open: the floating grids have to win over the fields that follow.
    <View className={`gap-1 self-stretch ${open ? 'z-10' : ''}`}>
      <Text className="font-bodyStrong text-small text-ink">{label}</Text>
      <View className="flex-row items-center gap-2">
        <TextInput
          accessibilityLabel={label}
          accessibilityValue={{ text: spokenTime(value) }}
          aria-describedby={help ? helpId : undefined}
          value={value}
          onChangeText={(text) => onChange(maskTime(text))}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          keyboardType="number-pad"
          maxLength={5}
          placeholder="--:--"
          placeholderTextColor={colors.inkSoft}
          className={`min-h-field flex-1 rounded-input border-2 bg-surface px-4 font-body text-body text-ink ${border}`}
        />
        <IconButton
          icon="time-outline"
          // Not containing the field's own label: a lookup by label must find only the input.
          label={open ? 'Cerrar el selector de hora' : 'Abrir el selector de hora'}
          onPress={() => setOpen(!open)}
        />
      </View>
      {open ? (
        // Zero-height anchor: the grids float over what follows instead of growing the form.
        <View className="z-10 h-0 self-stretch">
          <View className="absolute left-0 top-0 w-measureNarrow max-w-full gap-2 rounded-input border-2 border-outline bg-surface p-2">
            <Text className="font-bodyStrong text-small text-inkSoft">Hora</Text>
            <View className="flex-row flex-wrap">
              {hoursInOrder().map((hour) => (
                <Cell
                  key={hour}
                  text={String(hour).padStart(2, '0')}
                  spoken={`${hour} horas`}
                  selected={parts?.hour === hour}
                  onPress={() => onChange(joinTime(hour, parts?.minute ?? 0))}
                  columns={6}
                />
              ))}
            </View>
            <Text className="font-bodyStrong text-small text-inkSoft">Minutos</Text>
            <View className="flex-row flex-wrap">
              {(fine ? FINE_MINUTE_STEPS : MINUTE_STEPS).map((minute) => (
                <Cell
                  key={minute}
                  text={String(minute).padStart(2, '0')}
                  spoken={`${minute} minutos`}
                  selected={parts?.minute === minute}
                  onPress={() => onChange(joinTime(parts?.hour ?? 0, minute))}
                  columns={fine ? 6 : 4}
                />
              ))}
            </View>
            <View className="flex-row items-center justify-between">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={fine ? 'Menos minutos' : 'Más minutos'}
                onPress={() => setFine(!fine)}
                className="min-h-touch justify-center px-2"
              >
                <Text className="font-bodyBold text-small text-raspberry">
                  {fine ? 'Menos' : 'Más'}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Listo"
                onPress={() => setOpen(false)}
                className="min-h-touch justify-center px-2"
              >
                <Text className="font-bodyBold text-small text-raspberry">Listo</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : null}
      {help ? (
        <Text
          nativeID={helpId}
          accessibilityLiveRegion={error ? 'polite' : 'none'}
          className={`font-body text-caption ${error ? 'text-danger' : 'text-inkSoft'}`}
        >
          {help}
        </Text>
      ) : null}
    </View>
  );
}

type CellProps = {
  text: string;
  spoken: string;
  selected: boolean;
  onPress: () => void;
  columns: 4 | 6;
};

function Cell({ text, spoken, selected, onPress, columns }: CellProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      accessibilityState={{ selected }}
      onPress={onPress}
      // Percent widths keep the grid inside 360 px even with a big system font.
      style={{ width: columns === 6 ? '16.66%' : '25%' }}
      className={`min-h-touch items-center justify-center rounded-full ${selected ? 'bg-raspberry' : ''}`}
    >
      <Text className={`font-bodyBold text-body ${selected ? 'text-white' : 'text-ink'}`}>
        {text}
      </Text>
    </Pressable>
  );
}
