import { Text, View } from 'react-native';

import { FillBar } from '@/features/schedule/FillBar';
import { phrase, type Word } from '@/features/vocabulary/vocabulary';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { StatusChip } from '@/ui/StatusChip';

import { canBook, sessionStatus, spotsLabel, timeRange, type PublicSession } from './weekView';

type Props = {
  session: PublicSession;
  now: Date;
  busy: boolean;
  /** Already added to the booking summary (shops with prices book several classes at once). */
  selected?: boolean;
  /** A teacher looking at their own page: show the class, never the book button. */
  preview?: boolean;
  /** What the shop calls this class ("clase", "turno"…). */
  word: Word;
  onBook: () => void;
};

/** One class in the weekly view: time, spots left, state, and the book button when it applies. */
export function SessionCard({
  session,
  now,
  busy,
  selected = false,
  preview = false,
  word,
  onBook,
}: Props) {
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
          <View className="flex-row items-center gap-2">
            <Avatar
              fullName={session.instructorName}
              path={session.instructorAvatarPath}
              size={24}
              enlargeable
            />
            {/* "Profe:" so nobody reads the teacher's face as a list of attendees. */}
            <Text className="font-body text-caption text-inkSoft">
              Profe: {session.instructorName}
            </Text>
          </View>
          {status === 'open' || status === 'full' ? (
            <>
              <Text className="font-body text-caption text-inkSoft">{spotsLabel(session)}</Text>
              <FillBar
                booked={Math.max(0, session.capacity - session.spotsLeft)}
                capacity={session.capacity}
              />
            </>
          ) : null}
        </View>
        <StatusChip status={status} />
      </View>
      {status === 'pending' ? (
        <Text className="font-body text-caption text-inkSoft">
          {phrase(
            'Pendiente: tu profe tiene que confirmar tu pago o cargarte un pack. Si no se resuelve, el lugar se libera 2 h antes de{ la/l} {word}.',
            word,
          )}
        </Text>
      ) : null}
      {canBook(status) && !preview ? (
        <View className="flex-row">
          {selected ? (
            <Text className="mr-3 self-center font-bodyBold text-caption text-mint">
              ✓ En tu reserva
            </Text>
          ) : null}
          <Button
            label={selected ? 'Quitar de mi reserva' : 'Reservar'}
            variant={selected ? 'secondary' : 'primary'}
            loading={busy}
            onPress={onBook}
          />
        </View>
      ) : null}
    </View>
  );
}
