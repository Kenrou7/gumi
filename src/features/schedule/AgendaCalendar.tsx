import { lazy, Suspense, type ComponentProps } from 'react';

// The calendar library is big and only some screens draw it, so it loads when one of them does
// instead of weighing on every first visit (including the home page and sign-in).
const AgendaCalendarView = lazy(() =>
  import('./AgendaCalendarView').then((module) => ({ default: module.AgendaCalendar })),
);

type AgendaCalendarProps = ComponentProps<typeof import('./AgendaCalendarView').AgendaCalendar>;

/** Week (or day) grid with the concrete classes; loads the calendar library on first use. */
export function AgendaCalendar(props: AgendaCalendarProps) {
  return (
    <Suspense fallback={null}>
      <AgendaCalendarView {...props} />
    </Suspense>
  );
}
