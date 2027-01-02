// The pool of the offices below and the overlay the unit's duty engine reads (L4.1, Phase 4).
//
// Purpose: `poolOf` cuts from a company state what the unit's duty rules need (soldiers, statuses, «Καμία υπηρεσία»,
//   the company's duties of a window as seatless duties with a label); `withBelow` lays the pools over the unit state;
//   `stripBelow` takes the overlay away again from the state a duty command made.
// Does NOT: read a database (main, L4.2), show anything (screens, L4.3), copy cadre, guards, settings or rules of a company.
// Owner layer: core/org (no fs, no Electron, no React).
// Why: the unit fills ITS OWN seats with soldiers of the companies; the existing engine (`fillDay`, `guardUnavailable`,
//   `fairMap`, `ruleBreaks`) then works unchanged on one state that knows those soldiers and their company duties.
// Covering test: test/levels-pool.test.ts.
import { addDays, type ISODate } from '../lib/dates';
import { postBy } from '../duty/posts';
import { dayGuards } from '../duty/liveGuards';
import { NONE_KEY } from '../duty/whoDoes';
import { postTxt } from '../model/blocks';
import { KIND_NAME } from '../model/duty';
import type { Person } from '../model/person';
import type { DutyLog, SeatlessDuty } from '../model/records';
import type { AppState } from '../model/state';
import type { Status } from '../model/status';
import { mergePerson, mergeStatus, remapPid } from './merge';
import { ownWith, pooledOwn, type PooledOwn } from './poolOwn';
import type { OwnField } from '../model/ownField';
import { slotOf } from './slots';
import type { BelowOffice, Office, OrgFile } from './types';

/** Days before today the pool keeps company duties and statuses for. */
export const POOL_BACK = 45;
/** Days after today the pool keeps company duties and statuses for. */
export const POOL_AHEAD = 60;
/** Days before the window a status may start and still count (rest and leave rules look back). */
const STATUS_BACK = 30;
const BELOW_SLOT = 1_000_000;

/** What the unit takes from ONE office below. Ids are remapped like `mergeStates`. */
export interface PoolOffice {
  /** Office id. */
  id: string;
  /** Office name (also `Person.sub`). */
  name: string;
  /** The slot of `remapPid`: the position in `org.children`, or the stable slot of an office further below (L5.6, `slotOf`). */
  index: number;
  /** L5.6: the name of the office right above an office further below, for the picker line «2η Διμοιρία (1ος Λόχος)». Missing for a child. */
  via?: string;
  /** Date of the data (newest package), for the screens. */
  at?: string;
  /** The soldiers of the copy (no cadre), ids remapped, `sub` = name. */
  people: Person[];
  /** Soldiers deleted in the company, remapped: the names of old seats. */
  gone: Person[];
  /** Statuses of those soldiers that touch the window, remapped. */
  statuses: Status[];
  /** Remapped pids with the switch «Καμία υπηρεσία» in the company. */
  none: number[];
  /** The company duties of the window, as seatless duties with a label «… · <office>». */
  duties: Record<ISODate, SeatlessDuty[]>;
  /** Their values of the own fields the unit's services ask for, under the unit's ids. Missing = none (or an older file). */
  own?: PooledOwn;
}

/** An office further below that the pool reads (L5.6): the entry, its stable slot and the name of the child it is under. */
export interface PoolBelow {
  office: BelowOffice;
  slot: number;
  via: string;
}

/** The `below` offices of `org` that have a slot (and whose direct child is there), with the name of the office right above each one. An office with no slot (none free) is left out. */
export const belowTargets = (org: OrgFile): PoolBelow[] =>
  (org.below ?? []).flatMap((office) => {
    if (office.noApp) return []; // L6.4: numbers only, no soldiers to pool
    const slot = slotOf(org, office.id);
    // the words name the office right above it («2η Διμοιρία (1ος Λόχος)»); the direct child must be there for the copy to come
    if (!org.children.some((c) => c.id === office.via)) return [];
    const up = [...org.children, ...(org.below ?? [])].find((o) => o.id === office.up)?.name;
    const via = up ?? org.children.find((c) => c.id === office.via)?.name;
    return slot === null || via === undefined ? [] : [{ office, slot, via }];
  });

/** The days a pool covers around `today`: `POOL_BACK` before to `POOL_AHEAD` after. */
export function poolWindow(today: ISODate): { from: ISODate; to: ISODate } {
  return { from: addDays(today, -POOL_BACK), to: addDays(today, POOL_AHEAD) };
}

