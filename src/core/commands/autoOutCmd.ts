// The parts of the commands `outs`, `calMark` and `setBackFix` that belong to the «Αυτόματοι εξοδούχοι».
//
// Purpose: `backToAuto` (who goes back to automatic when «Έξοδος» is pressed), `stayMarks` (the new «Μένει» marks of one
//   `outs` command), `calStay` / `calClearStays` (the «Μένει μέσα» of the calendar and its «Σβήσε»), `withSavedOut` (the
//   saved exit a correction of a return needs).
// Does NOT: calculate the exit holders (core/outs/autoOut.ts) or save a status for an automatic exit holder.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: `handleOuts` is already over the function size limit of the architecture ratchet; the automatic part lives here
//   so that it does not grow.
// Covering test: test/auto-out.test.ts.
import { addDays } from '../lib/dates';
import { shortName } from '../model/person';
import type { AppState } from '../model/state';
import type { Status } from '../model/status';
import { autoOutsOn, canAutoOut, isStay, withStay } from '../outs/autoOut';
import { run } from './run';
import type { CommandOf, Ctx, SeatMap } from './types';

type OutsCmd = CommandOf<'outs'>;
/**
 * «Έξοδος» for a person who had «Μένει» and would go out by himself only clears the «Μένει» (no status is written).
 * `hit`: the saved exits/ΔΝ of the day.
 */
export function backToAuto(s: AppState, c: OutsCmd, hit: (x: Status) => boolean): OutsCmd['changes'] {
  return c.changes.filter(
    (x) =>
      x.to === 'OUT' &&
      isStay(s, c.date, x.pid) &&
      !s.statuses.some((y) => y.pid === x.pid && hit(y)) &&
      canAutoOut(s, c.date, x.pid),
  );
}
/**
 * The table `outStay` after the command: whoever is left without an exit and would go out by himself is marked «Μένει»;
 * whoever gets an exit/ΔΝ loses the mark. `statuses`: the statuses after the command; `names`: the marked, for the text.
 */
export function stayMarks(
  s: AppState,
  c: OutsCmd,
  statuses: Status[],
  pm: SeatMap,
): { outStay: AppState['outStay']; names: string[] } {
  let outStay = s.outStay;
  const names: string[] = [];
  const after = { ...s, statuses };
  const mark = c.changes.filter((x) => !x.to && canAutoOut(after, c.date, x.pid)).map((x) => x.pid);
  if (mark.length) {
    outStay = withStay(outStay, c.date, mark, true);
    names.push(...mark.map((pid) => shortName(pm.get(pid)!)));
  }
  const clear = c.changes.filter((x) => x.to && isStay(s, c.date, x.pid)).map((x) => x.pid);
  if (clear.length) outStay = withStay(outStay, c.date, clear, false);
  return { outStay, names };
}
/** The calendar «Μένει μέσα» on `pid` for the days `from`–`to` where he would go out; returns the new state and the counts. */
export function calStay(
  start: AppState,
  c: CommandOf<'calMark'>,
  ctx: Ctx,
): { next: AppState; files: string[]; n: number; blocked: number } {
  let next = start;
  const files: string[] = [];
  let n = 0,
    blocked = 0;
  for (let d = c.from; d <= c.to; d = addDays(d, 1)) {
    if (!canAutoOut(next, d, c.pid)) {
      blocked++;
      continue;
    }
    const r = run(next, { t: 'outs', date: d, changes: [{ pid: c.pid, from: null, to: null }], auto: true }, ctx);
    next = r.state;
    files.push(...r.files);
    n++;
  }
  return { next, files, n, blocked };
}
/** The calendar «Σβήσε»: takes the «Μένει» marks of `pid` out of the days `from`–`to` (the day goes back to automatic). */
export function calClearStays(s: AppState, c: CommandOf<'calMark'>): { next: AppState; n: number } {
  let next = s;
  let n = 0;
  for (let d = c.from; d <= c.to; d = addDays(d, 1))
    if (isStay(next, d, c.pid)) {
      next = { ...next, outStay: withStay(next.outStay, d, [c.pid], false) };
      n++;
    }
  return { next, n };
}
/**
 * A correction of a return needs a saved exit: for an automatic exit holder the exit is saved first (`state` is then
 * the base of the correction). Returns null when he is not an exit holder of that day.
 */
export function withSavedOut(s: AppState, pid: number, day: string, ctx: Ctx): { o: Status; base: AppState } | null {
  if (!autoOutsOn(s, day).outs.has(pid)) return null;
  const o: Status = { id: ctx.newId(), pid, type: 'OUT', from: day, to: day };
  return { o, base: { ...s, statuses: [...s.statuses, o] } };
}
