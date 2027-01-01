// The bytes of a package `.gil`: make and read (full, changes, and the relay items inside them).
//
// Purpose: `makePack` / `makeChangePack` (gzip JSON `{meta, db}` or `{meta, rows}`, L5.3: plus `relay`), `readPack` /
//   `readAnyPack`, `RelayItem` (the package of an office further below, as it travels), `itemBytes` (one item as a file of its
//   own: the relay queue keeps these).
// Does NOT: check a package against an office (packs.ts), touch the disk, or decide what goes in `relay` (relayUp.ts).
// Owner layer: main (architecture), `features/org`.
// Why: one reader for every package. A relay item is the package object of an office below exactly as it travels, so the
//   office above applies it with the same code as a child's package; an older app reads the outer object and ignores `relay`
//   (`readPackMeta` also drops the unknown `tree`).
// Covering test: test/levels-pack.test.ts, test/levels-relay.test.ts.
import { gunzipSync, gzipSync } from 'zlib';
import { picsField, readPics, type PicItem } from './packPics';
import { MAX_TREE, readPackMeta, readSums, type ChangeRow, type PackMeta, type SumsFile } from '../../../core/org';

/** The package of an office further below: a full one (`db`) or one of changes (`rows`), with its own meta. */
export type RelayItem =
  | { meta: PackMeta; db: Buffer; rows?: undefined }
  | { meta: PackMeta; rows: ChangeRow[]; db?: undefined };

/** L6.4: the kept sums of an office with no app, as a package carries them (`id` = the office, `file` = its `sums.json`). */
export interface SumsItem {
  id: string;
  file: SumsFile;
}

/** The rows of a package of changes as the file keeps them: `[n, table, key, JSON text | null]`. Office and desk are in the meta. */
type WireRow = [number, string, string, string | null];

const wireRows = (rows: readonly ChangeRow[]): WireRow[] => rows.map((r): WireRow => [r.n, r.tbl, r.key, r.data]);

/** The rows of a package from unknown JSON, or null when one is not well formed. */
function readRows(v: unknown): ChangeRow[] | null {
  if (!Array.isArray(v)) return null;
  const rows: ChangeRow[] = [];
  for (const r of v as unknown[]) {
    if (!Array.isArray(r) || typeof r[0] !== 'number' || typeof r[1] !== 'string' || typeof r[2] !== 'string')
      return null;
    if (r[3] !== null && typeof r[3] !== 'string') return null;
    rows.push({ n: r[0], tbl: r[1], key: r[2], data: r[3] });
  }
  return rows;
}

/** An item as the object the file keeps. */
const itemJson = (i: RelayItem): object =>
  i.rows ? { meta: i.meta, rows: wireRows(i.rows) } : { meta: i.meta, db: Buffer.from(i.db).toString('base64') };

/** The `relay` field of a package: only when it holds items (a package without relay has the same bytes as before L5.3). */
const relayField = (relay?: readonly RelayItem[]): { relay?: object[] } =>
  relay?.length ? { relay: relay.map(itemJson) } : {};

/** The `sums` field of a package (L6.4): only when it holds entries, so a package with no office without an app has the same bytes as before. */
const sumsField = (sums?: readonly SumsItem[]): { sums?: SumsItem[] } => (sums?.length ? { sums: [...sums] } : {});

/** The bytes of a package file. `relay` = the packages of offices further below (L5.3); `sums` = the numbers of offices with no app below (L6.4). */
export const makePack = (
  meta: PackMeta,
  db: Uint8Array,
  relay?: readonly RelayItem[],
  sums?: readonly SumsItem[],
  pics?: readonly PicItem[],
): Buffer =>
  gzipSync(
    JSON.stringify({
      meta,
      db: Buffer.from(db).toString('base64'),
      ...relayField(relay),
      ...sumsField(sums),
      ...picsField(pics),
    }),
  );

