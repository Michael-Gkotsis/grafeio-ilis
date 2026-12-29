// The «Δύναμη» numbers of a unit that hosts a ΕΣΣΟ (PD.2b, Michael 15/12): the view of the chosen group and the split line.
// Purpose: `useSplitView` makes the `strengthView` of the day for the switch value (`ess`): all people, only the organic
//   or only the guests; with «Όλοι» it also makes the two group views, for the line and the second line of each counter.
// Does NOT: read the route (`useEssoSplit` does) or draw. The two extra views are built ONLY while the split is on «Όλοι».
// Owner layer: renderer/pages/strength. Why: `useStrength` stays short; without guests the one view is the old
//   `strengthView(withAutoOuts(state, date), date, at)`, so the page costs what it always cost.
// Covering test: test/pd2b-split-screen.test.ts.
import { useMemo } from 'react';
import { withAutoOuts } from '../../../../core/outs/autoOut';
import { guestsWord, splitCounts, splitLine, splitSub } from '../../../../core/esso/guestSplit';
import { useEssoSplit } from '../../../features/esso-split';
import { useStore } from '../../../shared/model';
import { strengthView } from '../../../../shared/strengthView';
import { strengthAt } from '../../../../shared/rules';
import { plainDay } from './plain';
import { splitTable } from './splitTable';
import type { StrengthWho } from './useCadreStrength';
import type { Rules } from '../../../../shared/domain';

/**
 * The view of the day for the chosen group, the split line («Οργανική 96 · …», '' = none) and the counters' second lines.
 * @param now the minute of the day; a total counts each office at its own moment (`strengthAt` of its ΗΚΑΙ time)
 */
export function useSplitView(date: string, at: number, who: StrengthWho, now: number) {
  const { state, today } = useStore();
  const atOf = (r: Rules) => strengthAt(r, date, today, now);
  const tick = state.joined && date === today ? now : 0; // a total: the minute of an office can move when `at` does not
  const E = useEssoSplit();
  const on = !!E.split && who !== 'cadre';
  const dayOf = (people: typeof state.people) => {
    const s = withAutoOuts(people === state.people ? state : { ...state, people }, date); // with the automatic exit holders
    return plainDay(s, strengthView(s, date, at, atOf), date, at); // no words of a closed function
  };
  const cut = on && E.val !== 'all';
  const v = useMemo(() => dayOf(cut ? state.people.filter(E.keep) : state.people), [state, date, at, tick, cut, E.keep]);
  const both = on && E.val === 'all';
  const parts = useMemo(() => {
    if (!both || !E.split) return null;
    const guests = E.split.guests;
    return {
      o: dayOf(state.people.filter((p) => !guests.has(p.id))),
      e: dayOf(state.people.filter((p) => guests.has(p.id))),
    };
  }, [state, date, at, tick, both, E.split]);
  const line = both && E.split ? splitLine(E.split, splitCounts(E.split, state.people)) : '';
  const subs = parts && {
    '': splitSub(parts.o.total, parts.e.total),
    present: splitSub(parts.o.present, parts.e.present),
    kol: splitSub(parts.o.kol, parts.e.kol),
    away: splitSub(parts.o.absent, parts.e.absent),
  };
  // PF.2 follow-up: the table under the counters; made only for «Όλοι» from the three views already built
  const table = parts && E.split ? { rows: splitTable(v, parts.o, parts.e), guests: guestsWord(E.split) } : undefined;
  return { E, v, line, subs: subs || undefined, table };
}
