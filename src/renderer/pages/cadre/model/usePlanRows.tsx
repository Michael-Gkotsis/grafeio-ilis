// The rows of the leave plan grid.
// Purpose: `usePlanRows` turns the members and the month index into `GridRow`s. A row keeps the same object while nothing in it
//   changes, so the memo rows of `MonthGrid` redraw only the row that changed.
// Does NOT: draw the grid or write anything.
// Owner layer: renderer/pages/cadre. Why: ported from main (screens/cadrePlan.ts, Michael 17/11).
// Covering test: test/cadre-leave-screens.test.ts.
import { OfficeTag } from '../../../entities/person';
import { useMemo, useRef } from 'react';
import { leaveLeftText, rangeTxt, type MonthIndex } from '../../../../shared/cadrePlan';
import type { Cadre } from '../../../../shared/domain';
import { rankTxt } from '../../../../shared/ranks';
import { useStore } from '../../../shared/model';
import type { GridRow } from '../../../shared/ui';
import { cadreShows } from './cadreShows';

type CachedRow = { sig: string; row: GridRow };

/** What the row of one member says, joined: when it is equal, the old row object is reused. */
function rowSignature(c: Cadre, lv: ReturnType<typeof leaveLeftText>, year: number, index: MonthIndex) {
  const cs = index.cells.get(c.id);
  const nd = index.noDuty.get(c.id);
  const days = index.days.map((_, i) => {
    const v = cs?.[i];
    const no = nd?.[i];
    return (v ? v.id + v.kind + v.code : '') + (no ? '!' + no.id : '');
  });
  return [rankTxt(c), c.spec, c.last, c.first, lv.text, lv.neg, lv.tip, year, days.join('|')].join('~');
}

/** Builds the row of one member. `open` opens the card of the member with the ids of the rows shown. */
function buildRow(
  c: Cadre,
  lv: ReturnType<typeof leaveLeftText>,
  index: MonthIndex,
  open: () => void,
  duty: boolean,
): GridRow {
  const cs = index.cells.get(c.id);
  const nd = index.noDuty.get(c.id);
  return {
    id: c.id,
    head: (
      <button
        type="button"
        className="mg-who"
        onClick={open}
        data-tip={rankTxt(c) + ' ' + c.last + ' ' + c.first + (c.role ? ' · ' + c.role : '')}
        data-tip-side="right"
      >
        <b>{rankTxt(c)}</b>
        {c.spec ? ' (' + c.spec + ')' : ''} {c.last} {c.first}
        <OfficeTag sub={c.sub} />
      </button>
    ),
    cells: index.days.map((_, i) => {
      const v = cs?.[i];
      const no = nd?.[i];
      if (!v && !no) return {};
      const tip = [
        v && v.name + ' · ' + rangeTxt(v) + (v.note ? ' · ' + v.note : ''),
        duty && no && 'Δεν θέλει υπηρεσία · ' + rangeTxt(no) + (no.note ? ' · ' + no.note : ''),
      ]
        .filter(Boolean)
        .join('\n');
      return { text: v?.code, cls: v ? 'mg-' + v.fam : undefined, tip, mark: !!no };
    }),
    tail: (
      <span className={lv.neg ? 'mg-neg' : undefined} data-tip={lv.tip || undefined} data-tip-side="left">
        {lv.text}
      </span>
    ),
  };
}

/**
 * @param people - the members of the rows, in order
 * @param index - the month index
 * @param year - the year of the «Μένουν» column
 * @param onOpen - opens a member's card with the ids of the rows (for the Up/Down walk)
 */
export function usePlanRows(
  people: Cadre[],
  index: MonthIndex,
  year: number,
  onOpen: (id: string, ids: string[]) => void,
): GridRow[] {
  const { state, today } = useStore();
  const cache = useRef(new Map<string, CachedRow>());
  // why a ref: a cached row keeps its click handler, which must still walk the ids of the list shown NOW (after a filter change)
  const idsRef = useRef<string[]>([]);
  idsRef.current = useMemo(() => people.map((c) => c.id), [people]);
  const { duty } = cadreShows(state.settings);
  return useMemo(() => {
    const old = cache.current;
    const next = new Map<string, CachedRow>();
    const out = people.map((c) => {
      const lv = leaveLeftText(state, c.id, year, today);
      const sig = rowSignature(c, lv, year, index) + duty;
      const hit = old.get(c.id);
      if (hit && hit.sig === sig) {
        next.set(c.id, hit);
        return hit.row;
      }
      const row = buildRow(c, lv, index, () => onOpen(c.id, idsRef.current), duty);
      next.set(c.id, { sig, row });
      return row;
    });
    cache.current = next;
    return out;
  }, [people, index, state.cadreGrants, state.cadreAbs, state.settings, year, today]);
}
