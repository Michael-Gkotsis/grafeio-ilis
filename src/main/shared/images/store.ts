// The pictures of the headers (emblem, logo) on disk: shrunk ONCE when picked (longer side up to 600 px, PNG stays PNG,
//   JPG becomes JPEG 85) and kept as files in the «eikones» folder of the data folder, named by their sha1 (the same
//   picture = one file). Only the id goes into the state. The USB copy takes the pictures and the form templates of other
//   units too (features/diag) and the restore brings them back (features/backups).
//
// Purpose: `addImage` (pick → shrink → store, plus the gray copy), `imageFile` / `imageForOutput` (the file for a
//   writer), `readImage` (a data URL for the screen), `copyImages` (USB), `imageDir` / `setImageDir`.
// Does NOT: open the file dialog (features/images does) or measure a picture for a sheet (load.ts does).
// Owner layer: main (architecture), `shared/images`. Uses fs; Electron's nativeImage comes in as `ImgApi`, so the file
//   is tested without Electron.
// Why: the Excel writers run on the worker thread too, so they find the data folder from `GRAFEIO_DATA`.
//   @decision Michael 13/11: document headers with pictures.
// Covering test: test/eikones.test.ts.
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { writeDurable } from '../../files';

/** The folder of the pictures inside the data folder (frozen name: USB copies have it too). */
export const IMG_DIR = 'eikones';
/** The longer side of a stored picture, in px. */
export const IMG_MAX_PX = 600;
/** JPEG quality of a stored JPG. */
export const JPEG_Q = 85;
const ID = /^[0-9a-f]{40}$/;
const MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg' };

/** What is needed from Electron's nativeImage (so the file is tested without Electron). */
export interface Img {
  isEmpty(): boolean;
  getSize(): { width: number; height: number };
  resize(o: { width: number; height: number; quality?: string }): Img;
  toPNG(): Buffer;
  toJPEG(q: number): Buffer;
  toBitmap(): Buffer;
}
/** The two nativeImage factories `addImage` uses. */
export interface ImgApi {
  createFromPath(p: string): Img;
  createFromBitmap(b: Buffer, o: { width: number; height: number }): Img;
}
/** The stored picture: id (sha1), type and size in px; or the error for the user. */
export type ImgAdd = { ok: true; id: string; ext: 'png' | 'jpg'; w: number; h: number } | { ok: false; error: string };

// Tests point the writers at their own folder; the app sets GRAFEIO_DATA at startup (app/paths.ts)
let dirOverride: string | null = null;
/** Sets the data folder for the writers (null: back to `GRAFEIO_DATA`). */
export const setImageDir = (d: string | null) => {
  dirOverride = d;
};
/** The data folder the Excel writers use (also on the worker thread). */
export const imageDir = () => dirOverride ?? process.env.GRAFEIO_DATA ?? '';
/** True for a picture id (40 hex characters). */
export const isImgId = (id: unknown): id is string => typeof id === 'string' && ID.test(id);
/** The type from the extension: png, jpg/jpeg; anything else null. */
export const extOf = (file: string): 'png' | 'jpg' | null => {
  const e = path.extname(file).toLowerCase();
  return e === '.png' ? 'png' : e === '.jpg' || e === '.jpeg' ? 'jpg' : null;
};
/** The size after shrinking: the longer side at most `max` px, at least 1 px. */
export const fitSize = (w: number, h: number, max = IMG_MAX_PX) => {
  const k = Math.max(w, h) > max ? max / Math.max(w, h) : 1;
  return { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) };
};
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Reads, shrinks and stores the picture `file` in `dataDir` (and its gray copy). */
export function addImage(dataDir: string, file: string, native: ImgApi): ImgAdd {
  const ext = extOf(file);
  if (!ext) return { ok: false, error: 'Η εικόνα πρέπει να είναι PNG ή JPG.' };
  let img: Img;
  try {
    img = native.createFromPath(file);
  } catch (e) {
    return { ok: false, error: 'Δεν διαβάστηκε η εικόνα: ' + errText(e) };
  }
  if (img.isEmpty()) return { ok: false, error: 'Δεν διαβάστηκε η εικόνα· το αρχείο δεν είναι έγκυρο PNG ή JPG.' };
  const s = img.getSize();
  const f = fitSize(s.width, s.height);
  const out = f.width !== s.width || f.height !== s.height ? img.resize({ ...f, quality: 'best' }) : img;
  const buf = ext === 'png' ? out.toPNG() : out.toJPEG(JPEG_Q);
  const id = crypto.createHash('sha1').update(buf).digest('hex');
  try {
    const dir = path.join(dataDir, IMG_DIR);
    fs.mkdirSync(dir, { recursive: true });
    const to = path.join(dir, id + '.' + ext);
    if (!fs.existsSync(to)) writeDurable(to, buf);
  } catch (e) {
    return { ok: false, error: 'Δεν αποθηκεύτηκε η εικόνα: ' + errText(e) };
  }
  makeGray(dataDir, id, out, native);
  return { ok: true, id, ext, w: f.width, h: f.height };
}

/**
 * The gray copy (<id>-g.png), made once when the picture is picked (nativeImage exists only in the main process).
 * @returns false when it could not be written (the writers then use the colour picture)
 */
