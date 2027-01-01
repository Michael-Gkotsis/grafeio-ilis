// The fingerprint of the data that travels between copies: what is in it, how it is written, how two are compared (pure).
//
// Purpose: `DataPrint` (the mark in a desk file), `PRINT_RULE`, `coveredKeys` (every record table, `kv` key and settings key
//   that travels), `canonical` (one text for one value, whatever the order of its keys), `isAbsent`, `readPrint`,
//   `comparePrints`.
// Does NOT: read a database or hash (main/shared/db/dataPrint.ts does) or decide what to do when two differ
//   (core/org/deskData.ts).
// Owner layer: core/org (no fs, no Electron, no React, no node crypto).
// Why: positions say how far a copy got, not that its content is right. Two marks are compared ONLY when the rule version
//   and the list of covered keys are the same: a newer app with a new table, key or setting has another list, so there is no
//   verdict and no false alarm.
// Covering test: test/levels-data-print.test.ts.
import { KV_DESK, SETTINGS_DESK, TABLE_DESK } from './deskMap';
import { AREAS, type AreaId } from './journalAreas';
import type { DataPrint } from './printTypes';

export type { DataPrint } from './printTypes';

/** The version of the rule. Raise it when what is hashed, or how, changes. */
export const PRINT_RULE = 1;

/** `kv` keys that stay with the desks of one office: a package of changes does not take them up (sendPack.ts). */
export const DESK_ONLY: readonly string[] = ['deskClash', 'paperLog'];

/** What travels: never a `'local'` key (per PC); `up` = to the office above, so without `DESK_ONLY` too. */
export const coveredKeys = (up = false): { tables: string[]; kv: string[]; settings: string[] } => {
  const travels = (map: Record<string, string>): string[] =>
    Object.keys(map)
      .filter((k) => map[k] !== 'local')
      .sort();
  // `settings` is taken key by key (`settings` below), not as one value
  return {
    tables: travels(TABLE_DESK),
    kv: travels(KV_DESK).filter((k) => k !== 'settings' && !(up && DESK_ONLY.includes(k))),
    settings: travels(SETTINGS_DESK),
  };
};

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** One text for one value: keys sorted, `undefined` left out, numbers as JSON writes them. */
export function canonical(v: unknown): string {
  if (Array.isArray(v)) return '[' + v.map((x) => (x === undefined ? 'null' : canonical(x))).join(',') + ']';
  if (!isObj(v)) return JSON.stringify(v) ?? 'null';
  const parts = Object.keys(v)
    .sort()
    .flatMap((k) => (v[k] === undefined ? [] : [JSON.stringify(k) + ':' + canonical(v[k])]));
  return '{' + parts.join(',') + '}';
}

/** True for a value that says the same as no value at all: a missing one, '', an empty list or record. */
export const isAbsent = (v: unknown): boolean =>
  v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length) || (isObj(v) && !Object.keys(v).length);

const hex = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{16}$/.test(v);

/** A mark from unknown JSON, or undefined. Never throws. */
export function readPrint(v: unknown): DataPrint | undefined {
  if (!isObj(v) || !isObj(v.a) || typeof v.v !== 'number' || typeof v.n !== 'number') return undefined;
  if (!Number.isInteger(v.n) || v.n < 0 || !hex(v.h) || !hex(v.keys)) return undefined;
  const a: DataPrint['a'] = {};
  for (const id of Object.keys(AREAS) as AreaId[]) {
    const h = v.a[id];
    if (hex(h)) a[id] = h;
  }
  return { v: v.v, n: v.n, h: v.h, keys: v.keys, a };
}

/** The areas that differ, or [] when the two are the same; null = they cannot be compared (no verdict). */
export function comparePrints(x: DataPrint | undefined, y: DataPrint | undefined): AreaId[] | null {
  if (!x || !y || x.v !== y.v || x.keys !== y.keys) return null;
  if (x.h === y.h) return [];
  return (Object.keys(AREAS) as AreaId[]).filter((id) => x.a[id] !== y.a[id]);
}

/** «διαφέρουν: Υπηρεσίες, Καταστάσεις». */
export const differWords = (areas: readonly string[]): string =>
  'διαφέρουν: ' + areas.map((a) => AREAS[a as AreaId] ?? a).join(', ');
