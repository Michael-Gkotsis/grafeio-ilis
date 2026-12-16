// The numbers of «Στήσιμο › Καταστάσεις», made AFTER the page is drawn.
// Purpose: `useStatesToday` gives `hkStatesToday(state, day)` one moment after the first paint and after each change of the
//   state or the day (null until then).
// Does NOT: count (core/hkai/hkStates.ts runs the same classification as the paper) or draw.
// Owner layer: renderer/pages/hkai. Why: a full ΗΚΑΙ classification is about 20 ms with 180 men; in the render it would slow
//   the first paint of the page (same rule as `useHkaiGap`).
// Covering test: test/pc6a-setup-page.test.ts.
import { useEffect, useState } from 'react';
import { type HkStatesToday, hkStatesToday } from '../../../../core/hkai/hkStates';
import type { ISODate } from '../../../../shared/dates';
import type { AppState } from '../../../../shared/domain';

/** @returns the numbers for `date`, or null before they are made */
export function useStatesToday(state: AppState, date: ISODate): HkStatesToday | null {
  const [now, setNow] = useState<HkStatesToday | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setNow(hkStatesToday(state, date)), 0);
    return () => clearTimeout(t);
  }, [state, date]);
  return now;
}
