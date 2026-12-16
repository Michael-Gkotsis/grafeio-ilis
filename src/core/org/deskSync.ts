// How the desks of ONE office exchange their change rows: the file `.gdk` and the position rules (L3.3b, pure).
//
// Purpose: `DESK_PACK_EXT`, the shape of a desk file (`DeskPack`) and its reader `readDeskPack`, `mainTake` (the main desk reads
//   the file of desk D), `deskTake` (a desk reads the file of the main desk), `mainRowsFrom` (where the file of the main desk
//   starts), `deskLimit` / `pruneLimit` (how far the main desk may delete journal rows), `deskLine` (the words), `posText` /
//   `readPos` (a position as the text `<base>:<n>` kept in the `meta` table).
// Does NOT: read or write a file or the database (main/features/org/deskRound.ts does), apply a row (remoteApply.ts does) or
//   check who owns an area (the apply does).
// Owner layer: core/org (no fs, no Electron, no React).
// Why (the plan, Michael 15/12; star topology): every desk talks only with the main desk. A desk writes ONE file, whole, each
//   time, with what it has and how far it got in the series of the other side. A series is trusted only with its `base`: a
//   restore, a hole or the cap start a new base and then the position of the other side is not comparable, so a full database
//   is asked (`needFull`). The PC clock decides nothing: `meta.at` is only for the screens and is NEVER compared (a clock
//   corrected backwards must not make new files look old). An older copy of a file is told by the writer's journal head:
//   the same `base` and a LOWER `next` than the last file read (`olderCopy`). The main desk's file also carries the list of
//   the desks (`meta.desks`), so a rename, an area change or a removal reaches every desk and all judge ownership alike.
// Covering test: test/levels-desk-sync.test.ts.
import { MAIN_DESK, desksOf } from './desks';
import { readDesks } from './orgFile';
import type { Desk, OrgFile, Seq } from './types';

/** The extension of a desk file. An older app lists only .gil / .gila / .gid, so it never sees one. */
export const DESK_PACK_EXT = '.gdk';

/** The meta of a desk file. `base`/`next` = the head of the writer's journal; rows are those with `n > from`. */
export interface DeskPackMeta {
  v: 1;
  kind: 'deskPack';
  office: string;
  desk: string;
  at: string;
  appVersion: string;
  schema: number;
  base: string;
  next: number;
  from: number;
  /** The desks and their areas (additive; written by the main desk only). Missing = the reader keeps its own list. */
  desks?: Desk[];
}

/** One journal row of a desk file. `data` = the record as JSON text, null = deleted. */
export interface DeskRow {
  n: number;
  desk: string;
  tbl: string;
  key: string;
  data: string | null;
}

