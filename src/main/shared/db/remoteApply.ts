// Rows of another desk into the LIVE database (L3.3a).
//
// Purpose: `applyRemote` (rows a desk sent, checked against the area map, written in ONE transaction, state read again, one
//   audit line, older undo steps that touch the same records closed), `replayOwn` (the own rows a new full database does not
//   have, put on top of it as own changes) and `splitRows` (which rows may go in).
// Does NOT: move packages (L3.3b), decide when to apply (the caller), open dialogs, send the renderer event (the caller gives
//   `notify`) or change the format of a patch, a journal row or a package.
// Owner layer: main (architecture), `shared/db`. No Electron.
// Why (the plan, Michael 15/12; star topology): the main desk applies the rows of each desk and journals them again with the
//   desk they came from, so its own series to the office above holds every desk's change; a desk that is not the main desk
//   keeps in its journal only its own changes. A row of an area the sender does not own, and a `'local'` row, never go in.
//   An undo patch holds whole old values, so an undo of an action that touched a record a remote row changed would put the
//   old value back over the remote one: such actions become not undoable (the flag `undoable`, the patch stays as it is).
// Covering test: test/levels-desk-apply.test.ts, test/levels-desk-apply-perf.test.ts.
import type { Database } from 'sql.js';
import {
  hasDesks,
  isMainDesk,
  MAIN_DESK,
  ownerOf,
  rowDeskArea,
  rowJournalArea,
  selfDesk,
  type ChangeRow,
  type OrgFile,
} from '../../../core/org';
import type { DeskArea } from '../../../core/org';
import { nowHM, today } from '../../../shared/dates';
import { applyRowsIn } from './applyChanges';
import { Changes, journalRows, type JournalCtx } from './journal';
import type { Store } from './store';

/** The desk the rows came from, with the name the audit line shows («3ο Γραφείο»). */
export interface Origin {
  desk: string;
  name: string;
}

/** What an apply did: rows put in, rows left out, and whether the database changed. */
export interface RemoteResult {
  applied: number;
  skipped: number;
}

/** A row that may carry the desk it came from (a row of a desk file, L3.3b). */
export type DeskChangeRow = ChangeRow & { desk?: string };

/** True when `origin` may write the row: a free key (`'any'`), or an area it owns. `'local'` and unknown rows never. */
function mayWrite(org: OrgFile, origin: string, r: ChangeRow): boolean {
  const area = rowDeskArea(r.tbl, r.key);
  if (area === undefined || area === 'local') return false;
  return area === 'any' || ownerOf(org, area as DeskArea) === origin;
}

/** True when the row has an area that travels (not `'local'`, not unknown). */
const knownRow = (r: ChangeRow): boolean => {
  const area = rowDeskArea(r.tbl, r.key);
  return area !== undefined && area !== 'local';
};

/** The rows `origin` may write (`ok`) and how many it may not (`skipped`). */
export function splitRows(
  org: OrgFile,
  origin: string,
  rows: readonly DeskChangeRow[],
  perRow = false,
): { ok: ChangeRow[]; skipped: number } {
  // perRow (L3.3b, a desk reads the file of the main desk): each row is judged by the desk that wrote it
  // L3.5a: a row the MAIN desk wrote in the file it gave to the desks may be in any area: the main desk writes in an area of
  // another desk only through `takeOrders` (an order from the office above), and the higher office wins
  const ok = rows.filter((r) => {
    const by = perRow ? (r.desk ?? origin) : origin;
    return perRow && by === MAIN_DESK ? knownRow(r) : mayWrite(org, by, r);
  });
  return { ok, skipped: rows.length - ok.length };
}

type Touched = { tables: Map<string, Set<string>>; kv: Map<string, Set<string> | 'whole'> };

const touchedBy = (rows: readonly ChangeRow[]): Touched => {
  const t: Touched = { tables: new Map(), kv: new Map() };
  for (const r of rows) {
    if (r.tbl !== 'kv') {
      t.tables.set(r.tbl, (t.tables.get(r.tbl) ?? new Set()).add(r.key));
      continue;
    }
    const at = r.key.indexOf('|');
    const base = at < 0 ? r.key : r.key.slice(0, at);
    const cur = t.kv.get(base);
    if (at < 0 || cur === 'whole') t.kv.set(base, 'whole');
    else t.kv.set(base, (cur ?? new Set()).add(r.key.slice(at + 1)));
  }
  return t;
};

type PatchLike = Record<string, { put?: [unknown, unknown][]; del?: unknown[] } | undefined> & {
  kv?: { put: [string, unknown][] };
  kvd?: { key: string; put: [string, unknown][]; del: string[] }[];
};

/** True when the undo patch would put back a record or key one of the remote rows changed. */
function patchTouches(p: PatchLike, t: Touched): boolean {
  for (const [tbl, keys] of t.tables) {
    const part = p[tbl];
    const hit = (k: unknown): boolean => keys.has(String(k));
    if (part?.put?.some(([k]) => hit(k)) || part?.del?.some(hit)) return true;
  }
  if (p.kv?.put.some(([k]) => t.kv.has(k))) return true; // a whole old value would cover the remote change
  return (p.kvd ?? []).some((e) => {
    const hit = t.kv.get(e.key);
    if (!hit) return false;
    return hit === 'whole' || e.put.some(([k]) => hit.has(k)) || e.del.some((k) => hit.has(k));
  });
}

