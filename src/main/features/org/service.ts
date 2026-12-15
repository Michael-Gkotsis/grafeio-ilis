// Writing and reading the packages of the office exchange, for a folder or a list of files.
//
// Purpose: `writePack` (a package into a folder), `packFilesIn`, `takeFiles` (the packages the user picked or a USB
//   holds), `pollFolder` (the shared folder: only packages addressed to this office, read ones move to `Διαβάστηκαν`).
// Does NOT: open dialogs (ipc.ts), flush the database, or decide when to poll (poll.ts).
// Owner layer: main (architecture), `features/org`. Takes `TakeEnv` and the org file; returns the new org file, the
//   caller saves it.
// Why: one rule for all three places (file, USB, shared folder): the checks are in `takePack`.
// Covering test: test/levels-pack.test.ts.
import fs from 'fs';
import path from 'path';
import { NAME_FIRST, type ChangeSeq, type OrgFile, type PackMeta, type Seq } from '../../../core/org';
import type { JournalRow } from '../../shared/db/journal';
import type { TakeLine } from '../../../shared/ipc/org';
import { writeDurable } from '../../files';
import { PACK_EXT, READ_DIR, freeName, packName } from './names';
import { makeChangePack, makePack, readAnyPack, takePack, takePackAsync, type ApplyJob, type TakeEnv } from './packs';

/** The package meta of this office for the office above (`at` = 'YYYY-MM-DDTHH:MM:SS'), or the Greek reason there is none. */
function metaFor(
  org: OrgFile,
  at: string,
  env: { schema: number; appVersion: string },
): { ok: true; meta: PackMeta } | { ok: false; error: string } {
  if (!org.parent) return { ok: false, error: 'Δεν έχεις γραφείο πάνω από εσένα. Άνοιξε πρώτα μια πρόσκληση.' };
  if (!org.self.name) return { ok: false, error: NAME_FIRST };
  return {
    ok: true,
    meta: {
      v: 1,
      from: org.self,
      to: org.parent,
      at,
      schema: env.schema,
      appVersion: env.appVersion,
      ...(org.inviteId && org.inviteId !== org.self.id && { invite: org.inviteId }),
    },
  };
}

/** Writes the bytes `bytesOf(meta)` into a free file name of `dir` (made if missing). */
function putPack(
  dir: string,
  org: OrgFile,
  at: string,
  meta: PackMeta,
  bytes: Buffer,
): { ok: true; file: string } | { ok: false; error: string } {
  try {
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(
      dir,
      freeName(packName(org.self.name, org.parent?.name || 'Γραφείο', at), (n) => fs.existsSync(path.join(dir, n))),
    );
    writeDurable(file, bytes);
    return { ok: true, file };
  } catch (e) {
    return {
      ok: false,
      error: 'Δεν γράφτηκε το πακέτο στο ' + dir + ': ' + (e instanceof Error ? e.message : String(e)),
    };
  }
}

/**
 * Writes a FULL package for the office above into `dir`. `seq` (L2.6) = the journal position of `db`, written in the meta
 * so the receiver can tell a package that came before without a clock.
 */
export function writePack(
  dir: string,
  org: OrgFile,
  db: Uint8Array,
  at: string,
  env: { schema: number; appVersion: string },
  seq?: Seq,
): { ok: true; file: string } | { ok: false; error: string } {
  const m = metaFor(org, at, env);
  if (!m.ok) return m;
  const meta: PackMeta = { ...m.meta, ...(seq && { seq }) };
  return putPack(dir, org, at, meta, makePack(meta, db));
}

/** Writes a package of CHANGES (rows `seq.from`..`seq.to`, nothing else) for the office above (L2.6). `schema` is the one of this app. */
export function writeChangePack(
  dir: string,
  org: OrgFile,
  rows: readonly JournalRow[],
  seq: ChangeSeq,
  desk: string,
  at: string,
  env: { schema: number; appVersion: string },
): { ok: true; file: string } | { ok: false; error: string } {
  const m = metaFor(org, at, env);
  if (!m.ok) return m;
  const meta: PackMeta = { ...m.meta, kind: 'changes', seq, desk };
  return putPack(dir, org, at, meta, makeChangePack(meta, rows));
}

/** The `.gil` files of a folder (full paths, by name); empty when the folder cannot be read. */
export function packFilesIn(dir: string): string[] {
  try {
    return fs
      .readdirSync(dir)
      .filter((n) => n.toLowerCase().endsWith(PACK_EXT))
      .sort()
      .map((n) => path.join(dir, n));
  } catch {
    return [];
  }
}

type Taker = (org: OrgFile, bytes: Uint8Array, name: string) => ReturnType<typeof takePack> | Promise<ReturnType<typeof takePack>>;

