// The files of the desk exchange: header pictures and own form files reach the other desks through `<officeId> αρχεία`.
//
// Purpose: `syncDeskFiles` (one pass of a round: send what this desk has and the folder lacks, take what its data needs and
//   it lacks, and on the main desk clean old files), `DESK_FILE_MAX`.
// Does NOT: decide which files the data needs or read their names (core/org/deskFiles.ts), run on a PC with no desks (the
//   round does not) or delete a local file.
// Owner layer: main (architecture), `features/org`. Plain `fs`, so a test uses temp folders.
// Why: a round with nothing new must be cheap: names and sizes are compared, and the sha1 of an own form is kept by size and
//   time (`data/cache/desk-files.json`). Nothing from the folder is trusted: only whole names of ours, a regular file of at
//   most 8 MB, the sha1 of the name and the first bytes of the type. A local own form is replaced only by a LATER version,
//   and only when the data row names that version or the local file was not changed here.
// Covering test: test/levels-desk-files.test.ts.
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  formCopyName,
  grayCopyName,
  neededFiles,
  readCopyName,
  type CopyName,
  type NeededFile,
} from '../../../core/org/deskFiles';
import type { Settings } from '../../../core/model/settings';
import { writeDurable } from '../../files';
import { IMG_DIR, TPL_FOLDER } from '../../shared/images/store';
import { fileSafe } from './names';

export const DESK_FILE_MAX = 8 * 1024 * 1024;
const OLD_MS = 30 * 24 * 3600 * 1000;
// FAT32 keeps times in steps of 2 seconds
const SLACK_MS = 2000;

/** `<officeId> αρχεία`. */
export const deskFilesDir = (dir: string, office: string): string => path.join(dir, fileSafe(`${office} αρχεία`));

interface Memo {
  /** local own form → size, time, sha1 */
  hash: Record<string, [number, number, string]>;
  /** local own form → sha1 of the version taken from another desk */
  taken: Record<string, string>;
  /** local own form → the other version the user was told about */
  told: Record<string, string>;
}
interface Pass {
  dataDir: string;
  folder: string;
  memo: Memo;
  names: Map<string, CopyName>;
  lines: string[];
}

const sha1 = (b: Buffer): string => crypto.createHash('sha1').update(b).digest('hex');
const statOf = (file: string): fs.Stats | null => {
  try {
    const s = fs.lstatSync(file);
    return s.isFile() ? s : null;
  } catch {
    return null;
  }
};

const memoFile = (dataDir: string): string => path.join(dataDir, 'cache', 'desk-files.json');
function readMemo(dataDir: string): Memo {
  const empty: Memo = { hash: {}, taken: {}, told: {} };
  try {
    return { ...empty, ...JSON.parse(fs.readFileSync(memoFile(dataDir), 'utf8')) };
  } catch {
    return empty;
  }
}

const MAGIC: Record<string, number[]> = {
  png: [0x89, 0x50, 0x4e, 0x47],
  jpg: [0xff, 0xd8, 0xff],
  xlsx: [0x50, 0x4b, 0x03, 0x04],
  xlsm: [0x50, 0x4b, 0x03, 0x04],
  docx: [0x50, 0x4b, 0x03, 0x04],
};

/** The bytes of a folder file when they are whole and of the right type, else null. */
function verified(p: Pass, name: string, sha: string): Buffer | null {
  const file = path.join(p.folder, name);
  const s = statOf(file);
  if (!s || s.size > DESK_FILE_MAX) return null;
  const buf = fs.readFileSync(file);
  const magic = MAGIC[path.extname(name).slice(1).toLowerCase()];
  return sha1(buf) === sha && magic.every((b, i) => buf[i] === b) ? buf : null;
}

function writeLocal(file: string, buf: Buffer, mtime?: number): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  writeDurable(file, buf);
  if (mtime) fs.utimesSync(file, new Date(mtime), new Date(mtime));
}