/**
 * The index (position in `org.children`) of the office a pooled soldier comes from; null for the unit's own soldier
 * (pid under 1 000 000) and for a cadre seat number (negative).
 */
export function belowIndex(pid: number): number | null {
  if (pid < BELOW_SLOT) return null;
  return Math.floor(pid / BELOW_SLOT) - 1;
}

/** Days from `from` to `to` (both included). */
function daysOf(from: ISODate, to: ISODate): ISODate[] {
  const out: ISODate[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/** The duties of one company day as seatless duties: every filled seat of its guards, then its own seatless log. */
function dayDuties(s: AppState, d: ISODate, ids: ReadonlySet<number>, index: number, name: string, selfId: string) {
  const seats = Object.entries(dayGuards(s, d) ?? {}).flatMap(([k, pid]): SeatlessDuty[] => {
    if (!pid || pid <= 0 || !ids.has(pid)) return [];
    const post = postBy(s, k);
    return [{ pid: remapPid(index, pid), kind: post?.kind ?? 'other', l: (post ? postTxt(post) : k) + ' · ' + name }];
  });
  const logged = (s.dutyLog?.[d] ?? []).flatMap((e): SeatlessDuty[] => {
    // an entry the unit itself sent down comes back inside the copy: the unit's guards already hold it (`u`: passed down by
    // a middle office, L5.6)
    if (e.x === selfId || e.u === selfId || !ids.has(e.pid)) return [];
    return [{ pid: remapPid(index, e.pid), kind: e.kind, l: (e.l ?? KIND_NAME[e.kind]) + ' · ' + name }];
  });
  return [...seats, ...logged];
}

/**
 * Cuts the pool of one office from its state `s` for the days `from`…`to`. Soldiers only (cadre persons and cadre seat
 * numbers are skipped in this phase). `at` = the date of the data, kept for the screens. `want` = the unit's own fields
 * whose values the pooled men bring (`wantedOwn`).
 * @see test/levels-pool.test.ts
 */
export function poolOf(
  office: Office,
  index: number,
  s: AppState,
  from: ISODate,
  to: ISODate,
  selfId: string,
  at?: string,
  want: readonly OwnField[] = [],
): PoolOffice {
  const prefix = office.id + ':';
  const soldiers = s.people.filter((p) => p.cid === undefined);
  const ids = new Set(soldiers.map((p) => p.id));
  const back = addDays(from, -STATUS_BACK);
  const duties = Object.fromEntries(
    daysOf(from, to)
      .map((d) => [d, dayDuties(s, d, ids, index, office.name, selfId)] as const)
      .filter(([, list]) => list.length > 0),
  );
  const own = want.length
    ? pooledOwn(s.ownFields, want, new Map(soldiers.map((p) => ['p:' + p.id, 'p:' + remapPid(index, p.id)])))
    : undefined;
  return {
    id: office.id,
    name: office.name,
    index,
    ...(at !== undefined && { at }),
    people: soldiers.map((p) => mergePerson(p, index, prefix, office.name)),
    gone: (s.gone ?? []).filter((p) => p.cid === undefined).map((p) => mergePerson(p, index, prefix, office.name)),
    statuses: s.statuses
      .filter((x) => ids.has(x.pid) && x.from <= to && (!!x.open || x.to >= back))
      .map((x) => mergeStatus(x, index, prefix)),
    none: soldiers.filter((p) => typeof s.caps[p.id]?.[NONE_KEY] === 'string').map((p) => remapPid(index, p.id)),
    duties,
    ...(own && { own }),
  };
}

interface Overlay {
  pools: readonly PoolOffice[];
  out: AppState;
}
const overlays = new WeakMap<AppState, Overlay>();

/**
 * The unit state with the pools laid over it: more people, gone, statuses, duty log and «Καμία υπηρεσία» caps; every other
 * field (guards, settings, rules, blocks…) is the same reference as in `s`, so a duty command changes only `guards`.
 * The values of the pools' men for the own fields a service asks for are added to `ownFields`.
 * An empty list gives `s` itself. The last result for a state is cached by the identity of `pools`.
 */
export function withBelow(s: AppState, pools: readonly PoolOffice[]): AppState {
  if (pools.length === 0) return s;
  const hit = overlays.get(s);
  if (hit && hit.pools === pools) return hit.out;
  // hot path: each part is kept by the reference of its own field, so after a duty command (only `guards` changed) the
  // overlay keeps the SAME people, statuses, log and caps arrays and every memo keyed on them stays (bench:ui, L4.3)
  const out: AppState = {
    ...s,
    people: part(PEOPLE, s.people, pools, () => [...s.people, ...pools.flatMap((p) => p.people)]),
    gone: part(GONE, s.gone, pools, () => [...(s.gone ?? []), ...pools.flatMap((p) => p.gone)]),
    statuses: part(STATUSES, s.statuses, pools, () => [...s.statuses, ...pools.flatMap((p) => p.statuses)]),
    dutyLog: part(LOG, s.dutyLog, pools, () => logWith(s.dutyLog, pools)),
    caps: part(CAPS, s.caps, pools, () => capsWith(s.caps, pools)),
    ...(s.ownFields && { ownFields: part(OWN, s.ownFields, pools, () => ownWith(s.ownFields, pools)) }),
  };
  overlays.set(s, { pools, out });
  return out;
}

/** The log of the unit with the duties of the pools added on their days. */
function logWith(base: DutyLog | undefined, pools: readonly PoolOffice[]): DutyLog {
  const log: DutyLog = { ...base };
  for (const [d, list] of pools.flatMap((pool) => Object.entries(pool.duties))) log[d] = [...(log[d] ?? []), ...list];
  return log;
}

/** The caps of the unit with «Καμία υπηρεσία» of the pools' men who have it. */
const capsWith = (base: AppState['caps'], pools: readonly PoolOffice[]): AppState['caps'] => ({
  ...base,
  ...Object.fromEntries(
    pools.flatMap((pool) => pool.none.map((pid) => [pid, { ...base[pid], [NONE_KEY]: pool.name }] as const)),
  ),
});

/** One cache per field of the overlay: field reference (or the field's own stand-in for a missing one) → pools + result. */
type PartCache = { map: WeakMap<object, { pools: readonly PoolOffice[]; out: unknown }>; none: object };
const partCache = (): PartCache => ({ map: new WeakMap(), none: {} });
const PEOPLE = partCache();
const GONE = partCache();
const STATUSES = partCache();
const LOG = partCache();
const CAPS = partCache();
const OWN = partCache();

/** The part made by `make` for this field and these pools, the same object while both stay. */
function part<T>(cache: PartCache, field: object | undefined, pools: readonly PoolOffice[], make: () => T): T {
  const key = field ?? cache.none;
  const hit = cache.map.get(key);
  if (hit && hit.pools === pools) return hit.out as T;
  const out = make();
  cache.map.set(key, { pools, out });
  return out;
}

/**
 * Takes the overlay away from `next`, the state a duty command made from `over` (= `withBelow(base, …)`): people, gone,
 * statuses, dutyLog, caps and own fields come back from `base`. null when the command changed one of those six (only duty
 * commands may run on the overlay).
 */
export function stripBelow(base: AppState, over: AppState, next: AppState): AppState | null {
  if (
    next.people !== over.people ||
    next.gone !== over.gone ||
    next.statuses !== over.statuses ||
    next.dutyLog !== over.dutyLog ||
    next.caps !== over.caps ||
    next.ownFields !== over.ownFields
  )
    return null;
  return {
    ...next,
    people: base.people,
    gone: base.gone,
    statuses: base.statuses,
    dutyLog: base.dutyLog,
    caps: base.caps,
    ...(base.ownFields && { ownFields: base.ownFields }),
  };
}

/**
 * The soldiers of the pools who hold a seat of the unit on day `d` (any filled seat of `s.guards[d]` with a pooled pid),
 * as a map for NAME lookup only. They are never added to `s.people`, so no count changes.
 * @see test/levels-hkai-names.test.ts
 */
export function belowNames(s: AppState, pools: readonly PoolOffice[], d: ISODate): Map<number, Person> {
  const held = Object.values(s.guards[d] ?? {}).filter((pid): pid is number => !!pid && belowIndex(pid) !== null);
  const out = new Map<number, Person>();
  if (held.length === 0) return out;
  const wanted = new Set(held);
  for (const p of pools.flatMap((pool) => pool.people)) if (wanted.has(p.id)) out.set(p.id, p);
  return out;
}

/**
 * `s` with the names of `belowNames` added to `gone`, so `seatMap` finds a company soldier on the unit's Λ/Υ or Δ/Υ without
 * putting him in the strength (`people` is the same reference). `s` itself when nobody qualifies.
 * Why `gone`: it is the list `seatMap` reads for names of people who are not in `people`; the ΗΚΑΙ counts read `people` only.
 */
export function withBelowNames(s: AppState, pools: readonly PoolOffice[], d: ISODate): AppState {
  const names = belowNames(s, pools, d);
  if (names.size === 0) return s;
  return { ...s, gone: [...(s.gone ?? []), ...names.values()] };
}
