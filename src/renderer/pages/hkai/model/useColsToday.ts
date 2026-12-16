// The numbers of «Στήσιμο › Στήλες», made AFTER the page is drawn.
// Purpose: `useColsToday` gives ONE `hkaiCounts` of the day and the numbers of each column with a value of the app (one
//   classification for all of them), one moment after the first paint and after each change of the state or the day (null until then).
// Does NOT: count differently from the paper (`hkaiCounts` is the paper's count) or draw.
// Owner layer: renderer/pages/hkai. Why: a full ΗΚΑΙ classification is about 20 ms with 180 men; in the render it would slow the
//   first paint of the page (same rule as `useStatesToday` and `useHkaiGap`).
// Covering test: test/pc6b-cols-screen.test.ts.
import { useEffect, useState } from 'react';
import { type Hkai, hkaiClassify } from '../../../../core/duty/hkaiCount';
import { hkValueCounts } from '../../../../core/hkai/hkValueCounts';
import { hkInfoColsOf } from '../../../../core/people/hkInfoCols';
import type { ISODate } from '../../../../shared/dates';
import type { AppState } from '../../../../shared/domain';
import { hkaiCounts } from '../../../../shared/rules';

/** The numbers of a day for the picture. */
export interface ColsToday {
  hk: Hkai;
  /** Column key → ΗΚΑΙ row → people, for the columns with a value of the app. */
  vals: Record<string, Record<string, number>>;
}

/** @returns the numbers for `date`, or null before they are made */
export function useColsToday(state: AppState, date: ISODate): ColsToday | null {
  const [now, setNow] = useState<ColsToday | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      const info = hkInfoColsOf(state.settings.lists).filter((x) => x.val);
      const cls = info.length ? hkaiClassify(state, date) : undefined;
      setNow({
        hk: hkaiCounts(state, date),
        vals: Object.fromEntries(info.map((x) => [x.key, hkValueCounts(state, date, x.val!, cls)])),
      });
    }, 0);
    return () => clearTimeout(t);
  }, [state, date]);
  return now;
}