/**
 * The bytes of a package of changes: `{ meta, rows }` and NO `db`. `meta` must have `kind: 'changes'` and `seq`. An older app
 * reads it as «not a package» (`readPack` needs `db`); the sender never gives it to an office that has not answered with
 * the new app (core/org/changes.ts `sendPlan`).
 */
export const makeChangePack = (
  meta: PackMeta,
  rows: readonly ChangeRow[],
  relay?: readonly RelayItem[],
  sums?: readonly SumsItem[],
  pics?: readonly PicItem[],
): Buffer =>
  gzipSync(JSON.stringify({ meta, rows: wireRows(rows), ...relayField(relay), ...sumsField(sums), ...picsField(pics) }));

/** One item as a file of its own (the relay queue): the same bytes a package of that kind has. */
export const itemBytes = (i: RelayItem): Buffer => gzipSync(JSON.stringify(itemJson(i)));

const NOT_PACK = 'Το αρχείο δεν είναι πακέτο του Γραφείου Λοχία.';

/** A relay item from unknown JSON, or null (a bad meta, no body, a full item that says `changes` or the other way round). */
function readItem(v: unknown): RelayItem | null {
  const o = v as { meta?: unknown; db?: unknown; rows?: unknown } | null;
  const meta = readPackMeta(o?.meta);
  if (!meta || !o) return null;
  if (meta.kind === 'changes') {
    const rows = readRows(o.rows);
    return rows ? { meta, rows } : null;
  }
  return typeof o.db === 'string' && o.db ? { meta, db: Buffer.from(o.db, 'base64') } : null;
}

/** The relay items of a parsed package: the good ones, in order (a bad one is dropped). */
const readRelay = (v: unknown): RelayItem[] =>
  Array.isArray(v)
    ? v.flatMap((x) => {
        const i = readItem(x);
        return i ? [i] : [];
      })
    : [];

/** The sums of a parsed package (L6.4): a bad entry or a repeated id is dropped; at most `MAX_TREE`. */
function readSumsItems(v: unknown): SumsItem[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>();
  return v.slice(0, MAX_TREE).flatMap((x): SumsItem[] => {
    const o = x as { id?: unknown; file?: unknown } | null;
    const file = o ? readSums(o.file) : null;
    if (!o || typeof o.id !== 'string' || !o.id || !file || seen.has(o.id)) return [];
    seen.add(o.id);
    return [{ id: o.id, file }];
  });
}

/** A package of either kind with its relay items (L5.3) and its sums (L6.4), or the Greek reason it cannot be read. */
export type ParsedPack =
  | { ok: true; meta: PackMeta; db: Buffer; rows?: undefined; relay: RelayItem[]; sums: SumsItem[]; pics: PicItem[] }
  | { ok: true; meta: PackMeta; rows: ChangeRow[]; db?: undefined; relay: RelayItem[]; sums: SumsItem[]; pics: PicItem[] }
  | { ok: false; error: string };

/** A package of either kind from its bytes, or the Greek reason it cannot be read. */
export function readAnyPack(bytes: Uint8Array): ParsedPack {
  const bad = { ok: false as const, error: NOT_PACK };
  try {
    const o = JSON.parse(gunzipSync(bytes).toString('utf8')) as {
      meta?: unknown;
      db?: unknown;
      rows?: unknown;
      relay?: unknown;
      sums?: unknown;
      pictures?: unknown;
    };
    const item = readItem(o);
    if (!item) return bad;
    const more = { relay: readRelay(o.relay), sums: readSumsItems(o.sums), pics: readPics(o.pictures) };
    return { ok: true, ...item, ...more } as ParsedPack;
  } catch {
    return bad;
  }
}

/** A FULL package from its bytes, or the Greek reason it cannot be read. */
export function readPack(bytes: Uint8Array): { ok: true; meta: PackMeta; db: Buffer } | { ok: false; error: string } {
  const p = readAnyPack(bytes);
  return p.ok && p.db ? { ok: true, meta: p.meta, db: p.db } : { ok: false, error: NOT_PACK };
}
