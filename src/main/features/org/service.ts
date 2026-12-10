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
import { NAME_FIRST, type OrgFile } from '../../../core/org';
import type { TakeLine } from '../../../shared/ipc/org';
import { writeDurable } from '../../files';
import { PACK_EXT, READ_DIR, freeName, packName } from './names';
import { makePack, readPack, takePack, type TakeEnv } from './packs';

/** Writes a package for the office above into `dir` (made if missing). `at` = 'YYYY-MM-DDTHH:MM:SS'. */
export function writePack(
  dir: string,
  org: OrgFile,
  db: Uint8Array,
  at: string,
  env: { schema: number; appVersion: string },
): { ok: true; file: string } | { ok: false; error: string } {
  if (!org.parent) return { ok: false, error: 'Δεν έχεις γραφείο πάνω από εσένα. Άνοιξε πρώτα μια πρόσκληση.' };
  if (!org.self.name) return { ok: false, error: NAME_FIRST };
  const meta = {
    v: 1 as const,
    from: org.self,
    to: org.parent,
    at,
    schema: env.schema,
    appVersion: env.appVersion,
    ...(org.inviteId && org.inviteId !== org.self.id && { invite: org.inviteId }),
  };
  try {
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(
      dir,
      freeName(packName(org.self.name, org.parent.name || 'Γραφείο', at), (n) => fs.existsSync(path.join(dir, n))),
    );
    writeDurable(file, makePack(meta, db));
    return { ok: true, file };
  } catch (e) {
    return {
      ok: false,
      error: 'Δεν γράφτηκε το πακέτο στο ' + dir + ': ' + (e instanceof Error ? e.message : String(e)),
    };
  }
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

function takeOne(env: TakeEnv, org: OrgFile, file: string): { org: OrgFile; line: TakeLine } {
  const name = path.basename(file);
  try {
    const r = takePack(env, org, fs.readFileSync(file), name);
    if (!r.ok) return { org, line: { file: name, status: 'refused', text: r.error } };
    return { org: r.org, line: { file: name, status: r.status, text: r.text } };
  } catch (e) {
    return {
      org,
      line: { file: name, status: 'refused', text: 'Δεν διαβάστηκε: ' + (e instanceof Error ? e.message : String(e)) },
    };
  }
}

/** Takes the packages in the given files, one after the other. Every file gets a line. */
export function takeFiles(env: TakeEnv, org: OrgFile, files: string[]): { org: OrgFile; lines: TakeLine[] } {
  const lines: TakeLine[] = [];
  let now = org;
  for (const file of files) {
    const r = takeOne(env, now, file);
    now = r.org;
    lines.push(r.line);
  }
  return { org: now, lines };
}

/**
 * The shared folder: packages addressed to this office are taken; one that was taken (new or not newer) moves into
 * `Διαβάστηκαν`. A package for another office stays; a refused one stays too (the user can update the app and try again).
 */
export function pollFolder(env: TakeEnv, org: OrgFile, folder: string): { org: OrgFile; lines: TakeLine[] } {
  const lines: TakeLine[] = [];
  let now = org;
  for (const file of packFilesIn(folder)) {
    let mine = false;
    try {
      const p = readPack(fs.readFileSync(file));
      mine = p.ok && p.meta.to.id === now.self.id;
    } catch {
      /* a file still being copied: next time */
    }
    if (!mine) continue;
    const r = takeOne(env, now, file);
    now = r.org;
    lines.push(r.line);
    if (r.line.status === 'refused') continue;
    try {
      const done = path.join(folder, READ_DIR);
      fs.mkdirSync(done, { recursive: true });
      const to = path.join(
        done,
        fs.existsSync(path.join(done, r.line.file)) ? Date.now() + ' ' + r.line.file : r.line.file,
      );
      fs.renameSync(file, to);
    } catch (e) {
      console.error('org: Διαβάστηκαν', e);
    }
  }
  return { org: now, lines };
}
