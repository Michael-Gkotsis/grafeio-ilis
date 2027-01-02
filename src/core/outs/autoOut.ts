// «Αυτόματοι εξοδούχοι» (Michael 4/12, main #569): on a day that has duties, everyone who can go out and has no duty is an
// exit holder, unless he is marked «Μένει» or ΔΝ.
//
// Purpose: `autoOutsOn` (who is an automatic exit holder on a day and why a person is not), `withAutoOuts` (a read-only copy
//   of the state with virtual OUT statuses for the screens and files that only read), `canAutoOut`/`autoOutWhy` (for the
//   commands and the calendar), `withStay` (the «Μένει» marks), `autoOn`/`autoDayState`.
// Does NOT: save anything. No OUT status is written: an OUT status means «no duty» and would confuse the duty rules. Only
//   what the user changes by hand is saved: «Μένει» (state.outStay, kv «outStay»), ΔΝ and an explicit Έξοδος (normal
//   statuses, they always win). Commands and duty rules run on the REAL state, never on the copy of `withAutoOuts`.
// Owner layer: core/outs (no fs, no Electron, no React); imports core/duty, core/people and core/outs.
// Why: calculated, not saved: a leave, ΣΤΕΠ or a duty swap added later changes the exit holders at once, there are no
//   stale rows, no new data and «Όχι» gives back the app exactly as before. Unit mode only, off by default.
// Covering tests: test/auto-out.test.ts, test/auto-out-ui.test.ts, test/auto-out-cal.test.ts.
import { dayGuards } from '../duty/liveGuards';
import { addDays, type ISODate } from '../lib/dates';
import { TYPES, type Status } from '../model/status';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { isUnit } from '../model/mode';
import { outCell } from '../statuses/imer';
import { live, statusLbl } from '../people/kinds';
import { strengthOn } from '../duty/indexes';
import { outBlock } from '../duty/dutyCheck';
import { outRoomsDay } from './dayRooms';
import { outMinOn } from '../duty/presence';
import { postBy, postOf, postSpan } from '../duty/posts';
import { dutyMin, statusesFrom } from '../duty/statuses';
import { seatlessOn } from '../duty/dutyIndex';
import { awayIn } from './outsStay';
import { stillOut } from './returns';

/** True when the setting is on and the app is in unit mode (the setting `autoOut.from` is set). */
export const autoOn = (s: Pick<AppState, 'settings'>): boolean => isUnit(s.settings) && !!s.settings.autoOut?.from;
/** The first day the setting applies to (ISO date), or null when it is off. */
export const autoFromOf = (s: Pick<AppState, 'settings'>): ISODate | null =>
  autoOn(s) ? s.settings.autoOut!.from : null;
/** 'off': setting off or day before `from` · 'empty': no duties yet · 'night': night training · 'on': calculated. */
export type AutoDayState = 'off' | 'empty' | 'night' | 'on';
/** `outs`: the automatic exit holders; `marked`: those with «Μένει» who would go out otherwise. */
export interface AutoDay {
  state: AutoDayState;
  outs: Set<number>;
  marked: Set<number>;
}
/** True when person `pid` is marked «Μένει» on day `d`. */
export const isStay = (s: Pick<AppState, 'outStay'>, d: ISODate, pid: number): boolean =>
  !!s.outStay?.[d]?.includes(pid);

// The day has duties: at least one seat filled or one duty without seat from Excel (Michael, E5).
const filled = (s: AppState, d: ISODate): boolean =>
  Object.values(dayGuards(s, d) || {}).some((v) => v != null) || !!s.dutyLog?.[d]?.length;
