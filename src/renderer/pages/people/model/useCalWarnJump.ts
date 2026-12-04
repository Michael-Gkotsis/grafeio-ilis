// «Επόμενη ⚠» and the click on a line of «Λίστα» in the «Ημερολόγιο μήνα» (main #561, Michael 4/12).
// Purpose: `useCalWarnJump`: scrolls to a marked cell and flashes it; «Επόμενη ⚠» also keeps the sentence «Κελί i από N:
//   ΟΝΟΜΑ, Ddd dd/mm, ΚΩΔΙΚΟΣ: λόγος» for the bar.
// Does NOT: compute a warning (core/cadre/calDuty.ts) or draw (ui/CalWarnBar.tsx, ui/CalWarnList.tsx).
// Owner layer: renderer/pages/people. Why: split from model/useCalWarns.tsx to keep each hook short; screen only.
// Covering test: test/monthcal-assign.test.ts.
import { useEffect, useRef, useState, type RefObject } from 'react';
import { warnKey, type CalWarns } from '../../../../core/cadre/calDuty';
import type { CalModel } from '../../../../core/cadre/monthCal';
import { shortName } from '../../../../core/model/person';
import { dayTxt, reasonsOf } from './calDutyView';

/** Scrolls to `el` and flashes it for 1.6 s. */
function flash(el: HTMLElement) {
  el.scrollIntoView({ block: 'center', inline: 'center' });
  el.classList.add('mg-flash');
  setTimeout(() => el.classList.remove('mg-flash'), 1600);
}

/** What {@link useCalWarnJump} returns. */
export interface CalWarnJump {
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
 */
export function useCalWarnJump(rootRef: RefObject<HTMLElement>, model: CalModel, warns: CalWarns | null): CalWarnJump {
  const [at, setAt] = useState<string | null>(null);
  const idx = useRef(-1);
  useEffect(() => {
    idx.current = -1;
    setAt(null);
  }, [model.ym, model.unit, warns]);
  const next = () => {
    const els = rootRef.current?.querySelectorAll<HTMLElement>('td.mg-wr');
    if (!els?.length) return;
    idx.current = (idx.current + 1) % els.length;
    const el = els[idx.current];
    flash(el);
    const row = model.rows.find((x) => String(x.p.id) === el.parentElement?.dataset.row);
    const day = model.days[Number(el.dataset.i || 0)];
    if (!row || !day) return setAt(null);
    const why = warns?.cells.get(warnKey(row.p.id, day.d)) || '';
    const who = shortName(row.p) + ', ' + dayTxt(day.d) + ', ' + (el.textContent || '') + ': ';
    setAt('Κελί ' + (idx.current + 1) + ' από ' + els.length + ': ' + who + reasonsOf(why).join(' · '));
  };
  const pick = (pid: number, i: number) => {
    const tr = rootRef.current?.querySelector('tr[data-row="' + pid + '"]');
    const el =
      i >= 0 ? tr?.querySelector<HTMLElement>('td[data-i="' + i + '"]') : tr?.querySelector<HTMLElement>('.mg-tail');
    if (el) flash(el);
  };
  return { at, next, pick };
}