/** Puts `from` into the folder under `name` when it is not there (or is there with another size). */
function send(p: Pass, from: string, name: string, size: number): void {
  const to = path.join(p.folder, name);
  if (size > DESK_FILE_MAX || statOf(to)?.size === size) return;
  fs.mkdirSync(p.folder, { recursive: true });
  writeDurable(to, fs.readFileSync(from));
  p.names.set(name, readCopyName(name) as CopyName);
}

/** A file named by its content: sent when the folder lacks it, taken only when this desk has none. */
function fixedFile(p: Pass, local: string | null, name: string, to: string, sha: string): void {
  const have = local ? statOf(local) : null;
  if (local && have) {
    send(p, local, name, have.size);
    return;
  }
  if (!p.names.has(name)) return;
  const buf = verified(p, name, sha);
  if (buf) writeLocal(to, buf);
}

function picture(p: Pass, id: string): void {
  const dir = path.join(p.dataDir, IMG_DIR);
  const ext = (['png', 'jpg'] as const).find((e) => statOf(path.join(dir, `${id}.${e}`)));
  const inFolder = ext ?? (['png', 'jpg'] as const).find((e) => p.names.has(`${id}.${e}`));
  if (inFolder) {
    const name = `${id}.${inFolder}`;
    fixedFile(p, ext ? path.join(dir, name) : null, name, path.join(dir, name), id);
  }
  // the gray copy is made only where the picture was picked; its name in the folder carries its own sha1
  const gray = path.join(dir, `${id}-g.png`);
  const sent = [...p.names].find(([, n]) => n.k === 'gray' && n.id === id);
  if (sent) {
    const buf = statOf(gray) ? null : verified(p, sent[0], (sent[1] as { sha: string }).sha);
    if (buf) writeLocal(gray, buf);
  } else if (statOf(gray)) {
    const buf = fs.readFileSync(gray);
    send(p, gray, grayCopyName(id, sha1(buf)), buf.length);
  }
}

type Version = Extract<CopyName, { k: 'form' }> & { name: string };

function localHash(p: Pass, file: string, at: string, s: fs.Stats): string {
  const kept = p.memo.hash[file];
  if (kept && kept[0] === s.size && kept[1] === s.mtimeMs) return kept[2];
  const sha = sha1(fs.readFileSync(at));
  p.memo.hash[file] = [s.size, s.mtimeMs, sha];
  return sha;
}

/** `<uuid>.palio.<ext>`: the replaced file that the user had changed. Not a name of ours, so it never travels or is read. */
const palioName = (file: string): string => file.replace(/\.(\w+)$/, '.palio.$1');

function take(p: Pass, file: string, at: string, list: Version[], keep?: string): boolean {
  for (const v of list) {
    const buf = verified(p, v.name, v.sha);
    if (!buf) continue;
    if (keep) {
      writeDurable(path.join(path.dirname(at), palioName(file)), fs.readFileSync(at));
      p.lines.push(
        `Το έντυπο «${keep}» άλλαξε από άλλο γραφείο. Το παλιό κρατήθηκε ως «${palioName(file)}» στον φάκελο «${TPL_FOLDER}».`,
      );
    }
    writeLocal(at, buf, v.mtime);
    p.memo.taken[file] = v.sha;
    return true;
  }
  return false;
}

