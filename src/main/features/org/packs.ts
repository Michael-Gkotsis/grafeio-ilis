// Packages `.gil`: make, read and put into `data/orgs/<id>/`.
//
// Purpose: `makePack` (gzip of JSON `{meta, db: base64}`), `readPack`, `takePack` (checks, then writes the copy); L2.6:
//   `makeChangePack` / `readAnyPack` (a package of changes: `{meta, rows}`, no `db`), `takePackAsync` (the rows go into the
//   copy in the worker).
// Does NOT: open dialogs or folders (ipc.ts, shared.ts), flush the database (the caller does) or open a copy
//   (shared/db/mirror.ts). `takePack` never touches `data/ilh.db`.
// Owner layer: main (architecture), `features/org`. Takes the data folder and a `validate` function as arguments.
// Rebind: `meta.invite` names a child with no copy yet = the same office under the id we gave it; never one that has a copy.
// Why: a package comes from another PC and can be junk, old, for another office or from a newer app. The copy is
//   written to a `.tmp` file first, checked, then renamed over `ilh.db`; the copy it replaces stays as `ilh.prev.db`.
//   A full package with no position (`meta.seq`, an older company app) keeps the Phase 1 rule: the same or an older `at` than
//   the copy we have is ignored. With a position nothing reads a clock (core/org/changes.ts). A package of changes is
//   applied to a COPY of the copy in the worker (`applyChanges`), never to `data/ilh.db`; the old copy stays as `ilh.prev.db`.
// Covering test: test/levels-pack.test.ts.
import fs from 'fs';
import path from 'path';
import { gunzipSync, gzipSync } from 'zlib';
import {
  childById,
  mainOnly,
  readPackMeta,
  takeFullPlan,
  takePlan,
  type ChangeRow,
  type ChangeSeq,
  type ChildOffice,
  type OrgFile,
  type PackMeta,
  type Seq,
  type TakeFacts,
} from '../../../core/org';
import { copyDurable, writeDurable } from '../../files';
import { safeId } from './orgDisk';

/** The newest database version this app can read (`SCHEMA_VERSION`; main passes it, a test may pass another). */
export interface TakeEnv {
  dataDir: string;
  schema: number;
  /** `null` = the file is a good database, else the reason. */
  validate: (file: string) => string | null;
  /** L3.5a: the ids of the orders a copy file says it did (the worker job `ordersDone`); without it `ordersDone` of a child stays as it was. */
  doneOf?: (file: string) => Promise<{ ids: string[]; bad: { id: string; why: string }[] }>;
}

/** The bytes of a package file. */
export const makePack = (meta: PackMeta, db: Uint8Array): Buffer =>
  gzipSync(JSON.stringify({ meta, db: Buffer.from(db).toString('base64') }));

/** A package from its bytes, or the Greek reason it cannot be read. */
export function readPack(bytes: Uint8Array): { ok: true; meta: PackMeta; db: Buffer } | { ok: false; error: string } {
  const bad = { ok: false as const, error: 'Το αρχείο δεν είναι πακέτο του Γραφείου Λοχία.' };
  try {
    const json: unknown = JSON.parse(gunzipSync(bytes).toString('utf8'));
    const o = json as { meta?: unknown; db?: unknown };
    const meta = readPackMeta(o?.meta);
    if (!meta || typeof o.db !== 'string' || !o.db) return bad;
    return { ok: true, meta, db: Buffer.from(o.db, 'base64') };
  } catch {
    return bad;
  }
}

/** The rows of a package of changes as the file keeps them: `[n, table, key, JSON text | null]`. Office and desk are in the meta. */
type WireRow = [number, string, string, string | null];

/**
 * The bytes of a package of changes: `{ meta, rows }` and NO `db`. `meta` must have `kind: 'changes'` and `seq`. An older app
 * reads it as «not a package» (`readPack` needs `db`); the sender never gives it to an office that has not answered with
 * the new app (core/org/changes.ts `sendPlan`).
 */
export const makeChangePack = (meta: PackMeta, rows: readonly ChangeRow[]): Buffer =>
  gzipSync(JSON.stringify({ meta, rows: rows.map((r): WireRow => [r.n, r.tbl, r.key, r.data]) }));

/** A package of either kind from its bytes, or the Greek reason it cannot be read. */
export function readAnyPack(
  bytes: Uint8Array,
): { ok: true; meta: PackMeta; db: Buffer; rows?: undefined } | { ok: true; meta: PackMeta; rows: ChangeRow[]; db?: undefined } | { ok: false; error: string } {
  const full = readPack(bytes);
  if (full.ok) return full;
  const bad = { ok: false as const, error: full.error };
  try {
    const o = JSON.parse(gunzipSync(bytes).toString('utf8')) as { meta?: unknown; rows?: unknown };
    const meta = readPackMeta(o?.meta);
    if (!meta || meta.kind !== 'changes' || !Array.isArray(o.rows)) return bad;
    const rows: ChangeRow[] = [];
    for (const r of o.rows as unknown[]) {
      if (!Array.isArray(r) || typeof r[0] !== 'number' || typeof r[1] !== 'string' || typeof r[2] !== 'string') return bad;
      if (r[3] !== null && typeof r[3] !== 'string') return bad;
      rows.push({ n: r[0], tbl: r[1], key: r[2], data: r[3] });
    }
    return { ok: true, meta, rows };
  } catch {
    return bad;
  }
}

