import { Text, View } from 'react-native';

import { useUserId } from '@/features/auth/AuthProvider';
import { useBusinessVocabulary } from '@/features/vocabulary/useBusinessVocabulary';
import { phrase } from '@/features/vocabulary/vocabulary';
import { queryKeys } from '@/lib/query/keys';
import { useLiveQuery } from '@/lib/query/useLiveQuery';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';

import {
  formatClock,
  fromWallClock,
  nextSessionToday,
  occupancyLabel,
  toWallClock,
  type CalendarSession,
} from './calendarLogic';
import { loadSessionsInRange } from './scheduleApi';

const NAMES_SHOWN = 6;

type Props = {
  businessId: string;
  onOpen: (session: CalendarSession) => void;
};

/** Start of the next day in Buenos Aires (Argentina has no DST: days are 24h). */
function endOfToday(now: Date): Date {
  const wall = toWallClock(now);
  return fromWallClock(new Date(wall.getFullYear(), wall.getMonth(), wall.getDate() + 1));
}

async function loadNextClass(businessId: string): Promise<CalendarSession | null> {
  const now = new Date();
  // The window starts a day back so a class still in progress is found.
  const from = new Date(now.getTime() - 86_400_000);
  const sessions = await loadSessionsInRange(getSupabase(), businessId, from, endOfToday(now));
  return nextSessionToday(sessions, now) ?? null;
}

/** The next class of the day with who is coming, so the teacher doesn't have to tap anything. */
export function NextClassCard({ businessId, onOpen }: Props) {
  const userId = useUserId() ?? '';
  const { bookable } = useBusinessVocabulary(businessId);
  // A failure just hides the card; the week's calendar shows the error itself.
  const { data: next } = useLiveQuery({
    queryKey: queryKeys.nextClass(userId),
    enabled: userId !== '',
    queryFn: () => loadNextClass(businessId),
  });

  if (!next) return null;
  const names = next.attendees.slice(0, NAMES_SHOWN).map((a) => a.fullName);
  const extra = next.attendees.length - names.length;
  const start = formatClock(toWallClock(new Date(next.startsAt)));
  return (
    <Card tone="highlight">
      <Text accessibilityRole="header" className="font-bodyBold text-small text-raspberry">
        {phrase('Próxim{a/o} {word} de hoy', bookable)}
      </Text>
      <View className="gap-1">
        <Text className="font-heading text-title text-ink">
          {next.title} · {start}
        </Text>
        <Text className="font-bodyStrong text-body text-ink">
          Reservados {occupancyLabel(next)}
        </Text>
        <Text className="font-body text-body text-inkSoft">
          {names.length === 0
            ? 'Todavía no hay nadie anotado.'
            : `Van: ${names.join(', ')}${extra > 0 ? ` y ${extra} más` : ''}`}
        </Text>
      </View>
      <View className="flex-row">
        <Button
          label="Ver la lista"
          variant="secondary"
          accessibilityHint={`Abre ${next.title} de las ${start}`}
          onPress={() => onOpen(next)}
        />
      </View>
    </Card>
  );
}
