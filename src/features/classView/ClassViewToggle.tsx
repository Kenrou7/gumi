import { SegmentedControl } from '@/ui/SegmentedControl';

import type { ViewMode } from './viewMode';

const OPTIONS: { value: ViewMode; label: string }[] = [
  { value: 'calendar', label: 'Calendario' },
  { value: 'list', label: 'Lista' },
];

/** "Calendario | Lista" switch shared by the teacher's agenda and the student's business page. */
export function ClassViewToggle({
  value,
  onChange,
}: {
  value: ViewMode;
  onChange: (mode: ViewMode) => void;
}) {
  return (
    <SegmentedControl
      label="Cómo ver las clases"
      options={OPTIONS}
      value={value}
      onChange={onChange}
    />
  );
}
