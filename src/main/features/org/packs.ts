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
import path from 'path';
import { childById, mainOnly, type ChildOffice, type OrgFile, type PackMeta } from '../../../core/org';
import { safeId } from './orgDisk';
import {
  checkFull,
  prepareChanges,
  prepareFull,
  putChild,
  type Apply,
  type ApplyJob,
  type Prepared,
  type TakeEnv,
  type TakeResult,
} from './copyTake';
import type { ApplyResult } from '../../shared/db/applyChanges';
import { readAnyPack, type ParsedPack } from './packWire';
import { takePics } from './packPics';
import { queueTaken, withRelay } from './relayTake';

export { makeChangePack, makePack, readAnyPack, readPack } from './packWire';
export type { Apply, ApplyJob, TakeEnv, TakeResult } from './copyTake';

const withChild = putChild;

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

/** A prepared take, with the parsed package (its relay and tree, L5.3) and the child it is from. */
interface Taking {
  r: Prepared;
  pack?: Extract<ParsedPack, { ok: true }>;
  childId?: string;
}

function prepare(env: TakeEnv, org: OrgFile, bytes: Uint8Array, fileName: string): Taking {
  const gate = mainOnly(org, 'παίρνει πακέτα από τα γραφεία κάτω από αυτό'); // L3.1a: one gate for every way a package is taken
  if (gate) return { r: { done: { ok: false, error: gate } } };
  const p = readAnyPack(bytes);
  if (!p.ok) return { r: { done: p } };
  const r = resolve(env, org, p.meta);
  if ('error' in r) return { r: { done: { ok: false, error: r.error } } };
  const dir = path.join(env.dataDir, 'orgs', r.child.id);
  const prep = p.rows
    ? prepareChanges(r.org, r.child, p.meta, p.rows, dir, fileName)
    : prepareFull(env, r.org, r.child, p.meta, p.db, dir, fileName);
  return { r: prep, pack: p, childId: r.child.id };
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
  applySync?: (job: ApplyJob) => ApplyResult,
): TakeResult {
  const { r } = prepare(env, org, bytes, fileName); // the relay of a package needs the worker: `takePackAsync`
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

/**
 * Like `takePack`; the rows of a package of changes are put into the copy by `apply` (the worker job `applyChanges`). L5.3: a
 * taken package of changes waits in the queue for the office above, and the tree and relay items inside it are taken too
 * (`withRelay`).
 */
export async function takePackAsync(
  env: TakeEnv,
  org: OrgFile,
  bytes: Uint8Array,
  fileName: string,
  apply: Apply,
): Promise<TakeResult> {
  const t = prepare(env, org, bytes, fileName);
  let done: TakeResult;
  if ('done' in t.r) done = t.r.done;
  else {
    try {
      done = t.r.finish(await apply(t.r.job));
    } catch (e) {
      done = t.r.finish(e instanceof Error ? e.message : String(e));
    }
  }
  if (done.ok && t.pack && t.childId) {
    done = await checkFull(env, done, t.childId, t.pack.meta);
    if (!done.ok) return done;
    takePics(env.dataDir, t.childId, t.pack.pics); // also of an older copy: a picture is named by its content
    if (done.status === 'new') queueTaken(env, done.org, t.childId, t.pack.meta, t.pack.rows);
    if (t.pack.relay.length || t.pack.sums.length || t.pack.meta.tree)
      done = await withRelay(env, done, t.childId, t.pack, fileName, apply);
  }
  return withOrdersDone(env, org, done);
}
