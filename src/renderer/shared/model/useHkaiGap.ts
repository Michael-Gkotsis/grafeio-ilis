// The line «Η ΗΚΑΙ μετρά N κωλυόμενους … και M στελέχη.» of «Δύναμη» and «Σήμερα», made AFTER the screen is drawn.
//
// Purpose: `useHkaiGap` gives `hkaiGapText(state, date)` one moment after the first paint of the screen and after each
//   change of the state or the day ('' until then).
// Does NOT: count (core/hkai/hkaiGap.ts uses the same `hkaiCounts` as the paper) or draw the line.
// Owner layer: renderer/shared/model. Why: `hkaiCounts` is a full ΗΚΑΙ count (bench: about 20 ms with 180 men); in the
//   render it made «Δύναμη» slower to open (PR 2.23 review). Two pages use it, and pages may not import each other.
// Covering test: test/pr223-hkai-screens-ui.test.ts, test/closed-today.test.ts.
import { useEffect, useMemo, useState } from 'react';
import { hkaiGapText, type GapWords } from '../../../core/hkai/hkaiGap';
import { fnShown, sidesOf } from '../lib/functions';
import type { ISODate } from '../../../shared/dates';
import type { AppState } from '../../../shared/domain';

/**
 * What the line may name: no word of a closed function («Ρυθμίσεις › Λειτουργίες»).
 * @see test/closed-today.test.ts
 */
export function gapWordsOf(st: AppState['settings']): GapWords {
  const reasons: [string, string][] = [
    ['guard', 'υπηρεσία'],
    ['records.med', 'ΕΥ'],
    ['records.pun', 'ποινές'],
  ];
  return {
    cadre: fnShown(st, 'cadre') || sidesOf(st) === 'all',
    reasons: reasons.filter(([fn]) => fnShown(st, fn)).map(([, w]) => w),
  };
}

/**
 * @param off - nothing shows the line: do not count
 * @returns the line for `date`, or '' before it is made and when there is nothing to explain
 * @see test/pr223-hkai-screens-ui.test.ts
 */
export function useHkaiGap(state: AppState, date: ISODate, off = false): string {
  const [gap, setGap] = useState('');
  const st = state.settings;
  const words = useMemo(() => gapWordsOf(st), [st]);
  useEffect(() => {
    if (off) return;
    const t = setTimeout(() => setGap(hkaiGapText(state, date, words)), 0);
    return () => clearTimeout(t);
  }, [state, date, words, off]);
  return off ? '' : gap;
}
