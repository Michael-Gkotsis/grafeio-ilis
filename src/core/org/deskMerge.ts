// One value for each record on all desks: the pure rules (improvement 1).
//
// Purpose: `rowId` (the record a row is about), `sameData` (two JSON texts hold the same value), `expandWhole` (a whole-list
//   row taken record by record, so it does not cover what another desk changed), `waitingIds` (own rows the main desk has not
//   confirmed and will accept).
// Does NOT: read or write a database (main/shared/db/deskReview.ts does) or decide who wins by a clock.
// Owner layer: core/org (no fs, no Electron, no React).
// Why: two desks could change the same record before an exchange and keep two values for ever. The ONE order is the order of
//   the rows in the main desk's journal: the row that reaches main last wins, and every desk ends with main's value.
// Covering test: test/levels-desk-one-value.test.ts, test/levels-desk-one-value-slow.test.ts.
import { ownsArea } from './deskMap';
import { rowDeskArea } from './deskRows';
import type { DeskArea, OrgFile } from './types';

/** The record a row is about: `<table>|<key>`. */
export const rowId = (r: { tbl: string; key: string }): string => `${r.tbl}|${r.key}`;

/** For a row of one entry of a `kv` value (`kv|notes|x`) the id of the whole value (`kv|notes`), else undefined. */
export function wholeIdOf(r: { tbl: string; key: string }): string | undefined {
  const at = r.tbl === 'kv' ? r.key.indexOf('|') : -1;
  return at < 0 ? undefined : `kv|${r.key.slice(0, at)}`;
}

const equal = (a: unknown, b: unknown): boolean => {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false;
  const ra = a as Record<string, unknown>;
  const rb = b as Record<string, unknown>;
  const keys = Object.keys(ra);
  return keys.length === Object.keys(rb).length && keys.every((k) => k in rb && equal(ra[k], rb[k]));
};

/** True when two JSON texts (null = no record) hold the same value; the order of keys and the text of numbers do not count. */
export function sameData(a: string | null, b: string | null): boolean {
  if (a === b) return true;
  return a !== null && b !== null && equal(JSON.parse(a), JSON.parse(b));
}

const entriesIn = (kind: 'ids' | 'obj', json: string | null): Map<string, string> => {
  const v: unknown = json === null ? null : JSON.parse(json);
  const pairs: [string, unknown][] =
    kind === 'ids'
      ? (Array.isArray(v) ? (v as { id: string }[]) : []).map((x) => [String(x.id), x])
      : Object.entries((v as Record<string, unknown> | null) ?? {});
  return new Map(pairs.map(([k, x]) => [k, JSON.stringify(x)]));
};

/** A row of a whole `kv` value taken entry by entry. */
export interface Expanded {
  /** The entry rows to apply: what the whole row changes, without the held entries. */
  rows: { n: number; tbl: string; key: string; data: string | null }[];
  /** The ids of the held entries the whole row would have changed. */
  kept: string[];
}

/**
 * A row with the WHOLE value of a key with entries (an older desk writes one when only the order changed), taken entry by
 * entry against the current value. `held(id)` = another desk changed that entry: it stays. Null = no held entry differs, so
 * the row may go in as it is (it keeps the order). `earlier` = the ids that rows before this one in the same apply change:
 * they are written even when they equal the value before the apply.
 */
export function expandWhole(
  r: { n: number; key: string; data: string | null },
  current: string | null,
  kind: 'ids' | 'obj',
  held: (id: string) => boolean,
  earlier: ReadonlySet<string> = new Set(),
): Expanded | null {
  const now = entriesIn(kind, current);
  const next = entriesIn(kind, r.data);
  const before = `kv|${r.key}|`;
  const added = [...earlier].filter((id) => id.startsWith(before)).map((id) => id.slice(before.length));
  const rows: Expanded['rows'] = [];
  const kept: string[] = [];
  for (const entry of new Set([...now.keys(), ...next.keys(), ...added])) {
    const data = next.get(entry) ?? null;
    if (!earlier.has(before + entry) && sameData(data, now.get(entry) ?? null)) continue;
    if (held(before + entry)) kept.push(before + entry);
    else rows.push({ n: r.n, tbl: 'kv', key: `${r.key}|${entry}`, data });
  }
  return kept.length ? { rows, kept } : null;
}

/**
 * The records with an own row that the main desk has not confirmed and will accept (this desk owns the area, or it is free).
 * A row of an area that moved away does not count: main refuses it, so the value of main must go in.
 */
export function waitingIds(org: OrgFile, rows: readonly { tbl: string; key: string }[]): Set<string> {
  const out = new Set<string>();
  for (const r of rows) {
    const area = rowDeskArea(r.tbl, r.key);
    if (area === 'any' || (area !== undefined && area !== 'local' && ownsArea(org, area as DeskArea)))
      out.add(rowId(r));
  }
  return out;
}
