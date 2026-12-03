// «Μετρά για 1»: a person with 2 duties on one day; the office says whether the day counts as one or as two.
//
// Purpose: `DutyOnce` (state.dutyOnce, kv «dutyOnce»), the person keys `onceKeyOfPid` / `onceKeyOfCadre`, `onceDays`,
//   `isOnce` and `countOf` (how many duties a day counts).
// Does NOT: count duties (dutyIndex.ts, dutyStats.ts, fairness.ts, core/cadre/dutyCount.ts read it) or ask anybody
//   (core/cadre/dutyOnceAsk.ts and renderer/features/duty-once).
// Owner layer: core/duty (no fs, no Electron, no React); no imports but types.
// Why: without an answer (and in all old data) every duty counts. The answer «1» is kept per day as the list of the
//   people whose day counts ONE. Person key: a soldier String(pid), a cadre member 'c:' + cadre.id (the same for a post
//   and for the cadre schedule). An answer on a day with fewer than 2 duties has no effect.
//   @decision Michael 26/11: ask «Μετρά για 1 ή για 2;» when a person gets 2 duties on one day.
// Covering test: test/duty-once-2611.test.ts.
import type { ISODate } from '../lib/dates';

/** Per day, the person keys whose day with 2+ duties counts as ONE duty. */
export type DutyOnce = Record<ISODate, string[]>;
/** The «Μετρά για 1» key of a cadre member: 'c:' + cadre id. */
export const onceKeyOfCadre = (cid: string): string => 'c:' + cid;
/** The «Μετρά για 1» key of a soldier: his number as text. */
export const onceKeyOfPid = (pid: number): string => String(pid);

// Per dutyOnce object: person key → days with the answer «1» (built once, not on every question).
const byWho = new WeakMap<DutyOnce, Map<string, ISODate[]>>();
const NONE: ISODate[] = [];

/** The days on which the duties of `who` count as one (empty when none). */
export function onceDays(once: DutyOnce | undefined, who: string): ISODate[] {
  if (!once) return NONE;
  let m = byWho.get(once);
  if (!m) {
    const built = new Map<string, ISODate[]>();
    for (const d in once)
      for (const w of once[d]) {
        const l = built.get(w);
        if (l) l.push(d);
        else built.set(w, [d]);
      }
    byWho.set(once, built);
    m = built;
  }
  return m.get(who) || NONE;
}

/** The answer of `who` for day `d` is «1». */
export const isOnce = (once: DutyOnce | undefined, d: ISODate, who: string): boolean => !!once?.[d]?.includes(who);

/** How many duties a day with `n` duties counts: one when it has 2 or more and the answer is «1», else all of them. */
export const countOf = (once: DutyOnce | undefined, d: ISODate, who: string, n: number): number =>
  n >= 2 && isOnce(once, d, who) ? 1 : n;
