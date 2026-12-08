// «Ίδια άτομα για X μέρες»: on which days of a period a person is free for a seat (Michael 3/12, main #526).
//
// Purpose: `stayFree` (the free days of `pid` from a day to the end of its period, with the reasons and «ως πότε»).
// Does NOT: judge rest or weekends (the rule of each day does that), pick people (rotation.ts `candidates`,
//   stayPick.ts) or fill (autofill.ts, command `stayNext`).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: the 1st day of a period puts first whoever is free on all its days; the fill, the picker and «Επόμενη ομάδα»
//   share this one test. Above dutyCheck.ts in the layer, so stay.ts stays low.
// Covering test: test/stay-change.test.ts.
import { addDays, dm, dow, type ISODate } from '../lib/dates';
import type { Post } from '../model/duty';
import type { AppState } from '../model/state';
import { live } from '../people/kinds';
import { leavingBlock } from '../people/leaving';
import { alreadyOn } from './dutyCheck';
import { dutyIndexOf } from './dutyIndex';
import { isHol } from './holidays';
import { dutyBlock } from './leaveHours';
import { stayPos } from './stay';
import { statusesOn } from './statuses';
import { capBlock } from './whoDoes';

/**
 * The days of a period from `start` to its end, whether `pid` is free on each, and why not.
 * `n` = free days; `until` = until when he stays (e.g. «Κυρ 06/12 06:00»), null when he is free on all of them or not
 * even on the first.
 * `hol` (fairness audit 4/12, problem 4): a holiday of the period (from its 2nd day) falls near a holiday `pid` already
 * has, by the rule «Όχι ΣΚ ή αργία δύο συνεχόμενες εβδομάδες», e.g. «έκανε αργία Παρ 01/01 · Τετ 06/01 είναι αργία»;
 * null = no. The rule of the day already judges the 1st day.
 */
export interface StayFree {
  days: ISODate[];
  free: boolean[];
  why: (string | null)[];
  n: number;
  until: string | null;
  hol: string | null;
}

// one map per caller's memo object (a fill or a picker), so a list sort does not count the same person twice
const stayFreeMemo = new WeakMap<object, Map<string, StayFree>>();

/**
 * On which days of the «Ίδια άτομα» period (from `start` to its end) `pid` is free for `post`: no status or leave (with
 * the change hour), exception, day without duty, capability, departure from the strength, or another duty he already
 * has.
 * @param memo any object that lives as long as one fill or one picker (cache key)
 * @see test/stay-change.test.ts
 */
export function stayFree(s: AppState, post: Post, start: ISODate, pid: number, memo?: object): StayFree {
  const key = post.k + ':' + start + ':' + pid;
  let mm = memo ? stayFreeMemo.get(memo) : undefined;
  const hit = mm?.get(key);
  if (hit) return hit;
  const ps = stayPos(post.stay, start);
  const days: ISODate[] = [];
  const why: (string | null)[] = [];
  if (ps)
    for (let d = start; d <= ps.end; d = addDays(d, 1)) {
      days.push(d);
      why.push(
        dutyBlock(live(s), d, pid, post, s.settings.lists) ||
          capBlock(s, d, pid, post) ||
          leavingBlock(s, d, pid) ||
          alreadyOn(s, d, pid, post.k),
      );
    }
  const free = why.map((w) => !w);
  const i = free.indexOf(false);
  let until: string | null = null;
  if (i > 0) {
    const st = statusesOn(live(s), pid, days[i]).find((x) => x.from === days[i] && x.fromTime);
    until = st ? dow(days[i]) + ' ' + dm(days[i]) + ' ' + st.fromTime : dow(days[i - 1]) + ' ' + dm(days[i - 1]);
  }
  const r: StayFree = { days, free, why, n: free.filter(Boolean).length, until, hol: holNear(s, ps, days, free, pid) };
  if (memo) {
    if (!mm) {
      mm = new Map();
      stayFreeMemo.set(memo, mm);
    }
    mm.set(key, r);
  }
  return r;
}

// the first holiday of the period (from its 2nd day) that falls near a holiday `pid` already has, outside the period
// (same distance as the rule: 2..9 days, 1..9 with rest «Καμία»); null = none or the rule is off
function holNear(
  s: AppState,
  ps: ReturnType<typeof stayPos>,
  days: ISODate[],
  free: boolean[],
  pid: number,
): string | null {
  const ds = ps && s.rules.noConsecHol ? dutyIndexOf(s).get(pid) : undefined;
  if (!ps || !ds) return null;
  for (let j = 1; j < days.length; j++) {
    const d = days[j];
    if (!free[j] || !isHol(s.settings, d)) continue;
    for (let i = s.rules.restDays > 0 ? 2 : 1; i <= 9; i++)
      for (const e of [addDays(d, -i), addDays(d, i)]) {
        if (e >= ps.start && e <= ps.end) continue;
        if (ds.has(e) && isHol(s.settings, e))
          return (
            (e < d ? 'έκανε' : 'έχει') +
            ' αργία ' +
            dow(e) +
            ' ' +
            dm(e) +
            ' · ' +
            dow(d) +
            ' ' +
            dm(d) +
            ' είναι αργία'
          );
      }
  }
  return null;
}