function ownForm(p: Pass, f: Extract<NeededFile, { k: 'form' }>): void {
  const at = path.join(p.dataDir, TPL_FOLDER, f.file);
  const named = (t: number): boolean => f.mtime !== undefined && Math.abs(t - f.mtime) <= SLACK_MS;
  const versions = [...p.names]
    .flatMap(([name, n]): Version[] => (n.k === 'form' && n.file === f.file ? [{ ...n, name }] : []))
    .sort((a, b) => Number(named(b.mtime)) - Number(named(a.mtime)) || b.mtime - a.mtime);
  const s = statOf(at);
  if (!s) return void take(p, f.file, at, versions);
  if (s.size > DESK_FILE_MAX) return;
  const sha = localHash(p, f.file, at, s);
  // a file that is the version the row names is not a change of this user
  if (named(s.mtimeMs)) p.memo.taken[f.file] = sha;
  if (!versions.some((v) => v.sha === sha)) send(p, at, formCopyName(f.file, s.mtimeMs, sha), s.size);
  // only forward: a version not later than the local file is never written over it
  const later = versions.filter((v) => v.sha !== sha && v.mtime > s.mtimeMs + SLACK_MS);
  if (!later.length) return;
  const untouched = named(s.mtimeMs) || p.memo.taken[f.file] === sha;
  const wanted = named(later[0].mtime) || untouched ? later : [];
  if (
    take(p, f.file, at, wanted, untouched ? undefined : f.name) ||
    wanted.length ||
    p.memo.told[f.file] === later[0].sha
  )
    return;
  p.memo.told[f.file] = later[0].sha;
  p.lines.push(`Το έντυπο «${f.name}» άλλαξε και σε άλλο γραφείο. Έμεινε το δικό σου.`);
}

const needKey = (n: CopyName): string => (n.k === 'form' ? n.file : `${n.k === 'map' ? 'map' : 'img'}:${n.id}`);

/** Main desk: removes files of ours that no data needs (and older versions of a form), 30 days after they were written. */
function clean(p: Pass, need: readonly NeededFile[], now: number): void {
  const wanted = new Set(need.map((n) => (n.k === 'form' ? n.file : `${n.k}:${n.id}`)));
  const latest = new Map<string, number>();
  for (const n of p.names.values()) if (n.k === 'form') latest.set(n.file, Math.max(latest.get(n.file) ?? 0, n.mtime));
  for (const [name, n] of p.names) {
    if (wanted.has(needKey(n)) && (n.k !== 'form' || n.mtime === latest.get(n.file))) continue;
    const s = statOf(path.join(p.folder, name));
    if (s && now - s.mtimeMs > OLD_MS) fs.rmSync(path.join(p.folder, name), { force: true });
  }
}

/**
 * One pass over the files of the exchange folder `dir`. A failure of one file (open in Excel, a full stick) is only logged:
 * the next round tries again. With nothing needed and no folder, nothing is made.
 * @returns the lines to show the user (a form changed on two desks, told once)
 */
export function syncDeskFiles(o: {
  dataDir: string;
  dir: string;
  office: string;
  settings: Settings;
  main: boolean;
  now?: number;
}): string[] {
  const folder = deskFilesDir(o.dir, o.office);
  let listed: string[] = [];
  try {
    listed = fs.readdirSync(folder);
  } catch {
    /* not made yet */
  }
  const need = neededFiles(o.settings);
  if (!need.length && !listed.length) return [];
  const memo = readMemo(o.dataDir);
  const before = JSON.stringify(memo);
  const names = new Map(
    listed.flatMap((n): [string, CopyName][] => {
      const r = readCopyName(n);
      return r ? [[n, r]] : [];
    }),
  );
  const p: Pass = { dataDir: o.dataDir, folder, memo, names, lines: [] };
  const attempt = (what: string, fn: () => void): void => {
    try {
      fn();
    } catch (e) {
      console.error('org: αρχείο γραφείων', what, e);
    }
  };
  for (const n of need) {
    attempt(n.k === 'form' ? n.file : n.id, () => {
      if (n.k === 'img') return picture(p, n.id);
      if (n.k === 'form') return ownForm(p, n);
      const file = `map-${n.id}.xlsx`;
      const at = path.join(o.dataDir, TPL_FOLDER, file);
      fixedFile(p, statOf(at) ? at : null, file, at, n.id);
    });
  }
  if (o.main) attempt('καθάρισμα', () => clean(p, need, o.now ?? Date.now()));
  if (JSON.stringify(memo) !== before)
    attempt('μνήμη', () => writeLocal(memoFile(o.dataDir), Buffer.from(JSON.stringify(memo))));
  return p.lines;
}
