// The cell of one day in the «Έλεγχος υπηρεσιών»: one rule for the screen grid and the Excel, so they never differ.
//
// Purpose: `dayCell`: the duty codes of the day (made by the caller), else «-» or the code of the move reason on a day out
//   of the strength, else the reason of the absence (Κ.Α, ΑΝ.ΑΔ, Ε.Υ…; early departure day: ΠΡΟΑΝ.; a move reason that
//   keeps him in the strength: its code), else empty. `monthPeople`: the soldiers of a month.
// Does NOT: find the duties of the day (core/duty/dutyCheckCells.ts, core/cadre/checkRoster.ts).
// Owner layer: core/duty (pure: no fs, no Electron, no React).
// Why: @decision Michael 1/12 (main #426): the screen grid shows the reason of the absence like the Excel.
//   @decision Michael 1/12 (main #428): the code of a move reason (σχολείο, μετάθεση…) is here too; out of the strength
//   wins over everything else, as in the Ημερολόγιο κωλυομένων, and stays after he comes back.
// Covering tests: test/elegxos-plegma-kodikoi.test.ts, test/kinisi-logoi-kodikoi.test.ts.
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import type { Status } from '../model/status';
import type { Person } from '../model/person';
import { absCode, apsMove } from '../people/kinds';
import { absDayCode, absTypeFallback, outCell } from '../statuses/imer';
import { dutyMin, statusesFrom } from './statuses';

/**
 * The text of the cell; `abs`: it is a reason of absence (the grid shows it in italics); `move`: the code of a move
 * reason or «-» out of the strength (the Excel shows it in grey italics too); `plain`: the code of hospital / honorary
 * leave (ΝΟΣ, Τ.Α: no dot, so the Excel needs the flag to draw it as an absence).
 */
export interface DayCellOut {
  text: string;
  abs: boolean;
  move?: true;
  plain?: true;
}

/**
 * @param ls `live(s)`, once for the whole grid (not per cell)
 * @param duty the duty codes of the day joined with «/» (empty or undefined: no duty)
 * @param p the soldier, for the days out of the strength; without it (a cadre member) they are not checked
 */
export function dayCell(
  s: Pick<AppState, 'settings'>,
  ls: Status[],
  pid: number,
  d: ISODate,
  duty: string | undefined,
  p?: Person,
): DayCellOut {
  if (duty) return { text: duty, abs: false };
  const oc = p && !p.cid ? outCell(s, p, d) : null;
  if (oc) return { text: oc.code, abs: true, move: true };
  const st = statusesFrom(ls, pid, d, dutyMin(s.settings)).find((t) => absDayCode(t, d, s.settings));
  if (st)
    return {
      text: absDayCode(st, d, s.settings)!,
      abs: true,
      ...(!absCode(st, s.settings.lists) && absTypeFallback(st, s.settings) ? { plain: true as const } : {}),
      ...(apsMove(st, s.settings.lists) ? { move: true as const } : {}),
    };
  return { text: '', abs: false };
}
/**
 * The soldiers of the Έλεγχος υπηρεσιών of a month: those in the strength today, and those who left it but were in it
 * on at least one day of the month (the days away are written «-» or with the code of the reason). The caller sorts.
 * @decision Michael 1/12 (main #428, E2)
 */
export const monthPeople = (s: Pick<AppState, 'people' | 'settings'>, days: ISODate[]): Person[] =>
  s.people.filter((p) => p.active || (!!p.outOn && days.some((d) => !outCell(s, p, d))));
