// The encryption of the locked file of the camp drawing.
//
// Purpose: `newKey`, `sealWith` (a ready key, for each save), `seal` and `open`: gzip, then AES-256-GCM with a key
//   that scrypt makes from the code; the container is JSON text with base64 fields.
// Does NOT: touch the disk, keep a key, read the drawing (core/camp/readCamp.ts) or count wrong codes (service.ts).
// Owner layer: main (architecture), `features/camp`. Pure except Node `crypto` and `zlib`; no Electron.
// Why: the sketch shows where the guards stand, so a copy of the data folder must not be enough to read it.
//   The header (v, kdf, N, r, p, salt) is the additional authenticated data: a changed header fails like a wrong code.
// @decision Michael 1/1/2027: the drawing opens only with a code.
// Covering test: test/camp-file.test.ts.
import crypto from 'crypto';
import zlib from 'zlib';

/** The shortest and longest code, in characters. */
export const CODE_LIMITS = { min: 6, max: 100 } as const;
/** The words for a wrong code; a changed file fails the same check. */
export const WRONG_CODE = 'Λάθος κωδικός.';
/** The words for a file that is not in this format. */
export const BAD_FILE = 'Το αρχείο του σχεδίου δεν διαβάζεται.';

const COST = { N: 32768, r: 8, p: 1 } as const;
// upper limits for a file that is read: 128 * N * r bytes of memory = at most 64 MB
const MAX_COST = { N: 65536, r: 8, p: 4 } as const;
const KEY_BYTES = 32;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const TAG_BYTES = 16;
// a drawing at every limit is far below this; a made file cannot use all memory
const MAX_TEXT = 32 * 1024 * 1024;

/** The key of one file: derived once, used for every save. Memory only; `key` is secret. */
export interface SealKey {
  key: Buffer;
  salt: Buffer;
  N: number;
  r: number;
  p: number;
}

/** Why `code` cannot be a code (Greek), or null. It is taken as typed, only normalised to NFC. */
export function codeProblem(code: unknown): string | null {
  const n = typeof code === 'string' ? code.normalize('NFC').length : 0;
  if (n >= CODE_LIMITS.min && n <= CODE_LIMITS.max) return null;
  return 'Ο κωδικός θέλει από ' + CODE_LIMITS.min + ' ως ' + CODE_LIMITS.max + ' χαρακτήρες.';
}

const derive = (code: string, salt: Buffer, { N, r, p }: { N: number; r: number; p: number }) =>
  new Promise<SealKey>((resolve, reject) => {
    const maxmem = 128 * r * (N + p + 2) * 2;
    crypto.scrypt(code.normalize('NFC'), salt, KEY_BYTES, { N, r, p, maxmem }, (err, key) =>
      err ? reject(err) : resolve({ key, salt, N, r, p }),
    );
  });

/** A key for a new code, with a new random salt. */
export const newKey = (code: string): Promise<SealKey> => derive(code, crypto.randomBytes(SALT_BYTES), COST);

const headerOf = (k: { salt: Buffer; N: number; r: number; p: number }) => ({
  v: 1,
  kdf: 'scrypt',
  N: k.N,
  r: k.r,
  p: k.p,
  salt: k.salt.toString('base64'),
});
const aadOf = (k: SealKey) => Buffer.from(JSON.stringify(Object.values(headerOf(k))));

/** The bytes of the file for `json`, with a new random iv each time. */
export function sealWith(k: SealKey, json: string): Buffer {
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv('aes-256-gcm', k.key, iv, { authTagLength: TAG_BYTES });
  cipher.setAAD(aadOf(k));
  const data = Buffer.concat([cipher.update(zlib.gzipSync(Buffer.from(json, 'utf8'))), cipher.final()]);
  const box = {
    ...headerOf(k),
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    data: data.toString('base64'),
  };
  return Buffer.from(JSON.stringify(box));
}

/** Like `sealWith`, for a code: derives a new key first. */
export const seal = async (json: string, code: string): Promise<Buffer> => sealWith(await newKey(code), json);

/** True for a power of two from 2^14 to the limit (a smaller N is not a file of the app). */
const okN = (n: number) => Number.isInteger(n) && n >= 16384 && n <= MAX_COST.N && (n & (n - 1)) === 0;
const okInt = (n: number, max: number) => Number.isInteger(n) && n >= 1 && n <= max;

/** The parts of a container, or null when the bytes are not this format or ask for too much memory. */
function parseBox(bytes: Buffer) {
  try {
    const o = JSON.parse(bytes.toString('utf8')) as Record<string, unknown>;
    const { N, r, p } = o as { N: number; r: number; p: number };
    if (o.v !== 1 || o.kdf !== 'scrypt' || !okN(N) || !okInt(r, MAX_COST.r) || !okInt(p, MAX_COST.p)) return null;
    const [salt, iv, tag, data] = [o.salt, o.iv, o.tag, o.data].map((x) =>
      typeof x === 'string' ? Buffer.from(x, 'base64') : null,
    );
    // the length of the tag is checked: GCM would accept a cut one
    if (salt?.length !== SALT_BYTES || iv?.length !== IV_BYTES || tag?.length !== TAG_BYTES || !data) return null;
    return { N, r, p, salt, iv, tag, data };
  } catch {
    return null;
  }
}

/** An opened file: its text and its key (to save again without deriving), or the Greek reason. */
export type Opened = { ok: true; json: string; key: SealKey } | { ok: false; error: string };

/** Opens the bytes of a file with `code`. Never throws for bad bytes or a wrong code. */
export async function open(bytes: Buffer, code: string): Promise<Opened> {
  const box = parseBox(bytes);
  if (!box) return { ok: false, error: BAD_FILE };
  const key = await derive(code, box.salt, box);
  let packed: Buffer;
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key.key, box.iv, { authTagLength: TAG_BYTES });
    decipher.setAAD(aadOf(key));
    decipher.setAuthTag(box.tag);
    packed = Buffer.concat([decipher.update(box.data), decipher.final()]);
  } catch {
    return { ok: false, error: WRONG_CODE };
  }
  try {
    return { ok: true, json: zlib.gunzipSync(packed, { maxOutputLength: MAX_TEXT }).toString('utf8'), key };
  } catch {
    return { ok: false, error: BAD_FILE };
  }
}