/** The state of day `d` for the automatic exit holders. */
export function autoDayState(s: AppState, d: ISODate): AutoDayState {
  const from = autoFromOf(s);
  if (!from || d < from) return 'off';
  if (!filled(s, d)) return 'empty';
  return s.nightTraining?.[d] ? 'night' : 'on';
}
const hhmm = (m: number) =>
  String(Math.floor((m % 1440) / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
/**
 * The soldiers whose duty of the day before ends AFTER the exit start of day `d`, with the minute of `d` it ends at
 * (PR 2.13, P-155 a: on a holiday the guard changes at 13:00 and the exit starts at 09:00). A seat with no known end ends
 * at the start of the next cycle (`settings.dutyStart`). A man with two such seats keeps the first one found.
 * @returns person id → minutes after midnight of `d`
 */
export function dutyEndsAfterOut(s: AppState, d: ISODate): Map<number, number> {
  const r = new Map<number, number>();
  const g = dayGuards(s, addDays(d, -1));
  if (!g) return r;
  const out = 1440 + outMinOn(s, d);
  for (const k in g) {
    const post = postBy(s, k);
    if (!post) continue;
    const end = postSpan(post).end ?? 1440 + dutyMin(s.settings);
    if (end > out && !r.has(g[k])) r.set(g[k], end - 1440);
  }
  return r;
}
// A duty of the day before that ends after the exit start of `d` keeps him in (20:00 → 20:00 with exit 17:00); 14:00 →
// 14:00 does not (the automatic exit holders only; the manual list gives him an exit from the end of the duty, PR 2.13).
function dutyKeeps(s: AppState, d: ISODate): Map<number, string> {
  return new Map([...dutyEndsAfterOut(s, d)].map(([pid, end]) => [pid, 'Υπηρεσία από χθες ως ' + hhmm(end + 1440)]));
}
interface Ctx {
  s: AppState;
  d: ISODate;
  keeps: Map<number, string>;
  rooms: number[] | null;
  out: number;
}
const ctxOf = (s: AppState, d: ISODate): Ctx => ({
  s,
  d,
  keeps: dutyKeeps(s, d),
  rooms: outRoomsDay(s, d),
  out: outMinOn(s, d),
});
// The saved exit/ΔΝ of the person or an exit he is still on from an older day (null = none).
function savedOut(c: Ctx, p: Person, ss: Status[]): string | null {
  const o = ss.find((x) => TYPES[x.type].cat === 'out');
  if (o) return 'Έχει ' + statusLbl(o, c.s.settings.lists) + ' (αποθηκευμένη)';
  return stillOut(c.s, p.id, c.d) ? 'Είναι ακόμα έξω από παλαιότερη έξοδο' : null;
}
/**
 * Why `p` is NOT an automatic exit holder on day `c.d` (null = he is). The steps follow the plan (3.1, 3–10); the soldier is
 * from the calendar list (no cadre). `ignoreStay`: without «Μένει»; `ignoreSaved`: without a saved exit/ΔΝ (the commands).
 */
function why(c: Ctx, p: Person, ignoreStay = false, ignoreSaved = false): string | null {
  const { s, d } = c;
  if (p.cid) return 'Στέλεχος';
  if (outCell(s, p, d)) return 'Εκτός δύναμης';
  const post = postOf(s, d, p.id);
  if (post) return 'Υπηρεσία: ' + post.label;
  if (seatlessOn(s, d, p.id)) return 'Υπηρεσία (από Excel)';
  const k = c.keeps.get(p.id);
  if (k) return k;
  const ss = statusesFrom(live(s), p.id, d, c.out);
  const away = awayIn(ss, s.settings.lists);
  // before outBlock: a person who is away is called «Σε άδεια», not «Μένει μέσα»
  if (away) return 'Σε άδεια · ' + statusLbl(away, s.settings.lists);
  const b = outBlock(s, d, p.id);
  if (b) return 'Μένει μέσα · ' + b;
  const saved = ignoreSaved ? null : savedOut(c, p, ss);
  if (saved) return saved;
  if (c.rooms && !(p.room != null && c.rooms.includes(p.room)))
    return 'Σαββατοκύριακο: βγαίνουν οι θάλαμοι ' + c.rooms.join(', ');
  if (!ignoreStay && isStay(s, d, p.id)) return 'Μένει: το όρισες στους Εξοδούχους';
  return null;
}

// The result per statuses array and day. It is kept while everything it reads stays the same (a change of any of them
// counts again).
type Sig = [unknown, unknown, unknown, unknown, unknown, unknown, unknown, unknown, unknown];
const sigOf = (s: AppState): Sig => [
  s.people,
  s.guards,
  s.dutyLog,
  s.rules,
  s.settings,
  s.outStay,
  s.nightTraining,
  s.dayPlan,
  s.backFix,
];
interface Entry {
  sig: Sig;
  days: Map<ISODate, AutoDay>;
  views: Map<ISODate, Status[]>;
  ctx: Map<ISODate, Ctx>;
  whys: Map<string, string>;
}
const cache = new WeakMap<Status[], Entry>();
function entryOf(s: AppState): Entry {
  const sig = sigOf(s);
  let e = cache.get(s.statuses);
  if (!e || e.sig.some((x, i) => x !== sig[i])) {
    e = { sig, days: new Map(), views: new Map(), ctx: new Map(), whys: new Map() };
    cache.set(s.statuses, e);
  }
  return e;
}
// The surroundings of a day (duties of yesterday, rooms, exit time) once per day, not per person (the calendar: 31 days ×
// 150 cells).
function ctxFor(s: AppState, d: ISODate): Ctx {
  const e = entryOf(s);
  let c = e.ctx.get(d);
  if (!c) {
    c = ctxOf(s, d);
    e.ctx.set(d, c);
  }
  return c;
}
const NO_DAY: AutoDay = { state: 'off', outs: new Set(), marked: new Set() };
/** The automatic exit holders of day `d` (and those with «Μένει» who would go out), calculated once per state and day. */
export function autoOutsOn(s: AppState, d: ISODate): AutoDay {
  const state = autoDayState(s, d);
  if (state === 'off') return NO_DAY;
  const e = entryOf(s);
  const old = e.days.get(d);
  if (old) return old;
  const r: AutoDay = { state, outs: new Set(), marked: new Set() };
  if (state === 'on') {
    const c = ctxFor(s, d);
    for (const p of strengthOn(s, d)) {
      if (why(c, p) == null) r.outs.add(p.id);
      else if (isStay(s, d, p.id) && why(c, p, true) == null) r.marked.add(p.id);
    }
  }
  e.days.set(d, r);
  return r;
}
/** For the commands: would `pid` go out by himself on `d` (without «Μένει» and without a saved exit/ΔΝ)? */
export function canAutoOut(s: AppState, d: ISODate, pid: number): boolean {
  if (autoDayState(s, d) !== 'on') return false;
  const p = s.people.find((x) => x.id === pid);
  return !!p && why(ctxFor(s, d), p, true, true) == null;
}
/** For the calendar and the boxes: the reason `pid` does NOT go out by himself ('' when he does or the day is not calculated). */
export function autoOutWhy(s: AppState, d: ISODate, pid: number): string {
  const day = autoOutsOn(s, d);
  if (day.state !== 'on' || day.outs.has(pid)) return '';
  const e = entryOf(s);
  const key = d + '|' + pid;
  const old = e.whys.get(key);
  if (old != null) return old;
  const p = s.people.find((x) => x.id === pid);
  const r = (p && why(ctxFor(s, d), p)) || '';
  e.whys.set(key, r);
  return r;
}
// The same array of statuses for the same state and day, so the indexes of `statusesOn` stay in use.
const derived = new WeakMap<AppState, { base: AppState; d: ISODate }>();
/**
 * The state with the virtual exits of days `d-1` and `d` (`Status.auto`, read only). Without automatic exit holders: the
 * state itself, as before. Never give the copy to a command or a duty rule.
 */
export function withAutoOuts(s: AppState, d: ISODate): AppState {
  const dv = derived.get(s);
  if (dv) {
    if (dv.d === d) return s;
    s = dv.base;
  }
  // a joined state: each office has its own setting (core/outs/homeStates.ts)
  if (s.joined || !autoOn(s)) return s;
  const e = entryOf(s);
  let sts = e.views.get(d);
  if (!sts) {
    const add: Status[] = [];
    for (const day of [addDays(d, -1), d])
      for (const pid of autoOutsOn(s, day).outs)
        add.push({ id: 'auto:' + pid + ':' + day, pid, type: 'OUT', from: day, to: day, auto: true });
    sts = add.length ? [...s.statuses, ...add] : s.statuses;
    e.views.set(d, sts);
  }
  if (sts === s.statuses) return s;
  const r = { ...s, statuses: sts };
  derived.set(r, { base: s, d });
  return r;
}
/** «Μένει» for `pids` on day `d` (`on`) or back to automatic (off): a new table, empty days go away. */
export function withStay(
  outStay: AppState['outStay'],
  d: ISODate,
  pids: number[],
  on: boolean,
): NonNullable<AppState['outStay']> {
  const m = { ...(outStay || {}) };
  const cur = m[d] || [];
  const next = on ? [...new Set([...cur, ...pids])].sort((a, b) => a - b) : cur.filter((x) => !pids.includes(x));
  if (next.length) m[d] = next;
  else delete m[d];
  return m;
}
