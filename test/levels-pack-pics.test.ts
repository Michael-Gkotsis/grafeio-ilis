// Header pictures inside a package to the office above, and the warning of a paper whose picture is missing.
import { describe, expect, it } from 'vitest';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { gunzipSync, gzipSync } from 'zlib';
import type { OrgFile, PackMeta } from '../src/core/org';
import { readOrg } from '../src/core/org';
import { takePackAsync } from '../src/main/features/org/packs';
import { makePack, readAnyPack } from '../src/main/features/org/packWire';
import { PICS_MAX, picsOut, readPics, takePics, withPics } from '../src/main/features/org/packPics';
import { imageForOutput, pictureWarnings } from '../src/main/shared/images';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pics-'));
const sha = (b: Buffer): string => crypto.createHash('sha1').update(b).digest('hex');
const png = (tail: string | Buffer): Buffer =>
  Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.from(tail)]);
const put = (dir: string, name: string, b: Buffer) => {
  fs.mkdirSync(path.join(dir, 'eikones'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'eikones', name), b);
};
const head = (...ids: string[]) =>
  ({ heads: [{ id: 'h', name: 'K', z: [ids.map((id) => ({ k: 'img', id, h: 2, al: 'c' })), [], []] }] }) as never;
const org: OrgFile = {
  self: { id: 'co', level: 'company', name: 'Λ' },
  parent: { id: 'un', level: 'unit', name: 'Μ' },
  children: [],
  remindDays: 1,
};
const meta: PackMeta = { v: 1, from: org.self, to: org.parent!, at: '2026-12-01T10:00:00', schema: 3, appVersion: 't' };
const emblem = png('emblem');
const ID = sha(emblem);

describe('what a package carries', () => {
  it('a package with no picture has the same bytes as before', () => {
    const db = Buffer.from('db');
    expect(makePack(meta, db, [], [], [])).toEqual(makePack(meta, db));
    expect(picsOut(tmp(), org, {} as never, true, 'b')).toEqual([]);
    expect(withPics(org, [], { base: 'b', n: 1 })).toBe(org);
  });

  it('new sender, new receiver: sent until confirmed, and again in a full package', () => {
    const dir = tmp();
    put(dir, ID + '.png', emblem);
    put(dir, ID + '-g.png', png('gray'));
    const out = picsOut(dir, org, head(ID), false, 'b');
    const read = readAnyPack(makePack(meta, Buffer.from('db'), [], [], out));
    expect(read.ok && read.pics).toEqual([{ id: ID, data: emblem, gray: png('gray') }]);
    const sent = readOrg(JSON.parse(JSON.stringify(withPics(org, out, { base: 'b', n: 5 }))), () => 'x');
    expect(sent.picsUp).toEqual({ to: 'un', base: 'b', n: { [ID]: 5 } });
    expect(picsOut(dir, sent, head(ID), false, 'b')).toHaveLength(1); // not confirmed yet
    const acked = { ...sent, acked: { base: 'b', n: 5 } };
    expect(picsOut(dir, acked, head(ID), false, 'b')).toEqual([]);
    expect(picsOut(dir, acked, head(ID), true, 'b')).toHaveLength(1);
    expect(picsOut(dir, acked, head(ID), false, 'other')).toHaveLength(1); // another series
  });

  it('old sender, new receiver and new sender, old receiver', () => {
    const old = readAnyPack(makePack(meta, Buffer.from('db')));
    expect(old.ok && old.pics).toEqual([]);
    const dir = tmp();
    put(dir, ID + '.png', emblem);
    const bytes = makePack(meta, Buffer.from('db'), [], [], picsOut(dir, org, head(ID), true, 'b'));
    const o = JSON.parse(gunzipSync(bytes).toString('utf8'));
    // an older app reads meta and db only: both are as before
    delete o.pictures;
    expect(gzipSync(JSON.stringify(o))).toEqual(makePack(meta, Buffer.from('db')));
  });

  it('at most PICS_MAX; the rest goes after the first are confirmed', () => {
    const dir = tmp();
    const big = [1, 2, 3].map((i) => png(Buffer.alloc(900 * 1024, i)));
    big.map((b) => put(dir, sha(b) + '.png', b));
    const s = head(...big.map(sha));
    const first = picsOut(dir, org, s, false, 'b');
    expect(first).toHaveLength(2);
    expect(first.reduce((n, p) => n + p.data.length, 0)).toBeLessThanOrEqual(PICS_MAX);
    const next = picsOut(
      dir,
      { ...withPics(org, first, { base: 'b', n: 2 }), acked: { base: 'b', n: 2 } },
      s,
      false,
      'b',
    );
    expect(next.map((p) => p.id)).toEqual([sha(big[2])]);
  });
});

