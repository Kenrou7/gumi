import { SegmentedControl } from '@/ui/SegmentedControl';

import { AGENDA_FILTER_OPTIONS, type AgendaFilter } from './agendaLogic';

/** "Todas / Doy / Tomo"; only rendered when the account has both kinds of classes. */
export function AgendaFilterControl({
  value,
  onChange,
}: {
  value: AgendaFilter;
  onChange: (filter: AgendaFilter) => void;
}) {
  return (
    <SegmentedControl
      label="Qué reservas ver"
      options={AGENDA_FILTER_OPTIONS}
      value={value}
      onChange={onChange}
    />
  );
}
