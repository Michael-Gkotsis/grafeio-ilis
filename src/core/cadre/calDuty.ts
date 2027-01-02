// «Υπηρεσία…» from the «Ημερολόγιο μήνα» (main #438, Michael 1/12): the seats of a day with the checks for one soldier,
// the plan of many days in the same seat, and the ⚠ warnings of the month.
//
// Purpose: `inStrength`, `withSeat`, `seatHours`, `seatGroups`, `seatEffect`, `daysPlan`, `daysDefault`, `calWarns`, `warnKey`.
// Does NOT: write (the commands `assign` and `assignDays`) or draw (renderer/pages/people). The grid itself is monthCal.ts.
// Owner layer: core/cadre (it reads the cadre seats too, so not in core/duty; pure: no fs, no Electron, no React).
// Why: the checks are the ones of the Θέσεις: `guardUnavailable` = needs a reason (⚠); `lastResort`, `strictOnly`,
//   `statusWarn`, `secondDuty` = a plain note. The warnings are the checks of a filled seat in the Θέσεις (dutyBlock, capBlock,
//   ruleBlock, lastResort, strictOnly, statusWarn, secondDuty); they show on the screen only, never in an Excel or Word.
// Covering test: test/monthcal-assign.test.ts.
import { dayGuards } from '../duty/liveGuards';
import { needWarn, withNeed } from '../duty/needRule';
import type { ISODate } from '../lib/dates';
import { KIND_LBL, type BlockDef, type Post } from '../model/duty';
import type { Person } from '../model/person';
import { blockOn, blocksOf } from '../model/settingsAccess';
import type { AppState } from '../model/state';
import { guardUnavailable, ruleBlock } from '../duty/dutyCheck';
import { dutyIndexOf } from '../duty/dutyIndex';
import { dutyLimitInfo } from '../duty/dutyLimit';
import { dutyStats, monthStats } from '../duty/dutyStats';
import { fairKey } from '../duty/fairness';
import { dutyBlock, lastResort, statusWarn } from '../duty/leaveHours';
import { postBy, postsOn } from '../duty/posts';
import { stayPos } from '../duty/stay';
import { strictOnly } from '../duty/unarmed';
import { seatWishWarns } from '../duty/wishes';
import { secondDuty } from '../duty/twoPerDay';
import { capBlock } from '../duty/whoDoes';
import { noWeaponWarn } from '../duty/weaponWarn';
import { live } from '../people/kinds';
import { outCell } from '../statuses/imer';

/** In the strength on `d` ('YYYY-MM-DD'): not out of the strength that day. */
export const inStrength = (s: AppState, p: Person | undefined, d: ISODate): boolean =>
  !!p && !outCell(s, p, d);

/** The state with `pid` in seat `k` on `date` (null = the seat empty). */
export const withSeat = (s: AppState, date: ISODate, k: string, pid: number | null): AppState => {
  const g = { ...(s.guards[date] || {}) };
  if (pid) g[k] = pid;
  else delete g[k];
  return { ...s, guards: { ...s.guards, [date]: g } };
};

/** The hours of a seat as «08-10 · 20-22», else its hours text. */
export const seatHours = (x: Pick<Post, 'slots' | 'hours'>): string =>
  x.slots?.length ? x.slots.map((t) => t.replace(/:00/g, '')).join(' · ') : x.hours;

/** The check of a seat for the soldier: 'here' = he is in it already. */
export type SeatState = 'ok' | 'warn' | 'here';
/** A seat of the day with its check. `stayLeft` = days to the end of the «Ίδια άτομα» period (0 = none). */
export interface SeatChoice {
  post: Post;
  holder: number | null;
  state: SeatState;
  why: string;
  note: string;
  stayLeft: number;
}
/** The seats of one service. */
export interface SeatGroup {
  block: BlockDef;
  seats: SeatChoice[];
}

