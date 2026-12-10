// Packages `.gil`: make, read and put into `data/orgs/<id>/`.
//
// Purpose: `makePack` (gzip of JSON `{meta, db: base64}`), `readPack`, `takePack` (checks, then writes the copy).
// Does NOT: open dialogs or folders (ipc.ts, shared.ts), flush the database (the caller does) or open a copy
//   (shared/db/mirror.ts). `takePack` never touches `data/ilh.db`.
// Owner layer: main (architecture), `features/org`. Takes the data folder and a `validate` function as arguments.
// Rebind: `meta.invite` names a child with no copy yet = the same office under the id we gave it; never one that has a copy.
// Why: a package comes from another PC and can be junk, old, for another office or from a newer app. The copy is
//   written to a `.tmp` file first, checked, then renamed over `ilh.db`; the copy it replaces stays as `ilh.prev.db`.
//   Same or older `at` than the copy we have = ignored, so the same package twice changes nothing.
// Covering test: test/levels-pack.test.ts.
import fs from 'fs';
import path from 'path';
import { gunzipSync, gzipSync } from 'zlib';
import { childById, readPackMeta, type OrgFile, type PackMeta } from '../../../core/org';
import { copyDurable, writeDurable } from '../../files';
import { safeId } from './orgDisk';

/** The newest database version this app can read (`SCHEMA_VERSION`; main passes it, a test may pass another). */
export interface TakeEnv {
  dataDir: string;
  schema: number;
  /** `null` = the file is a good database, else the reason. */
  validate: (file: string) => string | null;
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

/** The result of taking one package: the org file to save (changed only for status `new`). */
export type TakeResult = { ok: true; status: 'new' | 'old'; org: OrgFile; text: string } | { ok: false; error: string };

/** Checks a package against this office and, when it is new, writes the copy. Returns the org file; the caller saves it. */
export function takePack(env: TakeEnv, org: OrgFile, bytes: Uint8Array, fileName: string): TakeResult {
  const p = readPack(bytes);
  if (!p.ok) return p;
  const { meta } = p;
  if (meta.to.id !== org.self.id) return { ok: false, error: 'Αυτό το πακέτο είναι για άλλο γραφείο.' };
  let child = childById(org, meta.from.id);
  // the first package of an office that opened an invitation: it still has the id we gave it, so it becomes the real id
  const waiting = !child && meta.invite ? childById(org, meta.invite) : undefined;
  if (waiting && !waiting.last) {
    child = { id: meta.from.id, level: meta.from.level, name: meta.from.name || waiting.name };
    const rebound = child;
    org = { ...org, children: org.children.map((c) => (c === waiting ? rebound : c)) };
  }
  if (!child || !safeId(child.id)) {
    return { ok: false, error: 'Αυτό το πακέτο είναι από γραφείο που δεν είναι κάτω από εσένα.' };
  }
  if (meta.schema > env.schema) return { ok: false, error: 'Ενημέρωσε την εφαρμογή για να διαβάσεις αυτό το πακέτο.' };
  if (child.last && meta.at <= child.last.at) {
    return {
      ok: true,
      status: 'old',
      org,
      text: `Το πακέτο του «${child.name}» δεν είναι νεότερο από αυτό που έχεις.`,
    };
  }
  const dir = path.join(env.dataDir, 'orgs', child.id);
  const live = path.join(dir, 'ilh.db');
  const tmp = path.join(dir, 'ilh.in.db');
  fs.mkdirSync(dir, { recursive: true });
  try {
    writeDurable(tmp, p.db);
    const bad = env.validate(tmp);
    if (bad) return { ok: false, error: 'Το πακέτο δεν έχει καλή βάση: ' + bad };
    if (fs.existsSync(live)) copyDurable(live, path.join(dir, 'ilh.prev.db'));
    fs.renameSync(tmp, live);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
  const next: OrgFile = {
    ...org,
    children: org.children.map((c) => (c.id === child.id ? { ...c, last: { at: meta.at, file: fileName } } : c)),
  };
  return { ok: true, status: 'new', org: next, text: `Το πακέτο του «${child.name}» διαβάστηκε.` };
}
