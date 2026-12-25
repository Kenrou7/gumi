import { Text } from 'react-native';

import { BookingCard } from '@/features/myBookings/BookingCard';
import type { MyBooking } from '@/features/myBookings/bookingsLogic';
import { PanelModal } from '@/features/schedule/PanelModal';
import { Button } from '@/ui/Button';

type TakenClassDetailProps = {
  booking: MyBooking;
  businessSlug: string;
  /** Reloads the agenda after a cancel or a companion change. */
  onChanged: () => Promise<void>;
  onClose: () => void;
};

/** Detail of a class the account takes: cancel, calendar, companion; never who else goes. */
export function TakenClassDetail({
  booking,
  businessSlug,
  onChanged,
  onClose,
}: TakenClassDetailProps) {
  // After a cancel the booking leaves the reloaded agenda, so the parent drops this detail.
  return (
    <PanelModal onClose={onClose}>
      <Text accessibilityRole="header" className="font-heading text-title text-ink">
        Tu reserva
      </Text>
      <BookingCard
        booking={booking}
        now={new Date()}
        showBusiness
        businessSlug={businessSlug}
        onCancelled={onChanged}
      />
      <Button label="Cerrar" variant="ghost" onPress={onClose} />
    </PanelModal>
  );
}
