// The days a penalty is really served when a man has more than one, or is in hospital (άρθρα 25–26).
//
// Purpose: `punWeight` (στέρηση < κράτηση < φυλάκιση), `serveFits` (the served days of every `fit` penalty of a man),
//   `fitServed` (writes their «έως») and `punPlace` (where a new penalty starts when there is one already).
// Does NOT: touch a penalty without `fit`, move a «από», or change `days` (the days that were imposed).
// Owner layer: core/statuses (pure: no fs, no Electron, no React); it does not import punish.ts (punish.ts imports it).
// Why: ΠΔ 48/2022 (ΦΕΚ Α΄ 120/2022), άρθρα 25, 26: the heavier penalty is served first; the other waits and goes on
//   after it; the days in hospital do not count.
// @decision Michael 23/12 (ΦΕΚ proposals 6 and 11)
// Covering test: test/pun-serve.test.ts.
import { dutyIndexOf } from '../duty/dutyIndex';
import { addDays, daysBetween, type ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import type { Status } from '../model/status';
import { itemKey } from '../people/ranks';

const WEIGHTS = new Map([
  [itemKey('Στέρηση εξόδου'), 1],
  [itemKey('Κράτηση'), 2],
  [itemKey('Φυλάκιση'), 3],
]);
const LIMIT = 1000; // no penalty and no hospital stay runs longer in one pass

/** 1 στέρηση εξόδου, 2 κράτηση, 3 φυλάκιση; 0 for everything else. */
export const punWeight = (st: Pick<Status, 'type' | 'kind'>): number =>
  st.type === 'PUN' ? (WEIGHTS.get(itemKey(st.kind || '')) ?? 0) : 0;

const isFit = (x: Status): boolean => !!x.fit && !x.pending && punWeight(x) > 0;

function range(from: ISODate, to: ISODate): ISODate[] {
  const out: ISODate[] = [];
  for (let d = from, i = 0; d <= to && i < LIMIT; d = addDays(d, 1), i++) out.push(d);
  return out;
}

/** Why a day inside a penalty does not count. */
export type SkipWhy = 'nos' | 'pun' | 'duty' | 'night';
export interface Served {
  to: ISODate;
  /** The days that count, in order. */
  served: ISODate[];
  /** The days between «από» and `to` that do not count. */
  skipped: { date: ISODate; why: SkipWhy }[];
}

/**
 * The served days of the `fit` penalties of a man that still have `days`: heavier first, then the earlier start. Each
 * one takes its days from its own «από», over the days in hospital, the days another one took and (στέρηση εξόδου) the
 * days with a duty or evening training. A `fit` penalty without `days` (ended by hand) keeps its own days.
 */
export function serveFits(s: AppState, pid: number): Map<string, Served> {
  const mine = s.statuses.filter((x) => x.pid === pid);
  const hosp = new Set(mine.filter((x) => x.type === 'NOS' && !x.pending).flatMap((x) => range(x.from, x.to)));
  const fits = mine.filter(isFit);
  const taken = new Set(fits.filter((x) => !x.days).flatMap((x) => range(x.from, x.to)));
  const duty = dutyIndexOf(s).get(pid);
  const night = s.nightTraining || {};
  const whyNot = (d: ISODate, dep: boolean): SkipWhy | null =>
    hosp.has(d) ? 'nos' : taken.has(d) ? 'pun' : dep && duty?.has(d) ? 'duty' : dep && night[d] ? 'night' : null;
  const queue = fits
    .filter((x) => x.days)
    .sort((a, b) => punWeight(b) - punWeight(a) || a.from.localeCompare(b.from) || a.id.localeCompare(b.id));
  const out = new Map<string, Served>();
  for (const x of queue) {
    const served: ISODate[] = [];
    const skipped: Served['skipped'] = [];
    for (let d = x.from, i = 0; i < LIMIT && served.length < x.days!; d = addDays(d, 1), i++) {
      const why = whyNot(d, punWeight(x) === 1);
      if (why) skipped.push({ date: d, why });
      else {
        served.push(d);
        taken.add(d);
      }
    }
    const to = served[served.length - 1] ?? x.to;
    out.set(x.id, { to, served, skipped: skipped.filter((k) => k.date < to) });
  }
  return out;
}

/** The statuses with the «έως» of every `fit` penalty written again; the same array when nothing changes. */
export function fitServed(s: AppState, statuses: Status[]): Status[] {
  if (!statuses.some(isFit)) return statuses;
  const st = statuses === s.statuses ? s : { ...s, statuses };
  const pids = [...new Set(statuses.filter(isFit).map((x) => x.pid))];
  const to = new Map(pids.flatMap((pid) => [...serveFits(st, pid)].map(([id, v]) => [id, v.to] as const)));
  if (statuses.every((x) => !to.has(x.id) || to.get(x.id) === x.to)) return statuses;
  return statuses.map((x) => (to.has(x.id) && to.get(x.id) !== x.to ? { ...x, to: to.get(x.id)! } : x));
}

/**
 * The answer to «έχει ήδη ποινή»: `now` = the new one starts on its day and the old one waits or goes on by its weight;
 * `after` = the new one starts after the old; `keep` = the days as written; `fek` = `now` for a heavier one, else `after`.
 */
export type PunOrder = 'fek' | 'now' | 'after' | 'keep';

/** The penalties of the three kinds a man has on a day of `from`–`to`. */
export const punsOn = (s: Pick<AppState, 'statuses'>, pid: number, from: ISODate, to: ISODate): Status[] =>
  s.statuses.filter((x) => x.pid === pid && !x.pending && punWeight(x) > 0 && x.from <= to && from <= x.to);

export interface PunPlace {
  /** The first day of the new penalty. */
  from: ISODate;
  /** Its real last day (with `fit`: after hospital days and the heavier penalty), else «από» + `days` - 1. */
  to: ISODate;
  /** The days imposed. */
  days: number;
  /** The new penalty follows άρθρα 25–26 (`Status.fit`). */
  fit: boolean;
  /** The old penalties that now follow them too (the new one starts inside them). */
  mark: Status[];
  /** Per marked penalty: its days that are served after the new one starts. */
  left: Map<string, ISODate[]>;
  /** The sorts of days inside the new penalty that do not count. */
  why: SkipWhy[];
}

/** An old penalty as it is written when the new one starts inside it. */
export const marked = (x: Status): Status => ({ ...x, fit: true, days: x.days || daysBetween(x.from, x.to) });

/**
 * Where the new penalty of one man goes and which real days it has: the command writes exactly this and the window shows
 * it, so the two never differ. `cmd.from`–`cmd.to` are the days the user wrote. Days already served by a record without
 * `fit` (an older version) are never shared: the new penalty starts after them.
 */
export function punPlace(
  s: AppState,
  cmd: { kind?: string; from: ISODate; to: ISODate },
  pid: number,
  order: PunOrder,
): PunPlace {
  const days = daysBetween(cmd.from, cmd.to);
  const w = punWeight({ type: 'PUN', kind: cmd.kind });
  const plain: PunPlace = { from: cmd.from, to: cmd.to, days, fit: false, mark: [], left: new Map(), why: [] };
  if (!w || order === 'keep' || days < 1) return plain;
  const old = punsOn(s, pid, cmd.from, cmd.to);
  const how = order === 'fek' ? (old.every((x) => punWeight(x) < w) ? 'now' : 'after') : order;
  const after = how === 'after' && old.length > 0;
  let from = after
    ? addDays(
        old
          .map((x) => x.to)
          .sort()
          .reverse()[0],
        1,
      )
    : cmd.from;
  const mark = after ? [] : old;
  const ids = new Set(mark.map((x) => x.id));
  const statuses = s.statuses.map((x) => (ids.has(x.id) ? marked(x) : x));
  // a record that stays without `fit` never moves, so its days are taken: the new one starts after the ones it would hit
  const fixed = s.statuses.filter((x) => x.pid === pid && !x.pending && !x.fit && punWeight(x) > 0 && !ids.has(x.id));
  for (;;) {
    const temp: Status = { id: '~new', pid, type: 'PUN', kind: cmd.kind, from, to: from, days, fit: true };
    const served = serveFits({ ...s, statuses: [...statuses, temp] }, pid);
    const mine = served.get(temp.id)!;
    const hit = fixed.filter((x) => mine.served.some((d) => d >= x.from && d <= x.to)).map((x) => x.to);
    if (hit.length) {
      from = addDays(hit.sort().reverse()[0], 1);
      continue;
    }
    const left = new Map(mark.map((x) => [x.id, (served.get(x.id)?.served ?? []).filter((d) => d >= from)] as const));
    return { from, to: mine.to, days, fit: true, mark, left, why: [...new Set(mine.skipped.map((k) => k.why))] };
  }
}