/** Closes (`undoable = 0`) every undoable step whose patch touches what the rows changed. @returns how many were closed. */
function closeUndo(db: Database, rows: readonly ChangeRow[]): number {
  const t = touchedBy(rows);
  const res = db.exec('SELECT id, patch FROM audit WHERE undoable = 1 AND undone = 0 AND patch IS NOT NULL');
  const ids = (res[0]?.values ?? []).filter((v) => patchTouches(JSON.parse(String(v[1])), t)).map((v) => Number(v[0]));
  for (const id of ids) db.run('UPDATE audit SET undoable = 0 WHERE id = ?', [id]);
  return ids.length;
}

/** The rows into the journal as changes of `desk` (new numbers of this database). */
function journalIn(db: Database, ctx: NonNullable<JournalCtx>, rows: readonly ChangeRow[]): void {
  const ch = new Changes();
  for (const r of rows) {
    const area = rowJournalArea(r.tbl, r.key);
    if (area) ch.rows.push({ area, tbl: r.tbl, key: r.key, data: r.data });
  }
  journalRows(db, ctx, ch);
}

interface RunIn {
  org: OrgFile;
  /** The desk whose areas the rows must belong to, and who the journal rows are written for. */
  origin: Origin;
  /** `main` = journal only on the main desk (rows of others); `always` = own rows (a replay). */
  journal: 'main' | 'always';
  line: (n: number, skipped: number) => string;
  notify?: () => void;
  opts?: RemoteOpts;
}

/** Options of a desk file apply (L3.3b). */
export interface RemoteOpts {
  /** Judge each row by its own `desk` (a file of the main desk holds the rows of every desk). */
  perRow?: boolean;
  /** Runs inside the same transaction, after the rows: the desk positions in `meta`, so rows and positions stand or fall together. */
  inTx?: (db: Database) => void;
}

function run(store: Store, rows: readonly DeskChangeRow[], o: RunIn): RemoteResult {
  const inTx = o.opts?.inTx;
  if (!hasDesks(o.org) || (!rows.length && !inTx)) return { applied: 0, skipped: 0 };
  const { ok, skipped } = rows.length ? splitRows(o.org, o.origin.desk, rows, o.opts?.perRow) : { ok: [], skipped: 0 };
  if (!ok.length && !inTx) return { applied: 0, skipped };
  store.transact(() => {
    store.withDb((db, journal) => {
      db.run('BEGIN');
      try {
        if (ok.length) {
          applyRowsIn(db, ok);
          if (journal && (o.journal === 'always' || isMainDesk(o.org)))
            journalIn(db, { office: o.org.self.id, desk: o.origin.desk }, ok);
          closeUndo(db, ok);
        }
        inTx?.(db);
        db.run('COMMIT');
      } catch (e) {
        db.run('ROLLBACK');
        throw e;
      }
    }, ok.length > 0);
    if (ok.length)
      store.addAudit(
        { at: nowHM(), day: today(), text: o.line(ok.length, skipped), files: [], source: 'auto', undoable: false },
        null,
        false,
      );
  });
  if (ok.length) o.notify?.();
  return { applied: ok.length, skipped };
}

const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);

/**
 * Puts the rows another desk sent into the live database. Only rows the desk may write go in (its own areas and `'any'`; never
 * `'local'`); the others are counted in `skipped`. One transaction, one write of the file, one audit line «Ήρθαν 14 αλλαγές
 * από το 3ο Γραφείο (2 δεν μπήκαν).» (source `auto`, not undoable). The main desk journals the rows again with the desk they
 * came from; another desk does not. `notify` runs once after a good apply (main sends the renderer event). With no desks, or
 * no rows that may go in, nothing is written, unless `opts.inTx` asks for a write of its own (L3.3b: positions only; then no
 * audit line and no event). A thrown error leaves the database and the memory as they were.
 */
export function applyRemote(
  store: Store,
  rows: readonly DeskChangeRow[],
  origin: Origin,
  org: OrgFile,
  notify?: () => void,
  opts?: RemoteOpts,
): RemoteResult {
  const line = (n: number, skipped: number): string =>
    `${plural(n, 'Ήρθε', 'Ήρθαν')} ${n} ${plural(n, 'αλλαγή', 'αλλαγές')} από το ${origin.name}${skipped ? ` (${skipped} δεν μπήκαν)` : ''}.`;
  return run(store, rows, { org, origin, journal: 'main', line, notify, opts });
}

/**
 * The own rows a fresh full database does not have, put on top of it AS OWN changes: the same checks (this desk must own the
 * areas), journaled again with the own desk and new numbers. Pick the rows with `ownRowsSince`.
 */
export function replayOwn(store: Store, rows: readonly ChangeRow[], org: OrgFile, notify?: () => void): RemoteResult {
  const own = { desk: selfDesk(org), name: '' };
  const line = (n: number): string =>
    `${plural(n, 'Ξαναμπήκε', 'Ξαναμπήκαν')} ${n} ${plural(n, 'δική σου αλλαγή', 'δικές σου αλλαγές')}.`;
  return run(store, rows, { org, origin: own, journal: 'always', line, notify });
}
