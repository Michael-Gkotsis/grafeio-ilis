// The rows of the «Ημερολόγιο μήνα» grid (main #434).
// Purpose: `useCalRows` turns the rows of the model into `GridRow`s. A row keeps the same object while nothing in it changes,
//   so the memo rows of `MonthGrid` redraw only the row that changed (150+ soldiers on an Atom).
// Does NOT: draw the grid or write anything.
// Owner layer: renderer/pages/people. Why: the same cache as the «Πρόγραμμα αδειών» rows (pages/cadre/model/usePlanRows.tsx).
// Covering test: test/month-cal-7a.test.ts.
import { useMemo, useRef } from 'react';
import { dm, dow, type ISODate } from '../../../../core/lib/dates';
import { CAL_DN, type CalCell, type CalModel, type CalRow } from '../../../../core/cadre/monthCal';
import { warnKey, type CalWarns } from '../../../../core/cadre/calDuty';
import type { SwapCell } from '../../../../core/duty/swapDuties';
import { fullName } from '../../../../core/model/person';
import { RkName } from '../../../entities/person';
import { useNav } from '../../../shared/model';
import type { GridCell, GridRow } from '../../../shared/ui';
import { warnTip } from './calDutyView';

/** The classes of a cell: its kind, the move-reason line and the stripes of an exception. */
export const calCls = (c: CalCell) =>
  (c.kind ? 'mg-' + c.kind : '') +
  (c.move ? ' mg-mv' : '') +
  (c.skip && c.kind !== 'skip' ? ' mg-skip' : '') +
  (c.auto ? ' mg-auto' : '');
const autoTxt = (guard: boolean) =>
  (guard ? 'Δεν έχει υπηρεσία ούτε κατάσταση' : 'Δεν έχει κατάσταση') +
  ' που τον κρατά μέσα. Αλλάζει με «Μένει μέσα» ή «ΔΝ» από το μενού ή στους Εξοδούχους.';
/**
 * The tip of a cell: «Έξοδος» / «ΔΝ» and «Εξαίρεση από υπηρεσίες». With the automatic exit holders: «Πέμ 03/12 · Έξοδος
 * (αυτόματα)» and its reason; an empty cell that stays in says «μένει μέσα» and why (`c.tip`, core/outs/autoOut.ts);
 * an absence code that ends before the exit start adds «έξοδος απόψε (αυτόματα)».
 */
export function calTip(c: CalCell, d: ISODate, guard = true): string {
  const day = dow(d) + ' ' + dm(d);
  const sk = c.skip ? (c.kind === 'out' ? ' · ' : '') + 'Εξαίρεση από υπηρεσίες' : '';
  const skLine = c.skip ? '\n' + sk : '';
  if (c.auto) return day + ' · Έξοδος (αυτόματα)' + sk + '\n' + autoTxt(guard);
  if (!c.text && c.stay)
    return (
      day + ' · μένει μέσα\nΤο όρισες με «Μένει μέσα» ή στους Εξοδούχους. Το «Σβήσε» τον γυρίζει στο αυτόματο.' + skLine
    );
  if (!c.text && c.tip) {
    const away = c.tip.startsWith('Σε άδεια');
    const m = c.tip.match(/^Μένει μέσα · (.*)$/);
    return day + ' · ' + (away ? c.tip : 'μένει μέσα') + (m ? '\n' + m[1] : away ? '' : '\n' + c.tip) + skLine;
  }
  if (c.text && c.tip) return day + ' · ' + c.text + ' · ' + c.tip + skLine;
  return (c.kind === 'out' ? (c.text === CAL_DN ? 'ΔΝ' : 'Έξοδος') : '') + sk;
}

const sigOf = (r: CalRow, pick: string, over: string, wk: string[], guard: boolean) =>
  [
    guard,
    pick,
    over,
    wk.join('¦'),
    r.p.last,
    r.p.first,
    r.p.rank,
    r.total,
    r.cells
      .map(
        (c) =>
          c.text +
          c.kind +
          (c.move ? 'm' : '') +
          (c.skip ? 's' : '') +
          (c.auto ? 'a' : '') +
          (c.stay ? 'y' : '') +
          (c.tip || ''),
      )
      .join('|'),
  ].join('~');

// The cells of a row: `pick` = the day picked first for «Ανταλλαγή»; `wk[i]` = the ⚠ of day i (main #438).
const cellsOf = (r: CalRow, model: CalModel, pick: string, wk: string[], guard: boolean): GridCell[] =>
  r.cells.map((c, i) => {
    const picked = !!pick && model.days[i].d === pick;
    const w = wk[i];
    const tip = warnTip(calTip(c, model.days[i].d, guard), model.days[i].d, c.text, r.p.last, w);
    return c.text || c.skip || c.tip || picked
      ? {
          text: c.text,
          cls: calCls(c) + (c.text.length > 4 ? ' mg-long' : '') + (picked ? ' mg-pick' : '') + (w ? ' mg-wr' : ''),
          tip: tip || undefined,
        }
      : {};
  });

/**
 * The `GridRow`s of the shown model. `first` = the cell picked first for a «Ανταλλαγή» (main #436): it gets `mg-pick`.
 * `warns` = the ⚠ of the month (main #438), null when «Δείξε ⚠» is off: a duty cell gets `mg-wr`, the «Υπ.» `mg-over`.
 */
export function useCalRows(model: CalModel, first?: SwapCell | null, warns?: CalWarns | null, guard = true): GridRow[] {
  const nav = useNav();
  const cache = useRef(new Map<number, { sig: string; row: GridRow }>());
  return useMemo(() => {
    const old = cache.current;
    const next = new Map<number, { sig: string; row: GridRow }>();
    const out = model.rows.map((r) => {
      const pick = first && first.pid === r.p.id ? first.date : '';
      const wk = r.cells.map((c, i) =>
        warns && c.kind === 'duty' ? warns.cells.get(warnKey(r.p.id, model.days[i].d)) || '' : '',
      );
      const over = warns?.over.get(r.p.id) || '';
      const sig = sigOf(r, pick, over, wk, guard);
      const hit = old.get(r.p.id);
      if (hit && hit.sig === sig) {
        next.set(r.p.id, hit);
        return hit.row;
      }
      const row: GridRow = {
        id: String(r.p.id),
        head: (
          <button
            type="button"
            className="mg-who"
            onClick={() => nav.openPerson(r.p.id)}
            data-tip={fullName(r.p)}
            data-tip-side="right"
          >
            <RkName p={r.p} fn={fullName} />
          </button>
        ),
        cells: cellsOf(r, model, pick, wk, guard),
        tail: guard ? (
          <b
            className={over ? 'mg-over' : undefined}
            data-tip={over ? 'Υπηρεσίες του μήνα\n⚠ ' + over : 'Υπηρεσίες του μήνα (όπως στον Έλεγχο υπηρεσιών)'}
            data-tip-side="left"
          >
            {r.total}
          </b>
        ) : undefined,
      };
      next.set(r.p.id, { sig, row });
      return row;
    });
    cache.current = next;
    return out;
  }, [model, first, warns, guard]);
}