async function takeOne(take: Taker, org: OrgFile, file: string): Promise<{ org: OrgFile; line: TakeLine }> {
  const name = path.basename(file);
  try {
    const r = await take(org, fs.readFileSync(file), name);
    if (!r.ok) return { org, line: { file: name, status: 'refused', text: r.error } };
    return { org: r.org, line: { file: name, status: r.status, text: r.text } };
  } catch (e) {
    return {
      org,
      line: { file: name, status: 'refused', text: 'Δεν διαβάστηκε: ' + (e instanceof Error ? e.message : String(e)) },
    };
  }
}

/** The taker of the app: a package of changes goes into the copy through `apply` (the worker). */
const takerOf =
  (env: TakeEnv, apply: (job: ApplyJob) => Promise<string | null>): Taker =>
  (org, bytes, name) =>
    takePackAsync(env, org, bytes, name, apply);

/**
 * Takes the packages in the given files, one after the other. Every file gets a line. A package of changes is put into the
 * copy by `apply` (the worker job `applyChanges`); without `apply` it is refused.
 */
export async function takeFilesAsync(
  env: TakeEnv,
  org: OrgFile,
  files: string[],
  apply: (job: ApplyJob) => Promise<string | null>,
): Promise<{ org: OrgFile; lines: TakeLine[] }> {
  const lines: TakeLine[] = [];
  let now = org;
  for (const file of files) {
    const r = await takeOne(takerOf(env, apply), now, file);
    now = r.org;
    lines.push(r.line);
  }
  return { org: now, lines };
}

/** Takes the packages in the given files, one after the other (full packages; `applySync` for a package of changes). */
export function takeFiles(env: TakeEnv, org: OrgFile, files: string[]): { org: OrgFile; lines: TakeLine[] } {
  const lines: TakeLine[] = [];
  let now = org;
  for (const file of files) {
    const name = path.basename(file);
    let line: TakeLine;
    try {
      const r = takePack(env, now, fs.readFileSync(file), name);
      if (r.ok) now = r.org;
      line = r.ok ? { file: name, status: r.status, text: r.text } : { file: name, status: 'refused', text: r.error };
    } catch (e) {
      line = { file: name, status: 'refused', text: 'Δεν διαβάστηκε: ' + (e instanceof Error ? e.message : String(e)) };
    }
    lines.push(line);
  }
  return { org: now, lines };
}

/** Is the file a package addressed to this office? A file still being copied is «not yet». */
function isMine(file: string, selfId: string): boolean {
  try {
    const p = readAnyPack(fs.readFileSync(file));
    return p.ok && p.meta.to.id === selfId;
  } catch {
    return false;
  }
}

/** A package that was read moves into `Διαβάστηκαν` of its folder. */
function moveRead(folder: string, file: string, name: string): void {
  try {
    const done = path.join(folder, READ_DIR);
    fs.mkdirSync(done, { recursive: true });
    fs.renameSync(file, path.join(done, fs.existsSync(path.join(done, name)) ? Date.now() + ' ' + name : name));
  } catch (e) {
    console.error('org: Διαβάστηκαν', e);
  }
}

/**
 * The shared folder: packages addressed to this office are taken; one that was taken (new or not newer) moves into
 * `Διαβάστηκαν`. A package for another office stays; a refused one stays too (the user can update the app and try again).
 * A package of changes is put into the copy by `apply` (the worker job `applyChanges`).
 */
export async function pollFolderAsync(
  env: TakeEnv,
  org: OrgFile,
  folder: string,
  apply: (job: ApplyJob) => Promise<string | null>,
): Promise<{ org: OrgFile; lines: TakeLine[] }> {
  const lines: TakeLine[] = [];
  let now = org;
  for (const file of packFilesIn(folder)) {
    if (!isMine(file, now.self.id)) continue;
    const r = await takeOne(takerOf(env, apply), now, file);
    now = r.org;
    lines.push(r.line);
    if (r.line.status !== 'refused') moveRead(folder, file, r.line.file);
  }
  return { org: now, lines };
}

/** `pollFolderAsync` for full packages only (a package of changes is refused and stays in the folder). */
export function pollFolder(env: TakeEnv, org: OrgFile, folder: string): { org: OrgFile; lines: TakeLine[] } {
  const lines: TakeLine[] = [];
  let now = org;
  for (const file of packFilesIn(folder)) {
    if (!isMine(file, now.self.id)) continue;
    const r = takeFiles(env, now, [file]);
    now = r.org;
    lines.push(...r.lines);
    if (r.lines[0].status !== 'refused') moveRead(folder, file, r.lines[0].file);
  }
  return { org: now, lines };
}
