// Packages of changes (L2.6): when to send one, when to take one, and how its rows change a copy.
//
// Purpose: `sendPlan` (full or changes), `takePlan` (a package of changes: apply, old, needFull), `takeFullPlan` (a full
//   package with a position), `applyRows` (the rows of a package put into a copy through a small interface).
// Does NOT: read or write files, open a database, make or read package bytes (main/features/org/packs.ts) or ask for a
//   full package (L2.7). No clock is read.
// Owner layer: core/org (no fs, no Electron, no React).
// Why (the plan, Michael 15/12): each desk numbers its changes 1, 2, 3...; the receiver keeps the last number of each desk;
//   a package that came before does nothing; a missing number asks for a full package; the PC clock decides nothing; a
//   full package always works; a package never deletes a record the owner did not delete (a deleted man goes to `gone`).
//   `applyRows` gets the kind of each `kv` key (`'ids'` list of records, `'obj'` object) as a parameter: `KV_ENTRIES`
//   lives in main (`shared/db/kv.ts`) and core must not import main.
// Covering test: test/levels-changes.test.ts, test/levels-changes-slow.test.ts, test/levels-changes-perf.test.ts.
import type { Seq } from './types';

/** Why a full package is sent. */
export type FullWhy = 'first' | 'base' | 'gap' | 'size';

/** What to send: a full package (with the reason), or changes from the number `from` (every row not yet confirmed). */
export type SendPlan = { kind: 'full'; why: FullWhy } | { kind: 'changes'; from: number };

/** The inputs of `sendPlan`. Bytes: the JSON text of the change rows, and the database file. */
export interface SendIn {
  head: { base: string; next: number; first: number };
  /** `OrgFile.full`: the last full package sent. */
  full: Seq | undefined;
  /** `OrgFile.acked`: the last position the office above confirmed (so it has the new app). */
  acked: Seq | undefined;
  changeBytes: number;
  fullBytes: number;
}

/**
 * Full or changes. Full when: no `acked` ('first': the office above never answered, so an older app may be there), the
 * series is not the one confirmed or no full package of this series was sent ('base': a restore, the cap, a new ΕΣΣΟ, a
 * hole the journal check found), rows were pruned or capped away ('gap'), or the changes are more than half of a full
 * package ('size'). Else changes from `acked.n + 1`: a lost package is inside the next one, so no hole forms.
 */
export function sendPlan(i: SendIn): SendPlan {
  const { head, acked, full } = i;
  if (!acked) return { kind: 'full', why: 'first' };
  if (acked.base !== head.base || !full || full.base !== head.base || acked.n >= head.next)
    return { kind: 'full', why: 'base' };
  if (head.first > acked.n + 1) return { kind: 'full', why: 'gap' };
  if (i.changeBytes > i.fullBytes / 2) return { kind: 'full', why: 'size' };
  return { kind: 'changes', from: acked.n + 1 };
}

/** What a receiver does with a package of changes `{ base, from, to }`. */
export type TakeWhat = 'apply' | 'old' | 'needFull';

/**
 * A package of changes against the position of the copy. 'old' = it ends at or before the copy (it came before, or twice):
 * nothing happens. 'apply' = it starts at or before the next number: only the rows above `have.n` are applied. 'needFull'
 * = no position, another series, or a number missing between the copy and `from`.
 */
export function takePlan(have: Seq | undefined, got: { base: string; from: number; to: number }): TakeWhat {
  if (!have || have.base !== got.base) return 'needFull';
  if (got.to <= have.n) return 'old';
  return got.from > have.n + 1 ? 'needFull' : 'apply';
}

/**
 * A FULL package that carries a position. Same series and not above the copy = 'old' (no clock); another series, or no
 * position on the copy = 'take' (a full package always works). Without `got` (an older company app) the caller keeps
 * the Phase 1 rule with `at`.
 */
export function takeFullPlan(have: Seq | undefined, got: Seq): 'take' | 'old' {
  return have && have.base === got.base && got.n <= have.n ? 'old' : 'take';
}

/** One row of a package: the table (or `kv`), the key and the JSON text of the record; `null` = deleted. */
export interface ChangeRow {
  n: number;
  tbl: string;
  key: string;
  data: string | null;
}

/** What `applyRows` writes to: records of a table, and whole values of `kv` (JSON text, `null` = no row). */
export interface RowTarget {
  put(tbl: string, key: string, json: string): void;
  del(tbl: string, key: string): void;
  getKv(key: string): string | null;
  putKv(key: string, json: string | null): void;
}

const entryOf = (key: string): [string, string] | null => {
  const at = key.indexOf('|');
  return at < 0 ? null : [key.slice(0, at), key.slice(at + 1)];
};

/** Puts `value` in the kv value at `entry`: a record of a list is replaced in place or added at the END; an object gets the property. */
function setEntry(kind: 'ids' | 'obj', cur: unknown, entry: string, value: unknown): unknown {
  if (kind === 'ids') {
    const list = Array.isArray(cur) ? (cur as { id: string }[]) : [];
    const at = list.findIndex((x) => String(x.id) === entry);
    if (value === undefined) return at < 0 ? list : list.filter((_, i) => i !== at);
    if (at < 0) return [...list, value];
    return list.map((x, i) => (i === at ? value : x));
  }
  const o = { ...((cur as Record<string, unknown> | null) ?? {}) };
  if (value === undefined) delete o[entry];
  else o[entry] = value;
  return o;
}

/**
 * Puts the rows, in number order, into `target`. A table row replaces or deletes a record. A `kv` row: a key with no `|` is
 * the whole value (`null` data = the key goes); `key|entry` is one entry of a key `kindOf` knows (and `settings|key` one key of the settings, L3.3a): a list of records
 * ('ids': replace the record with that id in place, a new one goes at the END, `null` deletes it) or an object ('obj':
 * set or delete the property). Each touched `kv` key is read once and written once, after the rows.
 * @returns how many rows were applied.
 */
export function applyRows(
  target: RowTarget,
  rows: readonly ChangeRow[],
  kindOf: (kvKey: string) => 'ids' | 'obj' | undefined,
): number {
  const work = new Map<string, unknown>(); // kv key -> the parsed value being built; null = the key has no value
  const load = (key: string): unknown => {
    if (!work.has(key)) {
      const json = target.getKv(key);
      work.set(key, json === null ? null : JSON.parse(json));
    }
    return work.get(key);
  };
  for (const r of rows) {
    if (r.tbl !== 'kv') {
      if (r.data === null) target.del(r.tbl, r.key);
      else target.put(r.tbl, r.key, r.data);
      continue;
    }
    const e = entryOf(r.key);
    // L3.3a: `settings|<key>` = one key of the settings record (an object), even though `settings` has no `KV_ENTRIES` kind
    const kind = e ? (e[0] === 'settings' ? 'obj' : kindOf(e[0])) : undefined;
    if (!e || !kind) {
      work.set(r.key, r.data === null ? null : JSON.parse(r.data));
      continue;
    }
    const value = r.data === null ? undefined : JSON.parse(r.data);
    work.set(e[0], setEntry(kind, load(e[0]), e[1], value));
  }
  for (const [key, v] of work) target.putKv(key, v === null ? null : JSON.stringify(v));
  return rows.length;
}
