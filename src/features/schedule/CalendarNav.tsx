import { Pressable, Text, View } from 'react-native';

import type { WeekStart } from '@/features/calendar/calendarPrefs';
import { Button } from '@/ui/Button';

import { rangeLabel, type CalendarMode } from './calendarLogic';

type Props = {
  date: Date;
  mode: CalendarMode;
  weekStart: WeekStart;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
};

function Arrow({ glyph, label, onPress }: { glyph: string; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="h-touch w-touch items-center justify-center rounded-pill bg-raspberrySoft"
    >
      <Text className="font-bodyBold text-lead text-raspberry">{glyph}</Text>
    </Pressable>
  );
}

/** Previous/next arrows (a day on phones, a week on wide screens), the range label and "Hoy". */
export function CalendarNav({ date, mode, weekStart, onPrevious, onNext, onToday }: Props) {
  const unit = mode === 'week' ? 'Semana' : 'Día';
  return (
    <View className="flex-row flex-wrap items-center gap-2 self-stretch">
      <Arrow glyph="‹" label={`${unit} anterior`} onPress={onPrevious} />
      <Text
        accessibilityRole="header"
        className="min-w-navLabel flex-1 text-center font-bodyBold text-body text-ink"
      >
        {rangeLabel(date, mode, weekStart)}
      </Text>
      <Arrow glyph="›" label={`${unit} siguiente`} onPress={onNext} />
      <Button label="Hoy" variant="secondary" onPress={onToday} />
    </View>
  );
}
