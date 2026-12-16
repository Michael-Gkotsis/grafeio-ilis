// The text picture of the back page, made AFTER the first paint.
// Purpose: `useBackToday` gives the lines of every part for the day (`backPicture`), one moment after the first paint and after
//   each change of the state or the day (null until then).
// Does NOT: draw or save. Why: the lines need a full ΗΚΑΙ classification when a part takes people from a column, so it must not slow the page.
// Owner layer: renderer/pages/hkai. Same rule as `useColsToday`.
// Covering test: test/pc6c-parts-screen.test.ts.
import { useEffect, useState } from 'react';
import { type PicPart, backPicture } from '../../../../core/hkai/backPicture';
import type { ISODate } from '../../../../shared/dates';
import type { AppState } from '../../../../shared/domain';

/** @returns the parts of the picture for `date`, or null before they are made */
export function useBackToday(state: AppState, date: ISODate, enabled = true): PicPart[] | null {
  const [now, setNow] = useState<PicPart[] | null>(null);
  useEffect(() => {
    if (!enabled) return undefined;
    const t = setTimeout(() => setNow(backPicture(state, date)), 0);
    return () => clearTimeout(t);
  }, [state, date, enabled]);
  return now;
}
