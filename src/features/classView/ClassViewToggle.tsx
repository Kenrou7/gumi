import { SegmentedControl } from '@/ui/SegmentedControl';

import type { ViewMode } from './viewMode';

const OPTIONS: { value: ViewMode; label: string; icon: 'calendar-outline' | 'list-outline' }[] = [
  { value: 'calendar', label: 'Calendario', icon: 'calendar-outline' },
  { value: 'list', label: 'Lista', icon: 'list-outline' },
];

/** Calendar / list icon switch shared by the teacher's agenda and the student's business page. */
export function ClassViewToggle({
  value,
  onChange,
}: {
  value: ViewMode;
  onChange: (mode: ViewMode) => void;
}) {
  return (
    <SegmentedControl
      label="Cómo ver las reservas"
      options={OPTIONS}
      value={value}
      onChange={onChange}
    />
  );
}
