import { useEffect, useState } from 'react';

import { toWallClock } from './calendarLogic';
import { msUntilNextMinute, toMinute } from './nowLogic';

/** Buenos Aires wall-clock now, to the minute; re-renders right when the minute changes. */
export function useNowWall(): Date {
  const [now, setNow] = useState(() => toMinute(toWallClock(new Date())));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(() => {
        setNow(toMinute(toWallClock(new Date())));
        schedule();
      }, msUntilNextMinute(new Date()));
    };
    schedule();
    return () => clearTimeout(timer);
  }, []);
  return now;
}
