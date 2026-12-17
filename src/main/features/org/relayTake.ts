// The office above takes what a middle office passed up: its tree and the packages of the offices further below (L5.3).
//
// Purpose: `withRelay` (after the package of a child was taken: the tree replaces the `below` entries of that child, each relay
//   item goes into the copy of its office, L6.4: `takeSumsOf` keeps the numbers of an office with no app), `queueTaken` (a taken package of changes waits for the office above, or a full
//   one empties that queue).
// Does NOT: read package bytes (packWire.ts), write orders, answers or analyses for offices below (they are not children), or
//   run on a desk that is not the main one (`prepare` in packs.ts gates before it is called).
// Owner layer: main (architecture), `features/org`.
// Why: an item is applied with the SAME code as a child's package (`prepareChanges` / `prepareFull`, the worker `applyChanges`,
//   `ilh.prev.db`); only the record differs (`below`, `putBelow`) and `meta.to` is not this office. An item is accepted only
//   from an office in the tree of the child that carried it, never for this office or a direct child. A hole = `needFull` on
//   the `below` entry; the answer then says 'full'. When this office has a parent the items go into its own queue, so the
//   chain works at any depth.
// Covering test: test/levels-relay.test.ts.
import path from 'path';
import {
  acceptFrom,
  applyTree,
  childById,
  type ChangeRow,
  type OrgFile,
  type PackMeta,
  type TakeFacts,
} from '../../../core/org';
import { readSumsFile, writeSumsFile } from '../../shared/facts/sums';
import { prepareChanges, prepareFull, putBelow, type ApplyJob, type TakeEnv, type TakeResult } from './copyTake';
import type { ParsedPack, RelayItem, SumsItem } from './packWire';
import { queueChanges, queueClear } from './relayUp';
import { safeId } from './orgDisk';

/** A package of the office `id` was taken (`new`): changes wait in the queue for the office above, a full package empties it. Only with an office above that takes relays. */
export function queueTaken(
  env: TakeEnv,
  org: OrgFile,
  id: string,
  meta: PackMeta,
  rows: readonly ChangeRow[] | undefined,
): void {
  if (!org.parent || !org.relayOn) return;
  if (rows) queueChanges(env.dataDir, id, meta, rows);
  else queueClear(env.dataDir, id);
}

/** What the items did: the new org file and the numbers for the line of the take. */
interface Done {
  org: OrgFile;
  offices: number;
  full: number;
  changed: boolean;
}

/** One item into the copy of its office. A refused item (not in the tree, newer app, bad copy) changes nothing. */
async function takeItem(
  env: TakeEnv,
  org: OrgFile,
  viaId: string,
  item: RelayItem,
  fileName: string,
  apply: (job: ApplyJob) => Promise<string | null>,
): Promise<{ org: OrgFile; res: TakeResult | null }> {
  const b = acceptFrom(org, viaId, item.meta.from.id);
  if (!b || !safeId(b.id) || item.meta.schema > env.schema) {
    console.error('org: το γραφείο', item.meta.from.id, 'δεν είναι στο δέντρο του', viaId);
    return { org, res: null };
  }
  const dir = path.join(env.dataDir, 'orgs', b.id);
  const prep = item.rows
    ? prepareChanges(org, b, item.meta, item.rows, dir, fileName, putBelow)
    : prepareFull(env, org, b, item.meta, item.db, dir, fileName, putBelow);
  let res: TakeResult;
  if ('done' in prep) res = prep.done;
  else {
    try {
      res = prep.finish(await apply(prep.job));
    } catch (e) {
      res = prep.finish(e instanceof Error ? e.message : String(e));
    }
  }
  if (!res.ok) {
    console.error('org: μεταφορά', res.error);
    return { org, res };
  }
  if (res.status === 'new') queueTaken(env, res.org, b.id, item.meta, item.rows);
  return { org: res.org, res };
}

async function takeItems(
  env: TakeEnv,
  start: OrgFile,
  viaId: string,
  items: readonly RelayItem[],
  fileName: string,
  apply: (job: ApplyJob) => Promise<string | null>,
): Promise<Done> {
  let org = start;
  let offices = 0;
  let full = 0;
  for (const item of items) {
    const r = await takeItem(env, org, viaId, item, fileName, apply);
    org = r.org;
    if (r.res?.ok && r.res.status === 'new') {
      offices++;
      if (!item.rows) full++;
    }
  }
  return { org, offices, full, changed: org !== start };
}

/** What `takeSumsOf` did: the org file, how many offices got new numbers, and the ids it refused. */
interface SumsTaken {
  org: OrgFile;
  changed: number;
  ignored: string[];
}

/**
 * L6.4: the numbers of the offices with no app that came in a package of the child `viaId`. Each must be a `below` entry of
 * that child's tree WITH `noApp` (else it is ignored: a copy office never has its numbers set this way). The file `sums.json`
 * is written only when it differs from what is there, and never over a newer one (`at`); the entry then gets
 * `last = { at, file, form: true }`. A disk error is logged and the package is still taken. Never throws.
 */
export function takeSumsOf(dataDir: string, start: OrgFile, viaId: string, sums: readonly SumsItem[]): SumsTaken {
  let org = start;
  let changed = 0;
  const ignored: string[] = [];
  for (const { id, file } of sums) {
    const b = acceptFrom(org, viaId, id);
    if (!b?.noApp || !safeId(id)) {
      ignored.push(id);
      continue;
    }
    try {
      const had = readSumsFile(dataDir, id);
      if (had && (had.at > file.at || JSON.stringify(had) === JSON.stringify(file))) continue;
      writeSumsFile(dataDir, id, file);
      const last = { at: file.at, file: file.file, form: true as const };
      org = { ...org, below: (org.below ?? []).map((x) => (x.id === id ? { ...x, last } : x)) };
      changed++;
    } catch (e) {
      console.error('org: νούμερα', id, e);
    }
  }
  return { org, changed, ignored };
}

/**
 * After the package of the child `viaId` was taken (`res` is a good result): its tree replaces the `below` entries of that child
 * (not when this package is older than the one the copy already holds), then its relay items are taken in order. The result is
 * `new` when something went in, and its facts say how many offices.
 */
export async function withRelay(
  env: TakeEnv,
  res: Extract<TakeResult, { ok: true }>,
  viaId: string,
  pack: Extract<ParsedPack, { ok: true }>,
  fileName: string,
  apply: (job: ApplyJob) => Promise<string | null>,
): Promise<TakeResult> {
  let org = res.org;
  const last = childById(org, viaId)?.last;
  if (pack.meta.tree && !(last && pack.meta.at < last.at)) {
    const t = applyTree(org, viaId, pack.meta.tree);
    for (const id of t.ignored) console.error('org: αγνοήθηκε στο δέντρο του', viaId, id);
    org = t.org;
  }
  const d = await takeItems(env, org, viaId, pack.relay, fileName, apply);
  const s = takeSumsOf(env.dataDir, d.org, viaId, pack.sums);
  for (const id of s.ignored) console.error('org: νούμερα που αγνοήθηκαν από', viaId, id);
  const changed = org !== res.org || d.changed || s.changed > 0;
  if (!changed) return res;
  const relayFacts = res.facts && d.offices ? { relay: { offices: d.offices, full: d.full } } : {};
  const sumsFacts = res.facts && s.changed ? { sums: s.changed } : {};
  const facts: TakeFacts | undefined = res.facts ? { ...res.facts, ...relayFacts, ...sumsFacts } : res.facts;
  return { ...res, org: s.org, status: d.offices || s.changed ? 'new' : res.status, ...(facts && { facts }) };
}
