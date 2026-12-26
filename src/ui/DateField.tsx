import Ionicons from '@expo/vector-icons/Ionicons';
import { useId, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';

import {
  WEEKDAY_INITIALS,
  formatDay,
  monthGrid,
  monthOf,
  monthTitle,
  shiftMonth,
  spokenDay,
  type Month,
} from './dateFieldLogic';
import { IconButton } from './IconButton';

type Props = {
  label: string;
  /** "YYYY-MM-DD", or "" when nothing is picked. */
  value: string;
  onChange: (iso: string) => void;
  /** Earlier days cannot be picked. */
  minDay?: string;
  /** Month shown when there is no value yet. */
  startDay: string;
  placeholder?: string;
  hint?: string;
  error?: string;
  /** Show a remove action to go back to no date (optional fields). */
  clearable?: boolean;
};

/** A date picked from a month grid (no typing, no format to remember). */
export function DateField({
  label,
  value,
  onChange,
  minDay,
  startDay,
  placeholder = 'Elegí una fecha',
  hint,
  error,
  clearable = false,
}: Props) {
  const colors = useColors();
  const helpId = useId();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState<Month>(monthOf(value || startDay));
  const help = error ?? hint;

  function toggle() {
    if (!open) setMonth(monthOf(value || minDay || startDay));
    setOpen(!open);
  }

  function pick(iso: string) {
    onChange(iso);
    setOpen(false);
  }

  return (
    // z-10 while open: react-native-web gives every View its own stacking context, so the
    // floating calendar has to win at this level to cover the fields that follow.
    <View className={`gap-1 self-stretch ${open ? 'z-10' : ''}`}>
      <Text className="font-bodyStrong text-small text-ink">{label}</Text>
      <View className="flex-row items-center gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityValue={{ text: value ? spokenDay(value) : 'Sin fecha' }}
          accessibilityState={{ expanded: open }}
          aria-describedby={help ? helpId : undefined}
          onPress={toggle}
          className={`min-h-field flex-1 flex-row items-center justify-between rounded-input border-2 bg-surface px-4 ${
            error ? 'border-danger' : open ? 'border-raspberry' : 'border-outline'
          }`}
        >
          <Text className={`font-body text-body ${value ? 'text-ink' : 'text-inkSoft'}`}>
            {value ? formatDay(value) : placeholder}
          </Text>
          <Ionicons name="calendar-outline" size={22} color={colors.raspberry} />
        </Pressable>
        {clearable && value ? (
          <IconButton
            icon="close-circle-outline"
            label={`Quitar ${label}`}
            onPress={() => onChange('')}
          />
        ) : null}
      </View>
      {open ? (
        // Zero-height anchor: the calendar floats over what follows instead of growing the form.
        <View className="z-10 h-0 self-stretch">
          <View className="absolute left-0 top-0 w-measureNarrow max-w-full gap-1 rounded-input border-2 border-outline bg-surface p-2">
            <View className="flex-row items-center justify-between">
              <IconButton
                icon="chevron-back"
                label="Mes anterior"
                onPress={() => setMonth(shiftMonth(month, -1))}
              />
              <Text
                accessibilityRole="header"
                className="font-bodyBold text-body capitalize text-ink"
              >
                {monthTitle(month)}
              </Text>
              <IconButton
                icon="chevron-forward"
                label="Mes siguiente"
                onPress={() => setMonth(shiftMonth(month, 1))}
              />
            </View>
            <View
              className="flex-row"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              {WEEKDAY_INITIALS.map((initial) => (
                <Text
                  key={initial}
                  className="flex-1 text-center font-bodyStrong text-caption text-inkSoft"
                >
                  {initial}
                </Text>
              ))}
            </View>
            {monthGrid(month).map((week, index) => (
              <View key={index} className="flex-row">
                {week.map((iso, cell) =>
                  iso ? (
                    <DayCell
                      key={iso}
                      iso={iso}
                      selected={iso === value}
                      disabled={minDay !== undefined && iso < minDay}
                      onPick={pick}
                    />
                  ) : (
                    <View key={`pad-${cell}`} className="flex-1" />
                  ),
                )}
              </View>
            ))}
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

type DayCellProps = {
  iso: string;
  selected: boolean;
  disabled: boolean;
  onPick: (iso: string) => void;
};

function DayCell({ iso, selected, disabled, onPick }: DayCellProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spokenDay(iso)}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={() => onPick(iso)}
      className={`min-h-touch flex-1 items-center justify-center rounded-full ${selected ? 'bg-raspberry' : ''} ${disabled ? 'opacity-40' : ''}`}
    >
      <Text className={`font-bodyBold text-body ${selected ? 'text-white' : 'text-ink'}`}>
        {Number(iso.slice(8))}
      </Text>
    </Pressable>
  );
}
