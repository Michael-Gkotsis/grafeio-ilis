// «Επόμενη ⚠» and the click on a line of «Λίστα» in the «Ημερολόγιο μήνα» (main #561, Michael 4/12).
// Purpose: `useCalWarnJump`: scrolls to a marked cell and flashes it; «Επόμενη ⚠» also keeps the sentence «Κελί i από N:
//   ΟΝΟΜΑ, Ddd dd/mm, ΚΩΔΙΚΟΣ: λόγος» for the bar.
// Does NOT: compute a warning (core/cadre/calDuty.ts) or draw (ui/CalWarnBar.tsx, ui/CalWarnList.tsx).
// Owner layer: renderer/pages/people. Why: split from model/useCalWarns.tsx to keep each hook short; screen only.
// Covering test: test/monthcal-assign.test.ts.
import { useEffect, useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { warnKey, type CalWarns } from '../../../../core/cadre/calDuty';
import type { CalModel, CalRow } from '../../../../core/cadre/monthCal';
import { shortName } from '../../../../core/model/person';
import { dayTxt, reasonsOf } from './calDutyView';

/** Scrolls to `el` and flashes it for 1.6 s. */
function flash(el: HTMLElement) {
  el.scrollIntoView({ block: 'center', inline: 'center' });
  el.classList.add('mg-flash');
  setTimeout(() => el.classList.remove('mg-flash'), 1600);
}

/** The duty cells with a ⚠, in the order the grid draws them. */
const markedCells = (rows: CalRow[], model: CalModel, warns: CalWarns) =>
  rows.flatMap((row) =>
    row.cells.flatMap((c, i) => {
      const why = c.kind === 'duty' ? warns.cells.get(warnKey(row.p.id, model.days[i].d)) : undefined;
      return why ? [{ row, i, why }] : [];
    }),
  );

/** What {@link useCalWarnJump} returns. */
export interface CalWarnJump {
  /** The row the grid must have drawn (a total draws its rows in parts). */
  reach?: string;
  /** The sentence about the cell «Επόμενη ⚠» showed last; null before it, and after the month or the ⚠ change. */
  at: string | null;
  next: () => void;
  /** Scrolls to the cell of soldier `pid`, day column `i` (−1 = his «Υπ.» cell) and flashes it. */
  pick: (pid: number, i: number) => void;
}

/**
 * @param rootRef the root of the screen, where the marked cells (`td.mg-wr`) are
 * @param model the shown model
 * @param warns the ⚠ of the month, null while «Δείξε ⚠» is off
 * @param rows the rows the grid shows (the filters applied), in its order
 * @param onShow brings the day column into view first (a calendar that shows half a month)
 */
export function useCalWarnJump(
  rootRef: RefObject<HTMLElement>,
  model: CalModel,
  warns: CalWarns | null,
  rows: CalRow[] = model.rows,
  onShow?: (i: number) => void,
): CalWarnJump {
  const [at, setAt] = useState<string | null>(null);
  const [reach, setReach] = useState<string>();
  const idx = useRef(-1);
  useEffect(() => {
    idx.current = -1;
    setAt(null);
  }, [model.ym, model.unit, warns]);
  // the cell of soldier `pid`, day column `i` (−1 = «Υπ.»): its row is drawn first, then it flashes
  const pick = (pid: number, i: number) => {
    flushSync(() => {
      setReach(String(pid));
      onShow?.(i);
    });
    const tr = rootRef.current?.querySelector('tr[data-row="' + pid + '"]');
    const el =
      i >= 0 ? tr?.querySelector<HTMLElement>('td[data-i="' + i + '"]') : tr?.querySelector<HTMLElement>('.mg-tail');
    if (el) flash(el);
  };
  const next = () => {
    const marked = warns ? markedCells(rows, model, warns) : [];
    if (!marked.length) return;
    idx.current = (idx.current + 1) % marked.length;
    const { row, i, why } = marked[idx.current];
    pick(row.p.id, i);
    const who = shortName(row.p) + ', ' + dayTxt(model.days[i].d) + ', ' + row.cells[i].text + ': ';
    setAt('Κελί ' + (idx.current + 1) + ' από ' + marked.length + ': ' + who + reasonsOf(why).join(' · '));
  };
  return { at, reach, next, pick };
}
