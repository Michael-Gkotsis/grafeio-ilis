// The files of the desk exchange: names, writing and reading of a desk file `.gdk` (L3.3b).
//
// Purpose: `deskPackName`, `deskFullName`, `writeDeskPack` (gzip JSON, tmp + rename), `deskPacksIn` (every readable desk file of
//   one office in a folder), `deskPackBytes`.
// Does NOT: judge what is inside (core/org/deskSync.ts), touch the database or open dialogs.
// Owner layer: main (architecture), `features/org`. Plain `fs` on a folder, so a test uses a temp one.
// Why: ONE file for each desk, written whole each time: a lost or doubled file changes nothing, the next one has it all. The file
//   name carries the ids (`<officeId> <deskId>.gdk`), but a reader trusts only the meta inside. A file of another office, a
//   broken one and one of an older app are skipped without an error.
// Covering test: test/levels-desk-sync.test.ts.
import fs from 'fs';
import path from 'path';
import { gunzipSync, gzipSync } from 'zlib';
import { DESK_PACK_EXT, readDeskPack, type DeskPack } from '../../../core/org';
import { writeDurable } from '../../files';
import { fileSafe } from './names';

/** `<officeId> <deskId>.gdk`. */
export const deskPackName = (office: string, desk: string): string => fileSafe(`${office} ${desk}${DESK_PACK_EXT}`);

/** `<officeId> <deskId> πλήρης.gid`: the full database the main desk writes for ONE desk. */
export const deskFullName = (office: string, desk: string): string => fileSafe(`${office} ${desk} πλήρης.gid`);

/** The bytes of a desk file. */
export const deskPackBytes = (p: DeskPack): Buffer => gzipSync(JSON.stringify(p));

/** Writes the file of `desk` into `dir` (made if missing), replacing the one that was there. @returns the file. */
export function writeDeskPack(dir: string, pack: DeskPack): string {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, deskPackName(pack.meta.office, pack.meta.desk));
  writeDurable(file, deskPackBytes(pack));
  return file;
}

/** The desk files of the office `office` in `dir`, by name. A folder that cannot be read gives none. */
export function deskPacksIn(dir: string, office: string): DeskPack[] {
  let names: string[];
  try {
    names = fs.readdirSync(dir).filter((n) => n.toLowerCase().endsWith(DESK_PACK_EXT) && n.startsWith(office + ' '));
  } catch {
    return [];
  }
  return names.sort().flatMap((n) => {
    try {
      const p = readDeskPack(JSON.parse(gunzipSync(fs.readFileSync(path.join(dir, n))).toString('utf8')));
      return p && p.meta.office === office ? [p] : [];
    } catch {
      return [];
    }
  });
}