// One seat checked for `pid`: the holder as the day is now (`g`), the checks on `base` (without the seat he leaves).
function seatChoice(base: AppState, g: Record<string, number>, date: ISODate, pid: number, x: Post): SeatChoice {
  const holder = g[x.k] ?? null;
  const ps = x.stay ? stayPos(x.stay, date) : null;
  const stayLeft = ps && ps.n < ps.days ? ps.days - ps.n : 0;
  if (holder === pid) return { post: x, holder, state: 'here', why: 'Είναι ήδη εδώ', note: '', stayLeft };
  const why = guardUnavailable(base, date, pid, x.k, dutyIndexOf(base)) || '';
  const lists = base.settings.lists;
  const note = why
    ? ''
    : withNeed(
        needWarn(base, date, pid, x),
        lastResort(base.statuses, date, pid, x, lists) ||
          strictOnly(base, date, pid, x) ||
          statusWarn(base, date, pid) ||
          secondDuty(base, date, pid, x.k) ||
          seatWishWarns(base, date, pid, x, g).join(' · '),
      ) || '';
  return { post: x, holder, state: why ? 'warn' : 'ok', why, note, stayLeft };
}

/**
 * What the Θέσεις show on `date` (shown services inside their dates), each seat checked for `pid`. `moveK` = the seat he
 * leaves (a move), so the checks are made without it, as the command `assign` does.
 * @see test/monthcal-assign.test.ts
 */
export function seatGroups(s: AppState, date: ISODate, pid: number, moveK?: string): SeatGroup[] {
  const base = moveK ? withSeat(s, date, moveK, null) : s;
  const g = s.guards[date] || {};
  const posts = postsOn(s.settings, date);
  return (blocksOf(s.settings) || s.settings.blocks).flatMap((b) => {
    if (b.hidden || !blockOn(b, date)) return [];
    const seats = posts.filter((x) => x.block === b.id).map((x) => seatChoice(base, g, date, pid, x));
    return seats.length ? [{ block: b, seats }] : [];
  });
}

/** «Μήνας: Θαλ. 2 → 3 · Σύν. 6 → 7»: the duties of the month of that kind and in all, before and after. */
export interface SeatEffect {
  kind: string;
  kb: number;
  ka: number;
  tb: number;
  ta: number;
}
/**
 * The duties of the month of `pid` before and after he takes seat `k` on `date` (`moveK` = the seat he leaves).
 * @see test/monthcal-assign.test.ts
 */
export function seatEffect(s: AppState, pid: number, date: ISODate, k: string, moveK?: string): SeatEffect | null {
  const post = postBy(s, k);
  if (!post) return null;
  const ym = date.slice(0, 7);
  const key = fairKey(s, post);
  const b = monthStats(dutyStats(s), ym).get(pid);
  const next = withSeat(moveK ? withSeat(s, date, moveK, null) : s, date, k, pid);
  const a = monthStats(dutyStats(next), ym).get(pid);
  const kind = key.startsWith('b:') ? post.label : KIND_LBL[post.kind];
  return { kind, kb: b?.byKind[key] || 0, ka: a?.byKind[key] || 0, tb: b?.total || 0, ta: a?.total || 0 };
}

/** The check of one day: 'no' = it cannot be picked. */
export type DayState = 'ok' | 'warn' | 'no';
/** One day of the many-days plan. */
export interface DayRow {
  date: ISODate;
  holder: number | null;
  state: DayState;
  why: string;
  note: string;
}
/**
 * Many days, the same seat `k`: checked day by day, each day on the state after the days before it that are ticked (`on`).
 * @see test/monthcal-assign.test.ts
 */