export function makeGray(dataDir: string, id: string, img: Img, native: ImgApi): boolean {
  try {
    const to = path.join(dataDir, IMG_DIR, id + '-g.png');
    if (fs.existsSync(to)) return true;
    const { width, height } = img.getSize();
    const b = Buffer.from(img.toBitmap()); // BGRA
    // hot path: one pass over every pixel of the bitmap
    for (let i = 0; i + 3 < b.length; i += 4) {
      const l = Math.round(0.114 * b[i] + 0.587 * b[i + 1] + 0.299 * b[i + 2]);
      b[i] = b[i + 1] = b[i + 2] = l;
    }
    writeDurable(to, native.createFromBitmap(b, { width, height }).toPNG());
    return true;
  } catch {
    return false;
  }
}
/** The file to write into Excel: the gray one when asked and present, else the normal one. */
export function imageForOutput(
  dataDir: string,
  id: string,
  gray: boolean,
): { file: string; ext: 'png' | 'jpg' } | null {
  if (gray && isImgId(id)) {
    const g = path.join(dataDir, IMG_DIR, id + '-g.png');
    if (fs.existsSync(g)) return { file: g, ext: 'png' };
  }
  return imageFile(dataDir, id) ?? belowImage(dataDir, id, gray);
}

// A picture this PC does not have but an office below sent (`orgs/<id>/eikones`): the id is the sha1 of the content, so
// any copy of it is the same picture.
function belowImage(dataDir: string, id: string, gray: boolean): { file: string; ext: 'png' | 'jpg' } | null {
  if (!isImgId(id)) return null;
  let offices: string[];
  try {
    offices = fs.readdirSync(path.join(dataDir, 'orgs'));
  } catch {
    return null;
  }
  for (const office of offices) {
    const dir = path.join(dataDir, 'orgs', office);
    const f = imageFile(dir, id);
    const g = path.join(dir, IMG_DIR, id + '-g.png');
    if (f) return gray && fs.existsSync(g) ? { file: g, ext: 'png' } : f;
  }
  return null;
}

/** The file of the picture, or null when it does not exist. */
export function imageFile(dataDir: string, id: string): { file: string; ext: 'png' | 'jpg' } | null {
  if (!isImgId(id)) return null;
  for (const ext of ['png', 'jpg'] as const) {
    const file = path.join(dataDir, IMG_DIR, id + '.' + ext);
    if (fs.existsSync(file)) return { file, ext };
  }
  return null;
}
/** The picture as a data URL for the screen, or null. */
export function readImage(dataDir: string, id: string): string | null {
  const f = imageFile(dataDir, id);
  if (!f) return null;
  try {
    return 'data:' + MIME[f.ext] + ';base64,' + fs.readFileSync(f.file).toString('base64');
  } catch {
    return null;
  }
}
/** Copies the pictures into another folder (USB): only those missing. Returns how many were written. */
export function copyImages(dataDir: string, to: string): number {
  const from = path.join(dataDir, IMG_DIR);
  if (!fs.existsSync(from)) return 0;
  const dir = path.join(to, IMG_DIR);
  fs.mkdirSync(dir, { recursive: true });
  const todo = fs
    .readdirSync(from)
    .filter((f) => /^[0-9a-f]{40}\.(png|jpg)$/.test(f) && !fs.existsSync(path.join(dir, f)));
  for (const f of todo) writeDurable(path.join(dir, f), fs.readFileSync(path.join(from, f)));
  return todo.length;
}

/** The folder of the form templates of other units, in the data folder and on the USB (same name; frozen, #362). */
export const TPL_FOLDER = 'Πρότυπα εντύπων';
// map-<sha1>.xlsx = the kept copy of a form that has a template map (shared/forms/cellMapKeep.ts): it goes to the USB
// too, so that after a restore «Το αρχείο άλλαξε» still works
const TPL_FILE = /^([0-9a-f-]{36}\.(xlsx|xlsm|docx)|map-[0-9a-f]{40}\.xlsx)$/i;
const IMG_FILE = /^[0-9a-f]{40}\.(png|jpg)$/;
/** Copies the files of `from` that match `ok` into `to`: those missing (and with `changed`, those that differ). Never deletes. Returns how many were written. */
function copyMissing(from: string, to: string, ok: RegExp, changed: boolean): number {
  if (!fs.existsSync(from)) return 0;
  let n = 0;
  let made = false;
  for (const f of fs.readdirSync(from)) {
    if (!ok.test(f)) continue;
    const src = path.join(from, f);
    const dst = path.join(to, f);
    try {
      if (!fs.statSync(src).isFile()) continue;
      const buf = fs.readFileSync(src);
      if (
        fs.existsSync(dst) &&
        (!changed || (fs.statSync(dst).size === buf.length && fs.readFileSync(dst).equals(buf)))
      )
        continue;
      if (!made) {
        fs.mkdirSync(to, { recursive: true });
        made = true;
      }
      writeDurable(dst, buf);
      n++;
    } catch (e) {
      console.error('αντίγραφο αρχείου', f, e);
    }
  }
  return n;
}
/** USB: the form templates of the data folder into «Πρότυπα εντύπων» of the backup folder (missing or changed ones). */
export const copyTemplates = (dataDir: string, to: string): number =>
  copyMissing(path.join(dataDir, TPL_FOLDER), path.join(to, TPL_FOLDER), TPL_FILE, true);
/** Restore: the pictures and templates next to the backup that the data folder lacks (existing ones stay as they are). */
export function restoreExtras(backupDir: string, dataDir: string): { images: number; templates: number } {
  return {
    images: copyMissing(path.join(backupDir, IMG_DIR), path.join(dataDir, IMG_DIR), IMG_FILE, false),
    templates: copyMissing(path.join(backupDir, TPL_FOLDER), path.join(dataDir, TPL_FOLDER), TPL_FILE, false),
  };
}
