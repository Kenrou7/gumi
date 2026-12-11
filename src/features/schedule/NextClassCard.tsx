import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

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
  /** Bumps when something changed, to reload. */
  version: number;
  onOpen: (session: CalendarSession) => void;
};

/** Start of the next day in Buenos Aires (Argentina has no DST: days are 24h). */
function endOfToday(now: Date): Date {
  const wall = toWallClock(now);
  return fromWallClock(new Date(wall.getFullYear(), wall.getMonth(), wall.getDate() + 1));
}

/** The next class of the day with who is coming, so the teacher doesn't have to tap anything. */
export function NextClassCard({ businessId, version, onOpen }: Props) {
  const [next, setNext] = useState<CalendarSession | null | undefined>(undefined);

  useEffect(() => {
    let stale = false;
    const now = new Date();
    // The window starts a day back so a class still in progress is found.
    const from = new Date(now.getTime() - 86_400_000);
    loadSessionsInRange(getSupabase(), businessId, from, endOfToday(now))
      .then((sessions) => {
        if (!stale) setNext(nextSessionToday(sessions, now) ?? null);
      })
      .catch((error) => {
        console.error('No se pudo cargar la próxima clase', error);
        if (!stale) setNext(null);
      });
    return () => {
      stale = true;
    };
  }, [businessId, version]);

  if (!next) return null;
  const names = next.attendees.slice(0, NAMES_SHOWN).map((a) => a.fullName);
  const extra = next.attendees.length - names.length;
  const start = formatClock(toWallClock(new Date(next.startsAt)));
  return (
    <Card tone="highlight">
      <Text accessibilityRole="header" className="font-bodyBold text-small text-raspberry">
        Próxima clase de hoy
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