/** The result of taking one package: the org file to save (changed for status `new`, and for `old` when a full package is needed). */
export type TakeResult =
  | { ok: true; status: 'new' | 'old'; org: OrgFile; text: string; facts?: TakeFacts }
  | { ok: false; error: string };

/** What the worker does with a copy: the file and the rows to put into it. */
export interface ApplyJob {
  live: string;
  rows: ChangeRow[];
}

type Prepared = { done: TakeResult } | { job: ApplyJob; finish: (error: string | null) => TakeResult };

const isChangeSeq = (s: Seq | ChangeSeq | undefined): s is ChangeSeq => !!s && 'from' in s;
const withChild = (org: OrgFile, id: string, f: (c: ChildOffice) => ChildOffice): OrgFile => ({
  ...org,
  children: org.children.map((c) => (c.id === id ? f(c) : c)),
});
const noSeq = (c: ChildOffice): ChildOffice => {
  const { seq: _s, needFull: _n, ...rest } = c;
  return rest;
};

/** The checks both kinds share: for this office, from a child (an invitation may rebind it), not from a newer app. */
function resolve(env: TakeEnv, org: OrgFile, meta: PackMeta): { org: OrgFile; child: ChildOffice } | { error: string } {
  if (meta.to.id !== org.self.id) return { error: 'Αυτό το πακέτο είναι για άλλο γραφείο.' };
  let child = childById(org, meta.from.id);
  // the first package of an office that opened an invitation: it still has the id we gave it, so it becomes the real id
  const waiting = !child && meta.invite ? childById(org, meta.invite) : undefined;
  if (waiting && !waiting.last) {
    child = {
      id: meta.from.id,
      level: meta.from.level,
      name: meta.from.name || waiting.name,
      ...(meta.from.tier !== undefined && { tier: meta.from.tier }),
    };
    const rebound = child;
    org = { ...org, children: org.children.map((c) => (c === waiting ? rebound : c)) };
  }
  if (!child || !safeId(child.id)) return { error: 'Αυτό το πακέτο είναι από γραφείο που δεν είναι κάτω από εσένα.' };
  if (meta.schema > env.schema) return { error: 'Ενημέρωσε την εφαρμογή για να διαβάσεις αυτό το πακέτο.' };
  return { org, child };
}

const seen = (child: ChildOffice, org: OrgFile, text: string, kind: 'seen' | 'needFull' = 'seen'): Prepared => ({
  done: {
    ok: true,
    status: 'old',
    org,
    text: text.replace('{name}', child.name),
    facts: { kind, office: child.name, ...(child.last && { copyAt: child.last.at }) },
  },
});

/** A package of changes: apply (a job for the worker), already had, or a full package is needed. */
function prepareChanges(org: OrgFile, child: ChildOffice, meta: PackMeta, rows: ChangeRow[], dir: string, fileName: string): Prepared {
  const got = meta.seq;
  if (!isChangeSeq(got) || rows.length !== got.to - got.from + 1)
    return { done: { ok: false, error: 'Το πακέτο αλλαγών δεν είναι σωστό.' } };
  const live = path.join(dir, 'ilh.db');
  const what = fs.existsSync(live) ? takePlan(child.seq, got) : 'needFull';
  if (what === 'old') return seen(child, org, 'Το πακέτο του «{name}» το έχεις ήδη.');
  if (what === 'needFull') {
    const next = withChild(org, child.id, (c) => ({ ...c, needFull: true }));
    return seen(child, next, 'Χρειάζεται πλήρες πακέτο από «{name}».', 'needFull');
  }
  const have = child.seq?.n ?? 0;
  const take = rows.filter((r) => r.n > have);
  return {
    job: { live, rows: take },
    finish: (error) => {
      if (error) return { ok: false, error: 'Οι αλλαγές δεν μπήκαν στο αντίγραφο: ' + error };
      const next = withChild(org, child.id, (c) => {
        const { needFull: _n, ...rest } = c;
        return { ...rest, seq: { base: got.base, n: got.to }, last: { at: meta.at, file: fileName, rows: take.length } };
      });
      const text = `Οι αλλαγές του «${child.name}» διαβάστηκαν (${take.length} αλλαγές).`;
      return { ok: true, status: 'new', org: next, text, facts: { kind: 'changes', office: child.name, rows: take.length, at: meta.at } };
    },
  };
}

