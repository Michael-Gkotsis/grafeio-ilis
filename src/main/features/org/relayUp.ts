// The relay queue and the relay items of a package for the office above (L5.3).
//
// Purpose: `queueChanges` / `queueClear` / `queuePrune` (the files `data/orgs/<id>/up/<base>_<to>_<from>.gil`: the packages of
//   changes of an office below that this office took and the office above has not confirmed), `buildRelay` (the items one
//   package carries, and the positions put in it).
// Does NOT: take a package (relayTake.ts, packs.ts), write the package file (service.ts), read an answer (receipts.ts) or run
//   on a desk that is not the main one (the callers are behind `mainOnly`).
// Owner layer: main (architecture), `features/org`. Takes the data folder as an argument so a test can use a temp one.
// Why: a middle office passes on the packages of the offices below it. A package of changes is kept as it came (small); a
//   FULL package is never kept: the next item is built from the copy, which is newer anyway. More than 30 files or 8 MB for
//   one office = the queue is dropped and a full item goes next time. Nothing is kept before the office above answered once
//   with `below` (`relayOn`); until it answers at all, each package has a full item of every office below (`relayMode`).
//   The queue is never sent on the USB copy (`data/orgs` is not in it).
// Covering test: test/levels-relay.test.ts.
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  relayMode,
  relayPlan,
  type ChangeRow,
  type ChangeSeq,
  type ChildOffice,
  type OrgFile,
  type PackMeta,
  type Queued,
  type Seq,
} from '../../../core/org';
import { writeDurable } from '../../files';
import { itemBytes, readAnyPack, type RelayItem, type SumsItem } from './packWire';
import { sumsOut } from './sumsUp';

export { picsOut } from './packPics';
import { safeId } from './orgDisk';

/** The most files and bytes the queue of one office may hold. */
export const QUEUE_FILES = 30;
export const QUEUE_BYTES = 8 * 1024 * 1024;

const upDir = (dataDir: string, id: string): string => path.join(dataDir, 'orgs', id, 'up');
/** A series name as a file-name part (a `base` comes from another PC and may hold any letter). */
const baseKey = (base: string): string => crypto.createHash('sha1').update(base).digest('hex').slice(0, 12);
const pad = (n: number): string => String(n).padStart(10, '0');
const NAME = /^([0-9a-f]{12})_(\d{10})_(\d{10})\.gil$/;

interface Entry extends Queued {
  file: string;
  key: string;
}

/** The queue files of one office (all series), by `to`. Never throws: a folder that is not there is an empty queue. */
function entries(dataDir: string, id: string): { file: string; key: string; from: number; to: number }[] {
  const dir = upDir(dataDir, id);
  try {
    return fs
      .readdirSync(dir)
      .flatMap((n) => {
        const m = NAME.exec(n);
        return m ? [{ file: path.join(dir, n), key: m[1], to: Number(m[2]), from: Number(m[3]) }] : [];
      })
      .sort((a, b) => a.to - b.to);
  } catch {
    return [];
  }
}

/** Deletes the queue files that match `drop`. A file that cannot be deleted is only logged. */
function remove(list: readonly { file: string }[]): void {
  for (const e of list) {
    try {
      fs.rmSync(e.file, { force: true });
    } catch (err) {
      console.error('org: ουρά', err);
    }
  }
}

/** Empties the queue of an office (a full package came: the next item is built from the copy). */
export const queueClear = (dataDir: string, id: string): void => remove(entries(dataDir, id));

/** The office above confirmed the position `seq` of the office `id`: the queue files of that series up to it go. */
export const queuePrune = (dataDir: string, id: string, seq: Seq): void =>
  remove(entries(dataDir, id).filter((e) => e.key === baseKey(seq.base) && e.to <= seq.n));

/**
 * Keeps a package of changes of the office `id` for the office above. Files of another series go (the office was restored); more
 * than `QUEUE_FILES` files or `QUEUE_BYTES` for the office = the whole queue goes. Never throws.
 */
export function queueChanges(dataDir: string, id: string, meta: PackMeta, rows: readonly ChangeRow[]): void {
  const seq = meta.seq as ChangeSeq | undefined;
  if (!seq || !('from' in seq) || !safeId(id)) return;
  try {
    const dir = upDir(dataDir, id);
    fs.mkdirSync(dir, { recursive: true });
    const { tree: _t, ...own } = meta;
    const key = baseKey(seq.base);
    remove(entries(dataDir, id).filter((e) => e.key !== key));
    writeDurable(
      path.join(dir, `${key}_${pad(seq.to)}_${pad(seq.from)}.gil`),
      itemBytes({ meta: own, rows: [...rows] }),
    );
    const now = entries(dataDir, id);
    const bytes = now.reduce((n, e) => n + (fs.statSync(e.file, { throwIfNoEntry: false })?.size ?? 0), 0);
    if (now.length > QUEUE_FILES || bytes > QUEUE_BYTES) remove(now);
  } catch (e) {
    console.error('org: ουρά', e);
  }
}

