// The pools of the offices below, from the copies, with a cache file for each (L4.2, Phase 4).
//
// Purpose: `poolsOf` gives the `PoolOffice` of each child that has a copy: from `data/cache/facts/<id>.pool.json.gz` when it
//   is good, else it opens the copy once (`loadMirror`), cuts the pool (`poolOf`) and writes the file.
// Does NOT: write the copy `data/orgs/<id>/ilh.db` or `data/ilh.db`, throw because of a cache file, or keep a state after
//   its pool is cut (one copy in memory at a time).
// Owner layer: main (architecture), `shared/db`. Run by the worker job `orgPool`. No Electron.
// Why: opening a copy costs 70-95 ms; five offices would be too slow for every start. The file knows the size and time of
//   the copy and the window it was cut for, so a new package or a new day makes it stale with no other bookkeeping.
// Covering test: test/levels-pool-main.test.ts, test/levels-pool-perf.test.ts.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { poolOf, poolWindow, type ChildOffice, type PoolBelow, type PoolOffice } from '../../../core/org';
import { wantSig } from '../../../core/org/poolOwn';
import type { OwnField } from '../../../core/model/ownField';
import type { ISODate } from '../../../shared/dates';
import { writeDurable } from '../../files';
import { copyFile, statOf, type FactsSrc } from '../facts/facts';
import { loadMirror } from './mirror';

/** Version of the pool file; a file of another version is made again. */
export const POOL_FILE_V = 1;
const GOOD_ID = /^[\w-]{1,64}$/;

/** What the pool file holds. */
interface PoolFile {
  v: number;
  id: string;
  src: FactsSrc;
  from: ISODate;
  to: ISODate;
  self: string;
  at?: string;
  /** `wantSig` of the unit's own fields the pool was cut for; missing = none. */
  want?: string;
  pool: PoolOffice;
}

/** The pool file of office `id`, or null when the id is not a plain folder name. */
export const poolFile = (dataDir: string, id: string): string | null =>
  GOOD_ID.test(id) ? path.join(dataDir, 'cache', 'facts', `${id}.pool.json.gz`) : null;

/** The files read before, kept while their size and time stay the same: a reload with nothing new parses nothing. */
const parsed = new Map<string, { size: number; mtimeMs: number; f: PoolFile }>();

/** The content of a pool file: from `parsed` while the file is the same, else read and parsed. Throws like `readFileSync`. */
function fileOf(file: string): PoolFile {
  const st = fs.statSync(file);
  const hit = parsed.get(file);
  if (hit && hit.size === st.size && hit.mtimeMs === st.mtimeMs) return hit.f;
  const f = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8')) as PoolFile;
  parsed.set(file, { size: st.size, mtimeMs: st.mtimeMs, f });
  return f;
}

/** The pool from a good file, else null (missing, unreadable, another version, copy, window, unit, date or wanted fields). Never throws. */
function readPool(
  file: string,
  id: string,
  src: FactsSrc,
  from: ISODate,
  to: ISODate,
  self: string,
  at: string | undefined,
  index: number,
  via: string | undefined,
  want: string | undefined,
) {
  try {
    const f = fileOf(file);
    const good =
      f.v === POOL_FILE_V &&
      f.id === id &&
      f.src.size === src.size &&
      f.src.mtimeMs === src.mtimeMs &&
      f.from === from &&
      f.to === to &&
      f.self === self &&
      f.at === at &&
      f.pool.index === index && // L5.6: an office that became a child has another slot
      f.pool.via === via &&
      f.want === want;
    return good ? f.pool : null;
  } catch {
    return null;
  }
}

/** Writes the file; a cache, so a failure is only logged. */
function writePool(file: string, data: PoolFile): void {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    parsed.delete(file);
    writeDurable(file, zlib.gzipSync(JSON.stringify(data)));
  } catch (e) {
    console.error('org: αντίγραφο ομάδας', e);
  }
}

/**
 * The pools of `children` in order (a child with no copy is skipped; `index` is its place in `children`), then those of the
 * offices further below (`below`, L5.6: `index` is the stable slot, `via` the name of the child above it). `today` gives the
 * window, `selfId` the unit (its own seats that came back are left out of the pool), `own` the unit's fields a service asks for.
 * @see test/levels-pool-main.test.ts
 */
export async function poolsOf(
  dataDir: string,
  wasm: string,
  children: ChildOffice[],
  today: ISODate,
  selfId: string,
  below: readonly PoolBelow[] = [],
  own: readonly OwnField[] = [],
): Promise<PoolOffice[]> {
  const { from, to } = poolWindow(today);
  const out: PoolOffice[] = [];
  const want = wantSig(own);
  const targets = [
    ...children.map((office, index) => ({ office, index, via: undefined as string | undefined })),
    ...below.map((b) => ({ office: b.office, index: b.slot, via: b.via as string | undefined })),
  ];
  for (const { office, index, via } of targets) {
    const file = poolFile(dataDir, office.id);
    // the stat comes first: a package that arrives while we cut makes the file stale, never wrong
    const src = file ? statOf(copyFile(dataDir, office.id)) : null;
    if (!file || !src) continue;
    const at = office.last?.at?.slice(0, 10);
    const hit = readPool(file, office.id, src, from, to, selfId, at, index, via, want);
    if (hit) {
      out.push(hit);
      continue;
    }
    const state = await loadMirror(dataDir, wasm, office.id);
    if (!state) continue;
    const pool = { ...poolOf(office, index, state, from, to, selfId, at, own), ...(via !== undefined && { via }) };
    writePool(file, {
      v: POOL_FILE_V,
      id: office.id,
      src,
      from,
      to,
      self: selfId,
      ...(at && { at }),
      ...(want && { want }),
      pool,
    });
    out.push(pool);
  }
  return out;
}
