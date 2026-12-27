'use client';

import { useEffect, useState } from 'react';
import { isSnowSeason } from './season';

/** True from December to February. Re-checked hourly and whenever the tab comes back,
 *  so a page left open across 1 December or 1 March switches by itself. */
export function useSnowSeason(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const check = () => setOn(isSnowSeason(new Date()));
    check();
    const timer = window.setInterval(check, 60 * 60 * 1000);
    document.addEventListener('visibilitychange', check);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', check); };
  }, []);
  return on;
}
