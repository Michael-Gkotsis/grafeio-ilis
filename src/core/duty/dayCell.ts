// The cell of one day in the «Έλεγχος υπηρεσιών»: one rule for the screen grid and the Excel, so they never differ.
//
// Purpose: `dayCell`: the duty codes of the day (made by the caller), else the reason of the absence (Κ.Α, ΑΝ.ΑΔ, Ε.Υ…;
//   early departure day: ΠΡΟΑΝ.), else empty.
// Does NOT: find the duties of the day (core/duty/dutyCheckCells.ts, core/cadre/checkRoster.ts).
// Owner layer: core/duty (pure: no fs, no Electron, no React).
// Why: @decision Michael 1/12 (main #426): the screen grid shows the reason of the absence like the Excel. The code of
//   a move reason (μετάθεση, σχολείο…) goes here later, after the absence (main #463).
// Covering test: test/elegxos-plegma-kodikoi.test.ts.
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import type { Status } from '../model/status';
import { absCode } from '../people/kinds';
import { absDayCode } from '../statuses/imer';
import { dutyMin, statusesFrom } from './statuses';

/** The text of the cell; `abs`: it is a reason of absence (the grid shows it in italics). */
export interface DayCellOut {
  text: string;
  abs: boolean;
}

/**
 * @param ls `live(s)`, once for the whole grid (not per cell)
 * @param duty the duty codes of the day joined with «/» (empty or undefined: no duty)
 */
export function dayCell(
  s: Pick<AppState, 'settings'>,
  ls: Status[],
  pid: number,
  d: ISODate,
  duty: string | undefined,
): DayCellOut {
  if (duty) return { text: duty, abs: false };
  const st = statusesFrom(ls, pid, d, dutyMin(s.settings)).find((t) => absCode(t, s.settings.lists));
  if (st) return { text: absDayCode(st, d, s.settings)!, abs: true };
  return { text: '', abs: false };
}
