// The pool file of the main desk: the soldiers of the offices below, for the desks that do not have their copies (L4.8, Phase 4).
//
// Purpose: `DESK_POOL_EXT`, `deskPoolSig` (a short hash of the pools), `deskPoolJson` (the shape of the file) and `readDeskPool`
//   (reads it back, never throws, drops junk).
// Does NOT: read or write a file (main/features/org/deskPoolFile.ts does), cut a pool (pool.ts) or hold any journal row.
// Owner layer: core/org (no fs, no Electron, no React).
// Why: only the main desk has the copies `data/orgs/<id>/ilh.db`. The desk that owns «Υπηρεσίες» must still fill the unit seats with
//   company soldiers, so the main desk puts its pools in ONE extra file next to the `.gdk` files. An older app never reads it
//   (another extension), and the file holds no rows, so the journal and the desk mask are untouched.
// Covering test: test/levels-desk-pool.test.ts.
import type { Person } from '../model/person';
import type { SeatlessDuty } from '../model/records';
import type { Status } from '../model/status';
import type { PoolOffice } from './pool';
import type { PooledOwn } from './poolOwn';

/** Extension of the pool file `<officeId> pool.gdp`. */
export const DESK_POOL_EXT = '.gdp';
/** Version of the file; another version is not read. */
export const DESK_POOL_V = 1;

/** What the file holds. `at` = the day of the pools (`poolDay`), `from` / `to` = their window. */
export interface DeskPool {
  v: number;
  kind: 'deskPool';
  office: string;
  at: string;
  from: string;
  to: string;
  self: string;
  sig: string;
  pools: PoolOffice[];
}

/** A short hash (cyrb53, 14 hex letters) of the pools: the same pools give the same text. */
export function deskPoolSig(pools: readonly PoolOffice[]): string {
  const text = JSON.stringify(pools);
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    // hot path: one pass over a long text
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

/** The file content for `pools` (the main desk of office `office`, whose own id is `self`). */
export function deskPoolJson(
  office: string,
  pools: readonly PoolOffice[],
  win: { at: string; from: string; to: string },
): DeskPool {
  return {
    v: DESK_POOL_V,
    kind: 'deskPool',
    office,
    at: win.at,
    from: win.from,
    to: win.to,
    self: office,
    sig: deskPoolSig(pools),
    pools: [...pools],
  };
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isText = (x: unknown): x is string => typeof x === 'string';
const isInt = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x);
const withId = (x: unknown): boolean => isObj(x) && isInt(x.id);

/** The own-field values of a pool: only texts under objects survive; undefined when none. */
function readOwn(x: unknown): PooledOwn | undefined {
  if (!isObj(x)) return undefined;
  const out = Object.entries(x).flatMap(([id, vals]) => {
    const good = isObj(vals) ? Object.entries(vals).filter((e): e is [string, string] => isText(e[1])) : [];
    return good.length ? [[id, Object.fromEntries(good)] as const] : [];
  });
  return out.length ? Object.fromEntries(out) : undefined;
}

/** One pool office with a good shape, else null (junk inside the lists is dropped). */
function readPoolOffice(x: unknown): PoolOffice | null {
  if (!isObj(x) || !isText(x.id) || !x.id || !isText(x.name) || !isInt(x.index) || x.index < 0) return null;
  const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
  const duties: Record<string, SeatlessDuty[]> = {};
  if (isObj(x.duties))
    for (const [day, rows] of Object.entries(x.duties))
      if (/^\d{4}-\d{2}-\d{2}$/.test(day) && Array.isArray(rows))
        duties[day] = rows.filter((r) => isObj(r) && isInt(r.id)) as SeatlessDuty[];
  const own = readOwn(x.own);
  return {
    id: x.id,
    name: x.name,
    index: x.index,
    ...(isText(x.at) && { at: x.at }),
    people: list(x.people).filter(withId) as Person[],
    gone: list(x.gone).filter(withId) as Person[],
    statuses: list(x.statuses).filter(withId) as Status[],
    none: list(x.none).filter(isInt),
    duties,
    ...(own && { own }),
  };
}

/** The file of `office`, or null (not an object, another version, kind or office, no pool left). Never throws. */
export function readDeskPool(json: unknown, office: string): DeskPool | null {
  try {
    if (!isObj(json) || json.v !== DESK_POOL_V || json.kind !== 'deskPool' || json.office !== office) return null;
    if (!isText(json.at) || !isText(json.from) || !isText(json.to) || !isText(json.sig) || !Array.isArray(json.pools))
      return null;
    const pools = json.pools.flatMap((p) => {
      const o = readPoolOffice(p);
      return o ? [o] : [];
    });
    if (!pools.length) return null;
    return {
      v: DESK_POOL_V,
      kind: 'deskPool',
      office,
      at: json.at,
      from: json.from,
      to: json.to,
      self: isText(json.self) ? json.self : office,
      sig: deskPoolSig(pools),
      pools,
    };
  } catch {
    return null;
  }
}