export function daysPlan(s: AppState, pid: number, k: string, dates: ISODate[], on: ReadonlySet<ISODate>): DayRow[] {
  const p = s.people.find((x) => x.id === pid);
  let w = s;
  return dates.map((date): DayRow => {
    const post = postsOn(w.settings, date).find((x) => x.k === k);
    const holder = w.guards[date]?.[k] ?? null;
    const row = (state: DayState, why: string, note = ''): DayRow => ({ date, holder, state, why, note });
    if (!post) return row('no', 'Η θέση δεν υπάρχει αυτή τη μέρα');
    if (!inStrength(w, p, date)) return row('no', 'Εκτός δύναμης');
    if (holder === pid) return row('no', 'Είναι ήδη εδώ');
    const why = guardUnavailable(w, date, pid, k);
    const note =
      withNeed(
        needWarn(w, date, pid, post),
        lastResort(w.statuses, date, pid, post, w.settings.lists) ||
          strictOnly(w, date, pid, post) ||
          statusWarn(w, date, pid) ||
          secondDuty(w, date, pid, k) ||
          seatWishWarns(w, date, pid, post).join(' · '),
      ) || '';
    const out = why ? row('warn', why) : row('ok', '', note);
    if (on.has(date)) w = withSeat(w, date, k, pid);
    return out;
  });
}

/**
 * The days ticked at first: the ones he can do (and the ones that need a reason, with `warnToo`), not the filled ones;
 * each day is judged on the ticked days before it.
 * @see test/monthcal-assign.test.ts
 */
export function daysDefault(s: AppState, pid: number, k: string, dates: ISODate[], warnToo: boolean): Set<ISODate> {
  const on = new Set<ISODate>();
  for (const i of dates.keys()) {
    const r = daysPlan(s, pid, k, dates.slice(0, i + 1), on)[i];
    if (r.state === 'no' || r.holder || (r.state === 'warn' && !warnToo)) continue;
    on.add(r.date);
  }
  return on;
}

/** The ⚠ of the month: cell key `warnKey(pid, date)` → the reasons; `over`: pid → «Πάνω από το όριο…» for the «Υπ.» column. */
export interface CalWarns {
  cells: Map<string, string>;
  over: Map<number, string>;
}
/** The key of a cell in `CalWarns.cells`. */
export const warnKey = (pid: number, d: ISODate): string => pid + '|' + d;

/**
 * The warnings of the month: a duty that breaks a rule NOW, with the checks of a filled seat in the Θέσεις. Only cells
 * with a duty (a seat) of `people`. Screen only.
 * @see test/monthcal-assign.test.ts
 */
export function calWarns(s: AppState, days: ISODate[], people: Person[]): CalWarns {
  const cells = new Map<string, string>();
  const over = new Map<number, string>();
  const ls = live(s);
  const idx = dutyIndexOf(s);
  const lists = s.settings.lists;
  const ids = new Set(people.map((p) => p.id));
  for (const d of days) {
    const g = dayGuards(s, d) || {};
    for (const k of Object.keys(g)) {
      const pid = g[k];
      const post = ids.has(pid) ? postBy(s, k) : undefined;
      if (!post) continue;
      const w = withNeed(
        needWarn(s, d, pid, post),
        dutyBlock(ls, d, pid, post, lists) ||
          capBlock(s, d, pid, post) ||
          ruleBlock(s, d, pid, idx, k) ||
          lastResort(s.statuses, d, pid, post, lists) ||
          strictOnly(s, d, pid, post) ||
          statusWarn(s, d, pid) ||
          secondDuty(s, d, pid, k) ||
          noWeaponWarn(s, pid, post),
      );
      if (!w) continue;
      const key = warnKey(pid, d);
      const o = cells.get(key);
      cells.set(key, o ? o + ' · ' + w : w);
    }
  }
  for (const p of days.length ? people : []) {
    const li = dutyLimitInfo(s, days[0], p, true);
    if (li?.over) over.set(p.id, 'Πάνω από το όριο υπηρεσιών: ' + li.txt + (li.per === 'month' ? ' τον μήνα' : ''));
  }
  return { cells, over };
}
