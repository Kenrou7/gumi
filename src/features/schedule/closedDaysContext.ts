import { createContext } from 'react';

import type { ClosedPeriod } from './closedDaysLogic';

/** The closed days the calendar header marks; a context because the widget renders its header itself. */
export const ClosedPeriodsContext = createContext<ClosedPeriod[]>([]);
