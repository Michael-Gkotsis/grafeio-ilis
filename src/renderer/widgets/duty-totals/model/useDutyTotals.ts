// The state of the duty totals: the period, the split, the order, the open person and how many rows are drawn.
//
// Purpose: `useDutyTotals` (period and split are route parameters `dtf`, `dtt`, `dtby`).
// Does NOT: draw (ui/) or write the Excel (useTotalsExport.ts).
// Owner layer: renderer/widgets/duty-totals. Why: the duties are counted again only when the people or the period
//   change; typing in the search only picks rows.
// Covering test: test/duty-totals-screens.test.ts.
import { useMemo, useState } from 'react';
import { isHol } from '../../../../shared/rules';
import { tallyRows, tallyShown, type TallyCol, type TallyPerson } from '../../../../core/cadre/dutyTally';
import { DAY_MAX, lastMonths, spanDays, tallyChips, tallyPeriod, tallySpan } from '../../../../core/cadre/tallyPeriod';
import { useNav, useStore } from '../../../shared/model';
import { columnsOf, nextSort, sortRows, splitOf, type TotalsSort } from './totalsView';

/** Rows drawn at once (a slow PC draws the rest on scroll). */
const PAGE = 60;

/** How many rows to draw; starts again when `key` changes. */
function useDrawnRows(key: string) {
  const [drawn, setDrawn] = useState({ key, n: PAGE });
  const n = drawn.key === key ? drawn.n : PAGE;
  return { n, more: () => setDrawn({ key, n: n + PAGE }) };
}

export function useDutyTotals(people: TallyPerson[], services: TallyCol[], keep: (key: string) => boolean) {
  const { state, today } = useStore();
  const nav = useNav();
  const by = splitOf(nav.params.dtby);
  const all = useMemo(() => tallySpan(people, today), [people, today]);
  const { from, to } = tallyPeriod(nav.params.dtf, nav.params.dtt, all);
  const chips = tallyChips(state, today, all);
  const tooLong = by === 'd' && spanDays({ from, to }) > DAY_MAX;
  const counted = useMemo(
    () => (tooLong ? [] : tallyShown(tallyRows(people, from, to, by, today))),
    [people, from, to, by, today, tooLong],
  );
  const [sort, setSort] = useState<TotalsSort>(null);
  const [open, setOpen] = useState('');
  const rows = useMemo(
    () =>
      sortRows(
        counted.filter((r) => keep(r.key)),
        sort,
      ),
    [counted, keep, sort],
  );
  const cols = useMemo(
    () => (tooLong ? [] : columnsOf(by, services, from, to, (d) => isHol(state.settings, d))),
    [tooLong, by, services, from, to, state.settings],
  );
  const drawn = useDrawnRows([from, to, by, sort?.k, sort?.dir, rows.length].join('|'));
  return {
    by,
    from,
    to,
    chips,
    tooLong,
    rows,
    cols,
    drawn,
    sort,
    open,
    /** no duties at all in the period (before the search) */
    empty: !tooLong && counted.every((r) => !r.total),
    onSort: (k: string) => setSort(nextSort(sort, k)),
    onOpen: (key: string) => setOpen(open === key ? '' : key),
    setPeriod: (f: string, t: string) => nav.set({ dtf: f, dtt: t }),
    setSplit: (v: string) => nav.set({ dtby: v }),
    showLastMonths: () => {
      const p = lastMonths({ from, to });
      nav.set({ dtf: p.from, dtt: p.to });
    },
  };
}
export type DutyTotalsModel = ReturnType<typeof useDutyTotals>;