/** A full package: written over the copy, unless it came before. */
function prepareFull(env: TakeEnv, org: OrgFile, child: ChildOffice, meta: PackMeta, db: Buffer, dir: string, fileName: string): Prepared {
  if (meta.seq && !isChangeSeq(meta.seq)) {
    if (takeFullPlan(child.seq, meta.seq) === 'old') return seen(child, org, 'Το πακέτο του «{name}» το έχεις ήδη.');
  } else if (child.last && meta.at <= child.last.at) {
    return seen(child, org, 'Το πακέτο του «{name}» δεν είναι νεότερο από αυτό που έχεις.');
  }
  const live = path.join(dir, 'ilh.db');
  const tmp = path.join(dir, 'ilh.in.db');
  fs.mkdirSync(dir, { recursive: true });
  try {
    writeDurable(tmp, db);
    const bad = env.validate(tmp);
    if (bad) return { done: { ok: false, error: 'Το πακέτο δεν έχει καλή βάση: ' + bad } };
    if (fs.existsSync(live)) copyDurable(live, path.join(dir, 'ilh.prev.db'));
    fs.renameSync(tmp, live);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
  // a full package with no position leaves the copy at an unknown place: the next package of changes asks for a full one
  const seq = meta.seq && !isChangeSeq(meta.seq) ? meta.seq : undefined;
  const next = withChild(org, child.id, (c) => ({
    ...noSeq(c),
    last: { at: meta.at, file: fileName, full: true as const },
    ...(seq && { seq }),
  }));
  const facts: TakeFacts = { kind: 'full', office: child.name, at: meta.at };
  return { done: { ok: true, status: 'new', org: next, text: `Το πακέτο του «${child.name}» διαβάστηκε.`, facts } };
}

function prepare(env: TakeEnv, org: OrgFile, bytes: Uint8Array, fileName: string): Prepared {
  const gate = mainOnly(org, 'παίρνει πακέτα από τα γραφεία κάτω από αυτό'); // L3.1a: one gate for every way a package is taken
  if (gate) return { done: { ok: false, error: gate } };
  const p = readAnyPack(bytes);
  if (!p.ok) return { done: p };
  const r = resolve(env, org, p.meta);
  if ('error' in r) return { done: { ok: false, error: r.error } };
  const dir = path.join(env.dataDir, 'orgs', r.child.id);
  return p.rows
    ? prepareChanges(r.org, r.child, p.meta, p.rows, dir, fileName)
    : prepareFull(env, r.org, r.child, p.meta, p.db, dir, fileName);
}

/**
 * Checks a package against this office and, when it is new, writes the copy. Returns the org file; the caller saves it.
 * A package of changes needs `applySync` (a test gives one; the app uses `takePackAsync`, which runs it in the worker).
 */
export function takePack(
  env: TakeEnv,
  org: OrgFile,
  bytes: Uint8Array,
  fileName: string,
  applySync?: (job: ApplyJob) => string | null,
): TakeResult {
  const r = prepare(env, org, bytes, fileName);
  if ('done' in r) return r.done;
  if (!applySync) return { ok: false, error: 'Αυτό το πακέτο αλλαγών θέλει ασύγχρονη ανάγνωση.' };
  return r.finish(applySync(r.job));
}

/**
 * L3.5a: after a package was taken (`status` new), the child whose copy changed gets `ordersDone` = what its copy says it did,
 * so the next answer to it carries only the orders it has not done. Needs `env.doneOf`; a failure to read leaves the list as it was.
 */
async function withOrdersDone(env: TakeEnv, before: OrgFile, r: TakeResult): Promise<TakeResult> {
  if (!r.ok || r.status !== 'new' || !env.doneOf) return r;
  let org = r.org;
  for (const c of r.org.children) {
    if (!c.last || before.children.find((b) => b.id === c.id)?.last === c.last) continue;
    try {
      const { ids, bad } = await env.doneOf(path.join(env.dataDir, 'orgs', c.id, 'ilh.db'));
      org = withChild(org, c.id, ({ ordersDone: _o, ordersBad: _b, ...rest }) => ({
        ...rest,
        ...(ids.length > 0 && { ordersDone: ids }),
        ...(bad.length > 0 && { ordersBad: bad }),
      }));
    } catch (e) {
      console.error('org: εντολές που έγιναν', e);
    }
  }
  return { ...r, org };
}

/** Like `takePack`; the rows of a package of changes are put into the copy by `apply` (the worker job `applyChanges`). */
export async function takePackAsync(
  env: TakeEnv,
  org: OrgFile,
  bytes: Uint8Array,
  fileName: string,
  apply: (job: ApplyJob) => Promise<string | null>,
): Promise<TakeResult> {
  const r = prepare(env, org, bytes, fileName);
  if ('done' in r) return withOrdersDone(env, org, r.done);
  let done: TakeResult;
  try {
    done = r.finish(await apply(r.job));
  } catch (e) {
    done = r.finish(e instanceof Error ? e.message : String(e));
  }
  return withOrdersDone(env, org, done);
}
