import { Text } from 'react-native';

import { splitBookings } from '@/features/myBookings/bookingsLogic';
import { Card } from '@/ui/Card';

import { creditsSummaryText } from './agendaLogic';
import { PreviousClasses } from './PreviousClasses';
import type { Taken } from './takenApi';

type Props = {
  taken: Taken;
  /** Anteriores belongs to the list view; credits show in both. */
  showPrevious: boolean;
};

/** Under the Agenda: credits left per shop, and the folded "Anteriores". */
export function TakenExtras({ taken, showPrevious }: Props) {
  const { history } = splitBookings(taken.bookings, new Date());
  return (
    <>
      {taken.businesses.length > 0 ? (
        <Card>
          {taken.businesses.map((business) => (
            <Text key={business.businessId} className="font-body text-body text-ink">
              {creditsSummaryText(business)}
            </Text>
          ))}
        </Card>
      ) : null}
      {showPrevious ? (
        <PreviousClasses history={history} showBusiness={taken.businesses.length > 1} />
      ) : null}
    </>
  );
}
