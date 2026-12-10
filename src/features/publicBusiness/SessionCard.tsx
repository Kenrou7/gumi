import { Text, View } from 'react-native';

import { Button } from '@/ui/Button';
import { StatusChip } from '@/ui/StatusChip';

import { canBook, sessionStatus, spotsLabel, timeRange, type PublicSession } from './weekView';

type Props = { session: PublicSession; now: Date; busy: boolean; onBook: () => void };

/** One class in the weekly view: time, spots left, state, and the book button when it applies. */
export function SessionCard({ session, now, busy, onBook }: Props) {
  const status = sessionStatus(session, now);
  const dimmed = status === 'past' || status === 'cancelled';

  return (
    <View className="gap-2 border-b border-hairline pb-4">
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1 gap-1">
          <Text
            className={`font-bodyStrong text-body ${dimmed ? 'text-inkSoft' : 'text-ink'} ${status === 'cancelled' ? 'line-through' : ''}`}
          >
            {timeRange(session)} · {session.title}
          </Text>
          {status === 'open' || status === 'full' ? (
            <Text className="font-body text-caption text-inkSoft">{spotsLabel(session)}</Text>
          ) : null}
        </View>
        <StatusChip status={status} />
      </View>
      {status === 'pending' ? (
        <Text className="font-body text-caption text-inkSoft">
          Pendiente: tu profe tiene que cargarte un pack. Si no se resuelve, el lugar se libera 2 h
          antes de la clase.
        </Text>
      ) : null}
      {canBook(status) ? (
        <View className="flex-row">
          <Button label="Reservar" loading={busy} onPress={onBook} />
        </View>
      ) : null}
    </View>
  );
}
