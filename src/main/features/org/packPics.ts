// The header pictures inside a package to the office above.
//
// Purpose: `picsOut` (which pictures a package carries, up to `PICS_MAX` bytes), `withPics` (what `org.json` remembers),
//   `picsField` / `readPics` (the additive body field `pictures`), `takePics` (checked, into `orgs/<id>/eikones`).
// Does NOT: run for offices further below (relay) or read a name from the package: a file name is the checked sha1.
// Owner layer: main (architecture), `features/org`.
// Why: «Δυναμολόγιο ανά λόχο» is made here from the copy, with the header of the office below. A picture is sent again
//   until the office above confirmed a package that had it (`OrgFile.picsUp`), and in every full package. An older app
//   ignores the field.
// Covering test: test/levels-pack-pics.test.ts.
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { neededFiles } from '../../../core/org/deskFiles';
import type { Settings } from '../../../core/model/settings';
import type { OrgFile } from '../../../core/org';
import { writeDurable } from '../../files';
import { IMG_DIR, imageFile } from '../../shared/images/store';

/** The most picture bytes of one package; the rest goes with the next one. */
export const PICS_MAX = 2 * 1024 * 1024;

export interface PicItem {
  id: string;
  data: Buffer;
  gray?: Buffer;
}

const sha1 = (b: Buffer): string => crypto.createHash('sha1').update(b).digest('hex');

/** @param base the journal series of the package; a full package carries also the confirmed pictures */
export function picsOut(
  dataDir: string,
  org: OrgFile,
  s: Settings,
  full: boolean,
  base: string | undefined,
): PicItem[] {
  const up = org.picsUp?.to === org.parent?.id && org.picsUp?.base === base ? org.picsUp?.n : undefined;
  const acked = org.acked && org.acked.base === base ? org.acked.n : -1;
  const done = (id: string): boolean => up?.[id] !== undefined && acked >= up[id];
  const ids = neededFiles({ heads: s.heads } as Settings)
    .flatMap((n) => (n.k === 'img' ? [n.id] : []))
    .filter((id) => full || !done(id))
    .sort((a, b) => Number(done(a)) - Number(done(b)));
  let left = PICS_MAX;
  return ids.flatMap((id): PicItem[] => {
    const f = imageFile(dataDir, id);
    if (!f) return [];
    const data = fs.readFileSync(f.file);
    const g = path.join(dataDir, IMG_DIR, id + '-g.png');
    const gray = fs.existsSync(g) ? fs.readFileSync(g) : undefined;
    const size = data.length + (gray?.length ?? 0);
    if (size > left) return [];
    left -= size;
    return [{ id, data, ...(gray && { gray }) }];
  });
}

/** Remembers the journal position of the first package of this series that carried each picture. */
export function withPics(org: OrgFile, pics: readonly PicItem[], at: { base: string; n: number } | undefined): OrgFile {
  const to = org.parent?.id;
  if (!pics.length || !at || !to) return org;
  const old = org.picsUp?.to === to && org.picsUp.base === at.base ? org.picsUp.n : {};
  const n = { ...Object.fromEntries(pics.map((p) => [p.id, at.n])), ...old };
  return { ...org, picsUp: { to, base: at.base, n } };
}

/** The `pictures` field: only when there are some, so a package with none has the same bytes as before. */
export const picsField = (pics?: readonly PicItem[]): { pictures?: object[] } =>
  pics?.length
    ? {
        pictures: pics.map((p) => ({
          id: p.id,
          data: p.data.toString('base64'),
          ...(p.gray && { gray: { sha: sha1(p.gray), data: p.gray.toString('base64') } }),
        })),
      }
    : {};

const typeOf = (b: Buffer): 'png' | 'jpg' | null => {
  if (b.length >= 8 && b.readUInt32BE(0) === 0x89504e47) return 'png';
  return b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'jpg' : null;
};

const bytesOf = (v: unknown, sha: unknown): Buffer | undefined => {
  if (typeof v !== 'string' || v.length > (PICS_MAX * 4) / 3 + 4) return undefined;
  const b = Buffer.from(v, 'base64');
  return sha1(b) === sha && typeOf(b) ? b : undefined;
};

/** The good pictures of a parsed package: right sha1, PNG or JPG, not more than `PICS_MAX` in all. */
export function readPics(v: unknown): PicItem[] {
  if (!Array.isArray(v)) return [];
  let left = PICS_MAX;
  return v.slice(0, 100).flatMap((x): PicItem[] => {
    const o = x as { id?: unknown; data?: unknown; gray?: { sha?: unknown; data?: unknown } } | null;
    const data = o && typeof o.id === 'string' && /^[0-9a-f]{40}$/.test(o.id) ? bytesOf(o.data, o.id) : undefined;
    const gray = data && bytesOf(o?.gray?.data, o?.gray?.sha);
    const size = (data?.length ?? 0) + (gray?.length ?? 0);
    if (!data || size > left) return [];
    left -= size;
    return [{ id: o!.id as string, data, ...(gray && typeOf(gray) === 'png' && { gray }) }];
  });
}

/** Writes the pictures of a child under `orgs/<id>/eikones`. A failure is only logged. */
export function takePics(dataDir: string, childId: string, pics: readonly PicItem[]): void {
  if (!pics.length) return;
  try {
    const dir = path.join(dataDir, 'orgs', childId, IMG_DIR);
    fs.mkdirSync(dir, { recursive: true });
    const put = (name: string, b: Buffer): void => {
      const to = path.join(dir, name);
      if (!fs.existsSync(to)) writeDurable(to, b);
    };
    pics.map((p) => [put(`${p.id}.${typeOf(p.data)}`, p.data), p.gray && put(`${p.id}-g.png`, p.gray)]);
  } catch (e) {
    console.error('org: εικόνες γραφείου', e);
  }
}
