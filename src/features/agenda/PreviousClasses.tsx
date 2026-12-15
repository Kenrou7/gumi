import { useState } from 'react';
import { Text, View } from 'react-native';

import { historyLabel, type MyBooking } from '@/features/myBookings/bookingsLogic';
import { formatSessionStart } from '@/features/schedule/scheduleLogic';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';

type Props = { history: MyBooking[]; showBusiness: boolean };

/** "Anteriores": the classes already taken (or cancelled), folded away until asked for. */
export function PreviousClasses({ history, showBusiness }: Props) {
  const [open, setOpen] = useState(false);
  if (history.length === 0) return null;
  return (
    <View className="gap-3 self-stretch">
      <Button
        label={open ? 'Ocultar anteriores' : `Anteriores (${history.length})`}
        variant="secondary"
        onPress={() => setOpen(!open)}
      />
      {open ? (
        <Card>
          {history.map((booking) => (
            <View key={booking.bookingId} className="gap-1 border-b border-hairline pb-3">
              <Text className="font-bodyStrong text-body text-ink">{booking.title}</Text>
              <Text className="font-body text-caption text-inkSoft">
                {formatSessionStart(booking.startsAt)} · Con {booking.instructorName} ·{' '}
                {historyLabel(booking)}
                {showBusiness ? ` · ${booking.businessName}` : ''}
              </Text>
            </View>
          ))}
        </Card>
      ) : null}
    </View>
  );
}
