// Handler: «Υπηρεσίες του μήνα με το χέρι», the totals of a month written by hand.
//
// Purpose: `handleSetDutyHand` (the command `setDutyHand`).
// Does NOT: count anything (core/duty/dutyHand.ts turns the written totals into extras) or show the grid (renderer).
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: ported from main #420 (@decision Michael 27/11). `n` is the TOTAL of the month per fairness key; the rows sent
//   replace the old rows of these people in that month; `on` = today (or the last day of a past month), so the duties
//   the app has up to that day are not added again. Never in an Excel or Word (no files).
// Covering test: test/duty-hand.test.ts.
import { addDays, MONTHS, type ISODate } from '../../lib/dates';
import type { AppState, DutyHandRow } from '../../model/state';
import { cadreOf, personMap } from '../../duty/indexes';
import type { CommandOf, Ctx, Result } from '../types';

// A count: a whole number 0–99.
const num = (v: unknown) => Math.max(0, Math.min(99, Math.floor(Number(v) || 0)));

// The last day of month `ym`.
function lastDay(ym: string): ISODate {
  let last: ISODate = ym + '-28';
  while (addDays(last, 1).slice(0, 7) === ym) last = addDays(last, 1);
  return last;
}

/** Handler of the command `setDutyHand`. */
export function handleSetDutyHand(s: AppState, c: CommandOf<'setDutyHand'>, ctx: Ctx): Result {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(c.ym)) throw new Error('Ο μήνας δεν είναι σωστός');
  const last = lastDay(c.ym);
  // biome-ignore lint/complexity/useMathMinMax: ISO date strings, not numbers
  const on = ctx.today < last ? ctx.today : last;
  const pm = personMap(s.people);
  const month = { ...(s.dutyHand?.[c.ym] || {}) };
  let n = 0;
  for (const [id, r] of Object.entries(c.rows || {})) {
    const pid = Number(id);
    if (!Number.isInteger(pid) || (!pm.has(pid) && !month[pid] && !cadreOf(s, pid))) continue;
    const clean: DutyHandRow['n'] = {};
    for (const [k, v] of Object.entries(r?.n || {})) {
      const x = num(v);
      if (x && k.length <= 40) clean[k] = x;
    }
    const hol = num(r?.hol);
    const old = month[pid];
    if (!Object.keys(clean).length && !hol) {
      if (old) {
        delete month[pid];
        n++;
      }
      continue;
    }
    if (old && JSON.stringify(old.n) === JSON.stringify(clean) && (old.hol || 0) === hol) continue;
    month[pid] = { on, n: clean, ...(hol ? { hol } : {}) };
    n++;
  }
  const what = 'Υπηρεσίες με το χέρι, ' + MONTHS[+c.ym.slice(5) - 1] + ' ' + c.ym.slice(0, 4);
  if (!n) return { state: s, text: what + ': έμειναν όπως ήταν', files: [] };
  const dutyHand = { ...(s.dutyHand || {}) };
  if (Object.keys(month).length) dutyHand[c.ym] = month;
  else delete dutyHand[c.ym];
  return { state: { ...s, dutyHand }, text: what + ': άλλαξαν σε ' + n + (n === 1 ? ' άτομο' : ' άτομα'), files: [] };
}
