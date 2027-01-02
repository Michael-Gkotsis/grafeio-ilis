// How much of a month a cadre member could do duties, and the carry that follows from it.
//
// Purpose: `availShare` (part of the month in 0..1) and `carryOf` (carry to the next month from the limit and the duties
//   done). A POSITIVE carry (he did fewer than the limit) is cut to the part of the month he could serve: nobody «owes»
//   duties for days with a leave or status, «does not want duty», a weekday he refused, or no service his restrictions allow.
// Does NOT: count the duties (dutyCount.ts) or choose people (dutyFill.ts). A NEGATIVE carry (he did more) stays as it is.
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// Why: main #345 (Michael, 17/11): without this the carry piled up for months a member could not serve.
// Covering test: test/cadre-duty-fill.test.ts.
import { cadreOn } from '../people/strengthDay';
import { weekday } from '../lib/dates';
import type { Cadre } from '../model/cadreRecord';
import type { AppState } from '../model/state';
import { needMiss } from '../duty/needRule';
import { cadreStatusOn } from './cadre';
import { dutyCfgOf, inGroup, isOff, live, personOf, runsOn } from './dutyCfg';
import { measureBlocks } from './measures';
import { siBlock, stDoes } from './cadreWhoRules';
import { monthIndex, type MonthIndex } from './plan';

interface AvailEntry {
  nd: unknown;
  of: unknown;
  cl: unknown;
  st: unknown;
  ow: unknown;
  idx: Map<string, MonthIndex>;
  m: Map<string, number>;
}
const NO_ABS: object = [];
const availCache = new WeakMap<object, AvailEntry>();

/** The cache of one absence list; a new one when the other inputs change. */
function entryOf(s: AppState): AvailEntry {
  const key = s.cadreAbs || NO_ABS;
  let e = availCache.get(key);
  if (
    !e ||
    e.nd !== s.cadreNoDuty ||
    e.of !== s.cadreDutyOf ||
    e.cl !== s.cadreList ||
    e.st !== s.settings ||
    e.ow !== s.ownFields
  ) {
    e = {
      nd: s.cadreNoDuty,
      of: s.cadreDutyOf,
      cl: s.cadreList,
      st: s.settings,
      ow: s.ownFields,
      idx: new Map(),
      m: new Map(),
    };
    availCache.set(key, e);
  }
  return e;
}

/**
 * The part of month `ym` (0..1) in which `c` could do a duty: days without a status (except «Υπηρεσία»), without «does
 * not want duty», not a weekday he refused, and with some service of his group that no restriction (none / only / no 24h)
 * excludes. 0 when he has no group.
 */
export function availShare(s: AppState, c: Cadre, ym: string): number {
  const e = entryOf(s);
  const k = c.id + '|' + ym;
  const hit = e.m.get(k);
  if (hit !== undefined) return hit;
  let index = e.idx.get(ym);
  if (!index) {
    index = monthIndex(s, ym);
    e.idx.set(ym, index);
  }
  const cfg = dutyCfgOf(s.settings);
  const p = personOf(s, c.id);
  const gs = cfg.groups.filter((x) => inGroup(p, x.id));
  const cells = index.cells.get(c.id);
  const nd = index.noDuty.get(c.id);
  const off = isOff(s, c);
  const days = index.days;
  const free = (i: number): boolean => {
    const d = days[i].d;
    if (!cadreOn(c, d) || nd?.[i] || p.noDow?.includes(weekday(d)) || (p.none && live(p.none, d))) return false;
    const sa = cells?.[i] ? cadreStatusOn(s, c.id, d) : undefined;
    // PA.6a: a status counts per service, because «Σ.Ι. και καταστάσεις» can say «Ναι» for some of them
    const stopped = !!sa && sa.col !== 'yp';
    return gs.some((g) =>
      g.services.some(
        (v) =>
          runsOn(v, d) &&
          !(stopped && sa && !stDoes(s, sa.abs.kind, sa.col, v.id)) &&
          !siBlock(s, c, v) &&
          !(v.offOnly && !off) &&
          !(p.only && live(p.only, d) && !p.only.services.includes(v.id)) &&
          !(p.no24 && live(p.no24, d) && v.h24) &&
          !p.skip?.includes(v.id) &&
          !(v.need && !v.need.loose && needMiss(s, v.need, 'c:' + c.id, d) !== null) &&
          !measureBlocks(s, c.id, v, d).length,
      ),
    );
  };
  const n = days.reduce((a, _, i) => a + (free(i) ? 1 : 0), 0);
  const r = days.length ? n / days.length : 0;
  e.m.set(k, r);
  return r;
}

/**
 * Carry from one month: `base - done`. When positive it is cut to the part of the month he could serve (rounded down);
 * when negative it stays.
 */
export function carryOf(s: AppState, c: Cadre, ym: string, base: number, done: number): number {
  const raw = base - done;
  if (raw <= 0) return raw;
  return Math.max(0, Math.floor(base * availShare(s, c, ym) + 1e-9) - done);
}
