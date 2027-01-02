// «Υπηρεσίες του μήνα με το χέρι»: what the user wrote for a month, minus what the app already has with a date.
//
// Purpose: `appMonth` (the duties of the app with a date in a month, per person and fairness key), `handExtras` (the
//   extra of every written month: written − app up to the day it was saved) and `handMonth` (the extra of one person
//   in one month, for the month limit).
// Does NOT: add the extras to the totals (core/duty/dutyStats.ts `withHand`, core/duty/fairness.ts `fairOf`), keep them
//   (command `setDutyHand`) or show the grid (renderer/pages/guard/ui/DutyHandDialog.tsx). Never in an Excel or Word.
// Owner layer: core/duty (pure: no fs, no Electron, no React).
// Why: @decision Michael 27/11 (main #420): the user writes the TOTAL of the month per duty. The extra is what is left
//   over the duties the app has with a date in the month up to the day of saving (`on`): extra = max(0, written − app).
//   What the app writes after `on` is added on top; what is put later on a day ≤ `on` makes the extra smaller (no
//   duty counts twice). The key is the fairness key (`fairKey`).
// Covering test: test/duty-hand.test.ts.
import { svcIds } from '../model/splitLy';
import { dayGuards } from './liveGuards';
import type { ISODate } from '../lib/dates';
import type { DutyKind, Post } from '../model/duty';
import type { Guards } from '../model/dutyRules';
import type { DutyLog } from '../model/records';
import type { Settings } from '../model/settings';
import type { AppState, DutyHandRow } from '../model/state';
import { dutyType } from './capability';
import { isHol } from './holidays';
import { allPosts, postBy } from './posts';

/**
 * The extra of one person in one month. `byKey`: per fairness key; `byKind`: the same as the `byKind` of a DutyStat
 * counts it (the kind, and for an own duty its key too); `on`: the day it was saved.
 */
export interface HandX {
  byKey: Record<string, number>;
  byKind: Record<string, number>;
  total: number;
  hol: number;
  on: ISODate;
}
/** The duties of the app in a month: per fairness key, and how many on weekends/holidays. */
export interface AppMonth {
  by: Record<string, number>;
  hol: number;
}

const NO_HAND: Record<string, Record<number, DutyHandRow>> = {};
// own empty log, not dutyIndex's NO_LOG: dutyIndex imports this file
const NO_LOG: DutyLog = {};

// The fairness key of a post: the same as fairness.ts `fairKey` (repeated here: fairness.ts imports dutyStats.ts,
// which imports this file).
const keyOf = (s: AppState, x: Pick<Post, 'k' | 'kind'>): string => {
  const t = dutyType(s, x.k, x.kind);
  return t.startsWith('b:') ? t : x.kind;
};

/**
 * The duties the app has with a date in month `ym` ('YYYY-MM') up to day `on` (no `on`: the whole month), per person
 * and fairness key.
 */
export function appMonth(s: AppState, ym: string, on?: ISODate): Map<number, AppMonth> {
  const m = new Map<number, AppMonth>();
  const log = s.dutyLog || NO_LOG;
  const one = (pid: number, key: string, h: boolean) => {
    let x = m.get(pid);
    if (!x) {
      x = { by: {}, hol: 0 };
      m.set(pid, x);
    }
    x.by[key] = (x.by[key] || 0) + 1;
    if (h) x.hol++;
  };
  for (let n = 1; n <= 31; n++) {
    const d = ym + '-' + (n < 10 ? '0' : '') + n;
    if (on && d > on) break;
    const g = dayGuards(s, d);
    const l = log[d];
    if (!g && !l) continue;
    const h = isHol(s.settings, d);
    if (g)
      for (const k in g) {
        const post = postBy(s, k);
        if (post) one(g[k], keyOf(s, post), h);
      }
    if (l) for (const e of l) one(e.pid, e.t || e.kind, h);
  }
  return m;
}

// The kind that counts with a key: the same, or the kind of the own duty (null when the duty is gone).
const handKind = (s: AppState, key: string): DutyKind | null => {
  if (!key.startsWith('b:')) return key as DutyKind;
  const id = key.slice(2);
  const ids = svcIds(id);
  return allPosts(s.settings).find((p) => ids.includes(p.block!))?.kind ?? null;
};

// The extra of one written row over what the app has.
function extraOf(s: AppState, r: DutyHandRow, app: AppMonth | undefined): HandX {
  const x: HandX = { on: r.on, byKey: {}, byKind: {}, total: 0, hol: Math.max(0, (r.hol || 0) - (app?.hol || 0)) };
  for (const k in r.n) {
    const e = Math.max(0, (r.n[k] || 0) - (app?.by[k] || 0));
    if (!e) continue;
    x.byKey[k] = e;
    x.total += e;
    const kind = handKind(s, k);
    if (kind) x.byKind[kind] = (x.byKind[kind] || 0) + e;
    if (k.startsWith('b:')) x.byKind[k] = (x.byKind[k] || 0) + e;
  }
  return x;
}

const handCache = new WeakMap<
  object,
  { guards: Guards; log: DutyLog; settings: Settings; out: Map<string, Map<number, HandX>> }
>();

/** The extras of every written month: ym → pid → extra (only people with an extra). Cached per state parts. */
export function handExtras(s: AppState): Map<string, Map<number, HandX>> {
  const hand = s.dutyHand || NO_HAND;
  const log = s.dutyLog || NO_LOG;
  const c = handCache.get(hand);
  if (c && c.guards === s.guards && c.log === log && c.settings === s.settings) return c.out;
  const out = new Map<string, Map<number, HandX>>();
  // what the app has with a date in the month up to `on` (once per month and `on`)
  const apps = new Map<string, Map<number, AppMonth>>();
  const appOf = (ym: string, on: ISODate) => {
    const key = ym + '|' + on;
    let m = apps.get(key);
    if (!m) {
      m = appMonth(s, ym, on);
      apps.set(key, m);
    }
    return m;
  };
  for (const ym in hand) {
    const rows = hand[ym];
    let mm: Map<number, HandX> | null = null;
    for (const id in rows) {
      const pid = Number(id);
      const x = extraOf(s, rows[id], appOf(ym, rows[id].on).get(pid));
      if (!x.total && !x.hol) continue;
      if (!mm) {
        mm = new Map();
        out.set(ym, mm);
      }
      mm.set(pid, x);
    }
  }
  handCache.set(hand, { guards: s.guards, log, settings: s.settings, out });
  return out;
}

/** The extra of one person in month `ym` (for the month limit); 0 without a written month. */
export const handMonth = (s: AppState, ym: string, pid: number): number =>
  s.dutyHand?.[ym] ? handExtras(s).get(ym)?.get(pid)?.total || 0 : 0;