/** What one package carries for the offices of the subtree: the items, and the position put in it for each office. */
export interface RelayOut {
  items: RelayItem[];
  sent: Record<string, Seq>;
  /** L6.4: the numbers of the offices with no app below (no position: they go in every package). */
  sums: SumsItem[];
}

/** A full item built from the copy of an office, with the position it stands at; null when there is no copy. */
function fullItem(
  dataDir: string,
  org: OrgFile,
  t: Pick<ChildOffice, 'id' | 'level' | 'name' | 'tier' | 'last' | 'check'> & { seq: Seq },
  at: string,
  schema: number,
  appVersion: string,
): RelayItem | null {
  const file = path.join(dataDir, 'orgs', t.id, 'ilh.db');
  // a copy that differs from its office is not passed on as a whole: the full package that repairs it comes first
  if (!fs.existsSync(file) || t.check?.state === 'differ') return null;
  // the mark of the office itself (never one made from this copy), so the office above compares with the origin
  const print = t.check?.mark?.n === t.seq.n ? t.check.mark : undefined;
  const from = { id: t.id, level: t.level, name: t.name, ...(t.tier !== undefined && { tier: t.tier }) };
  return {
    meta: { v: 1, from, to: org.self, at: t.last?.at ?? at, schema, appVersion, seq: t.seq, ...(print && { print }) },
    db: fs.readFileSync(file),
  };
}

/** The queued items of one office in the order `take` says; null when a file cannot be read (then a full item goes). */
function queuedItems(list: readonly Entry[], take: readonly number[]): RelayItem[] | null {
  const out: RelayItem[] = [];
  for (const i of take) {
    try {
      const p = readAnyPack(fs.readFileSync(list[i].file));
      if (!p.ok) return null;
      out.push(p.rows ? { meta: p.meta, rows: p.rows } : { meta: p.meta, db: p.db });
    } catch {
      return null;
    }
  }
  return out;
}

/** The items of one office by `relayPlan` (nothing, the queued files, or a full item from the copy). */
function plannedItems(
  dataDir: string,
  org: OrgFile,
  t: Parameters<typeof fullItem>[2],
  at: string,
  schema: number,
  appVersion: string,
): RelayItem[] {
  const list: Entry[] = entries(dataDir, t.id)
    .map((e) => ({ ...e, base: t.seq.base }))
    .filter((e) => e.key === baseKey(t.seq.base));
  const have = org.relay?.[t.id];
  const plan = relayPlan(t.seq, have?.ack, have?.sent, list);
  if (plan.kind === 'none') return [];
  const items = plan.kind === 'items' ? queuedItems(list, plan.take) : null;
  const made = items ?? [fullItem(dataDir, org, t, at, schema, appVersion)];
  return made.flatMap((i) => (i ? [i] : []));
}

/**
 * The relay of the package this office writes now: for each office of its subtree (children, then `below`) with a position,
 * `relayPlan` says nothing, the queued items, or a full item (an office with no app has none: its numbers are `sums`, L6.4).
 * In `relayMode` 'first' every copy goes as a full item and no position is noted as sent, so it goes again in the next
 * package; in 'off' there are no items. Never throws.
 */
export function buildRelay(dataDir: string, org: OrgFile, at: string, schema: number, appVersion: string): RelayOut {
  const out: RelayOut = { items: [], sent: {}, sums: sumsOut(dataDir, org) };
  const mode = relayMode(org);
  if (mode === 'off') return out;
  for (const t of [...org.children, ...(org.below ?? [])]) {
    if (t.noApp || !t.seq || !safeId(t.id)) continue;
    const office = { ...t, seq: t.seq };
    if (mode === 'first') {
      const item = fullItem(dataDir, org, office, at, schema, appVersion);
      if (item) out.items.push(item);
      continue;
    }
    const good = plannedItems(dataDir, org, office, at, schema, appVersion);
    if (!good.length) continue;
    out.items.push(...good);
    out.sent[t.id] = t.seq;
  }
  return out;
}

/** The org file with the positions of a package written (`relay[id].sent`). The same object when nothing was sent. */
export function withSent(org: OrgFile, sent: Record<string, Seq>): OrgFile {
  const ids = Object.keys(sent);
  if (!ids.length) return org;
  const relay = { ...org.relay };
  for (const id of ids) relay[id] = { ...relay[id], sent: sent[id] };
  return { ...org, relay };
}