/** A desk file: `got` = for each other desk the series of THAT desk and the last row of it the writer applied. */
export interface DeskPack {
  meta: DeskPackMeta;
  got: Record<string, Seq>;
  rows: DeskRow[];
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const whole = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;
const text = (v: unknown): v is string => typeof v === 'string' && v !== '';

const readSeq = (v: unknown): Seq | null =>
  isObj(v) && typeof v.base === 'string' && whole(v.n) ? { base: v.base, n: v.n } : null;

const readRow = (v: unknown): DeskRow | null =>
  isObj(v) &&
  whole(v.n) &&
  text(v.desk) &&
  text(v.tbl) &&
  typeof v.key === 'string' &&
  (v.data === null || typeof v.data === 'string')
    ? { n: v.n, desk: v.desk, tbl: v.tbl, key: v.key, data: v.data }
    : null;

/** A desk file from unknown JSON, or null when it is not one (a wrong kind, a bad row, no office or desk). Never throws. */
export function readDeskPack(json: unknown): DeskPack | null {
  if (!isObj(json) || !isObj(json.meta) || !Array.isArray(json.rows) || !isObj(json.got)) return null;
  const m = json.meta;
  const { office, desk, at, appVersion, schema, base, next, from } = m;
  if (m.v !== 1 || m.kind !== 'deskPack' || !text(office) || !text(desk) || !text(at) || typeof appVersion !== 'string')
    return null;
  if (!whole(schema) || typeof base !== 'string' || !whole(next) || !whole(from)) return null;
  const desks = readDesks(m.desks);
  const rows = json.rows.map(readRow);
  if (rows.some((r) => r === null)) return null;
  const got: Record<string, Seq> = {};
  for (const [id, v] of Object.entries(json.got)) {
    const s = readSeq(v);
    if (!s) return null;
    got[id] = s;
  }
  return {
    meta: { v: 1, kind: 'deskPack', office, desk, at, appVersion, schema, base, next, from, ...(desks && { desks }) },
    got,
    rows: rows as DeskRow[],
  };
}

/** A position as the text kept in the `meta` table: `<base>:<n>`. */
export const posText = (s: Seq): string => `${s.base}:${s.n}`;

/** A position from its text, or undefined (missing or not a position). */
export function readPos(v: string | null | undefined): Seq | undefined {
  if (!v) return undefined;
  const at = v.lastIndexOf(':');
  const n = Number(v.slice(at + 1));
  return at < 0 || !Number.isInteger(n) || n < 0 ? undefined : { base: v.slice(0, at), n };
}

/**
 * True when a file is an OLDER copy of one already read: the same series (`base`) and a LOWER `next` than the kept position
 * (`kept` = `{base, n: next}` of the last file read). With an EQUAL `next` the rows are the same, so the confirmation decides:
 * `acks` = what the reader kept (`dack` / `macked`) and what the file says about the reader's series; the same base and a lower
 * number is a copy from before the last confirmation. Another base is always read. The clock is never looked at.
 */
export const olderCopy = (
  kept: Seq | undefined,
  meta: { base: string; next: number },
  acks?: { kept?: Seq; file?: Seq },
): boolean => {
  if (!kept || kept.base !== meta.base) return false;
  if (meta.next !== kept.n) return meta.next < kept.n;
  const { kept: k, file: f } = acks ?? {};
  return !!k && !!f && k.base === f.base && f.n < k.n;
};

/** The position of a file for `olderCopy`: its writer's journal head. */
export const packSeen = (meta: { base: string; next: number }): Seq => ({ base: meta.base, n: meta.next });

/** True when the list of desks the main desk sent differs from the own one (names, ids or areas; the order of areas never). */
export const desksDiffer = (org: OrgFile, sent: readonly Desk[]): boolean => {
  const norm = (l: readonly Desk[]): string =>
    JSON.stringify(l.map((d) => [d.id, d.name, d.id === MAIN_DESK ? [] : [...(d.areas ?? [])].sort()]));
  return norm(desksOf(org)) !== norm(desksOf({ ...org, desks: [...sent] }));
};

/** The head of the main desk's journal that the rules need (`first` = the smallest kept number, or `next` when empty). */
export interface HeadLike {
  base: string;
  next: number;
  first: number;
}

/** What the main desk takes from the file of desk D. */
export interface MainTake {
  /** The rows of D to apply, in order. */
  rows: DeskRow[];
  /** The position of D's series after this file (never lower in the same base). */
  newGot: Seq;
  /** The last main row D says it applied, only when D's number is of the CURRENT base of the main desk. */
  ack?: number;
  /** D lacks rows the main desk no longer has, or knows another series: it needs a full database. */
  needFull: boolean;
}

/**
 * The main desk reads the file of desk D. Rows are D's own (`desk === D`) with a number above `pos.got.n` when the series is
 * the same, else all (D started a new series). `needFull` = D says nothing of the main series, an older series, a number
 * below what the main desk still has, or D started a new series after the main desk knew it (a restore of its copy) and has not
 * taken the full database yet (`pos.full`).
 */
export function mainTake(pack: DeskPack, pos: { got?: Seq; full?: Seq }, head: HeadLike): MainTake {
  const d = pack.meta.desk;
  const same = !!pos.got && pos.got.base === pack.meta.base;
  const above = same ? (pos.got as Seq).n : -1;
  const rows = pack.rows.filter((r) => r.desk === d && r.n > above).sort((a, b) => a.n - b.n);
  const last = rows.length ? rows[rows.length - 1].n : same ? above : pack.meta.next - 1;
  const g = pack.got[MAIN_DESK];
  const current = !!g && g.base === head.base;
  // D started a new series of its own (a restore of its copy, a hole): it lost rows, unless it just opened the full database
  // the main desk wrote for it (`pos.full` = the main position inside that file; D has taken it when its own `got` reaches it)
  const opened = !!pos.full && !!g && g.base === pos.full.base && g.n >= pos.full.n;
  const restarted = !!pos.got && pos.got.base !== pack.meta.base && !opened;
  return {
    rows,
    newGot: { base: pack.meta.base, n: Math.max(last, above) },
    ...(g && current && { ack: g.n }),
    needFull: !g || !current || g.n < head.first - 1 || restarted,
  };
}

/** What a desk takes from the file of the main desk. */
export interface DeskTake {
  /** The rows to apply (the rows of other desks than this one; the check of the areas is the apply's). */
  rows: DeskRow[];
  /** The new position in the main series, or undefined when nothing may be taken. */
  newGot?: Seq;
  /** The last own row the main desk confirmed, only when its number is of the CURRENT base of this desk. */
  macked?: number;
  /** A full database is needed: the main series is another one than mine, or rows between are missing. */
  needFull: boolean;
}

/**
 * A desk reads the file of the main desk. `pos.mgot` = my position in the main series, `pos.base` = the base of my own journal.
 * Rows of this desk (`desk === self`) are already here and are not applied. Another main series than mine, or a start of the
 * file above my position, means rows are missing: `needFull`.
 */
export function deskTake(pack: DeskPack, pos: { mgot?: Seq; base: string }, self: string): DeskTake {
  const g = pack.got[self];
  const macked = g && g.base === pos.base ? g.n : undefined;
  const mgot = pos.mgot;
  const out = { rows: [] as DeskRow[], ...(macked !== undefined && { macked }) };
  if (mgot && (mgot.base !== pack.meta.base || pack.meta.from > mgot.n)) return { ...out, needFull: true };
  const above = mgot ? mgot.n : -1;
  const rows = pack.rows.filter((r) => r.desk !== self && r.n > above).sort((a, b) => a.n - b.n);
  return { ...out, rows, newGot: { base: pack.meta.base, n: Math.max(pack.meta.next - 1, above) }, needFull: false };
}

/** The number the file of the main desk starts after: the lowest position any desk confirmed in the CURRENT series (a desk that never did: all rows). */
export function mainRowsFrom(dacks: Record<string, Seq | undefined>, desks: readonly string[], head: HeadLike): number {
  const floor = head.first - 1;
  const seen = desks.map((d) => {
    const s = dacks[d];
    return s && s.base === head.base ? Math.max(s.n, floor) : floor;
  });
  return seen.length ? Math.min(...seen) : floor;
}

/** The highest number the desks together confirmed in the current series; Infinity with no desk. A desk with no answer gives 0. */
export function deskLimit(
  dacks: Record<string, Seq | undefined>,
  desks: readonly string[],
  head: { base: string },
): number {
  return desks.reduce((m, d) => {
    const s = dacks[d];
    return Math.min(m, s && s.base === head.base ? s.n : 0);
  }, Infinity);
}

/**
 * The highest number the main desk may delete. With a parent: not above its `acked` of this series (none = 0); with desks: not
 * above what every desk confirmed. Nothing to wait for (no parent, no desk) = 0 (the caller prunes nothing).
 */
export function pruneLimit(
  head: { base: string },
  desks: readonly string[],
  dacks: Record<string, Seq | undefined>,
  parent?: { acked?: Seq },
): number {
  const up = parent ? (parent.acked && parent.acked.base === head.base ? parent.acked.n : 0) : Infinity;
  const m = Math.min(up, deskLimit(dacks, desks, head));
  return Number.isFinite(m) ? m : 0;
}

/** What one desk file gave: for the words of the screen. */
export interface DeskGot {
  applied: number;
  /** Rows left out because the desk does not own their area (any more). */
  skipped?: number;
  needFull?: boolean;
}

const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);

/** «Ήρθαν 14 αλλαγές από το 3ο Γραφείο», «Δεν ήρθε τίποτα», or «Θέλει πλήρη βάση από το Κύριο γραφείο». */
export function deskLine(r: DeskGot, name: string): string {
  if (r.needFull) return `Θέλει πλήρη βάση από το ${name}`;
  const left = r.skipped ? ` (${r.skipped} δεν μπήκαν)` : '';
  if (!r.applied) return r.skipped ? `Δεν ήρθε τίποτα${left}` : 'Δεν ήρθε τίποτα';
  return `${plural(r.applied, 'Ήρθε', 'Ήρθαν')} ${r.applied} ${plural(r.applied, 'αλλαγή', 'αλλαγές')} από το ${name}${left}`;
}