describe('what arrives is not trusted', () => {
  it('wrong sha1, wrong type, a path as id, too big', () => {
    const b64 = (b: Buffer) => b.toString('base64');
    const text = Buffer.from('not a picture');
    const huge = png(Buffer.alloc(PICS_MAX, 1));
    expect(
      readPics([
        { id: 'a'.repeat(40), data: b64(emblem) },
        { id: sha(text), data: b64(text) },
        { id: '../../x', data: b64(emblem) },
        { id: sha(huge), data: b64(huge) },
        null,
      ]),
    ).toEqual([]);
    expect(readPics([{ id: ID, data: b64(emblem), gray: { sha: 'b'.repeat(40), data: b64(png('g')) } }])).toEqual([
      { id: ID, data: emblem },
    ]);
  });

  it('kept under orgs/<id>/eikones and used for a paper that has no own copy', () => {
    const dir = tmp();
    takePics(dir, 'co', [{ id: ID, data: emblem }]);
    const kept = path.join(dir, 'orgs', 'co', 'eikones', ID + '.png');
    expect(fs.readFileSync(kept)).toEqual(emblem);
    expect(imageForOutput(dir, ID, true)?.file).toBe(kept);
    expect(fs.existsSync(path.join(dir, 'eikones'))).toBe(false);
  });
});

describe('taking a package', () => {
  it('the pictures of a child are written under its folder', async () => {
    const data = tmp();
    const unit: OrgFile = { self: org.parent!, children: [org.self], remindDays: 1 };
    const bytes = makePack(meta, Buffer.from('db'), [], [], [{ id: ID, data: emblem }]);
    const env = { dataDir: data, schema: 3, validate: () => null };
    const r = await takePackAsync(env, unit, bytes, 'a.gil', async () => {
      throw new Error('no rows');
    });
    expect(r).toMatchObject({ ok: true, status: 'new' });
    expect(fs.readFileSync(path.join(data, 'orgs', 'co', 'eikones', ID + '.png'))).toEqual(emblem);
  });
});

describe('the warning of a missing picture', () => {
  const s = () => {
    const h = head(ID, ID) as { heads: unknown[] };
    return { ...h, unit: [], headUse: { froura: { on: ['h'], def: 'h' } } } as never;
  };
  it('one line, by whether the office has desks; none when the file is there', () => {
    const dir = tmp();
    expect(pictureWarnings(s(), 'froura', 'h', [{ id: ID }], dir)).toEqual([
      'Λείπει το έμβλημα από αυτόν τον υπολογιστή· το χαρτί βγήκε χωρίς αυτό. Διάλεξέ το ξανά στις Επικεφαλίδες.',
    ]);
    const desks = [
      { id: 'main', name: 'Κύριο' },
      { id: 'd2', name: 'Δεύτερο', areas: ['duty'] },
    ];
    fs.writeFileSync(path.join(dir, 'org.json'), JSON.stringify({ self: org.self, desks }));
    expect(pictureWarnings(s(), 'froura', 'h', [], dir)).toEqual([
      'Λείπει το έμβλημα από αυτόν τον υπολογιστή· το χαρτί βγήκε χωρίς αυτό. Θα έρθει με την επόμενη ανταλλαγή.',
    ]);
    put(dir, ID + '.png', emblem);
    expect(pictureWarnings(s(), 'froura', 'h', [{ id: ID }], dir)).toEqual([]);
    expect(pictureWarnings({ unit: [] } as never, 'froura', undefined, [], dir)).toEqual([]);
  });
});
