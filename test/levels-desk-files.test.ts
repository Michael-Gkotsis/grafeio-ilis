// Header pictures and own form files reach the other desks of one office (deskFiles.ts), on real Stores and temp folders.
import { describe, expect, it } from 'vitest';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { neededFiles, readCopyName } from '../src/core/org/deskFiles';
import { DESK_FILE_MAX, deskFilesDir, syncDeskFiles } from '../src/main/features/org/deskFiles';
import { makeWorld, round, setSetting, settle, tmp, type Pc } from './support/desk-sync-world';

const sha = (b: Buffer): string => crypto.createHash('sha1').update(b).digest('hex');
const png = (tail: string): Buffer => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.from(tail)]);
const zip = (tail: string): Buffer => Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from(tail)]);
const FORM = '11111111-2222-3333-4444-555555555555.xlsx';
const T0 = Date.parse('2026-12-01T10:00:00Z');
const HOUR = 3600_000;

const put = (dir: string, sub: string, name: string, data: Buffer, mtime?: number): string => {
  const file = path.join(dir, sub, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, data);
  if (mtime) fs.utimesSync(file, new Date(mtime), new Date(mtime));
  return file;
};
const read = (dir: string, sub: string, name: string): Buffer | null => {
  try {
    return fs.readFileSync(path.join(dir, sub, name));
  } catch {
    return null;
  }
};
const FORMS = 'Πρότυπα εντύπων';
const emblem = png('emblem');
const ID = sha(emblem);
const mapFile = zip('mapped');
const MAP = sha(mapFile);
const settingsOf = (mtime = T0) => ({
  heads: [{ id: 'h', name: 'Κεφαλίδα', z: [[{ k: 'img', id: ID, h: 2 }], [], []] }],
  reportTpls: [{ id: 't', name: 'Κατάσταση', file: FORM, mtime }],
  cellMaps: [{ id: 'm', hash: MAP, done: true }],
});
const filesOf = (dir: string): string[] => {
  try {
    return fs.readdirSync(deskFilesDir(dir, 'office-1')).sort();
  } catch {
    return [];
  }
};

/** Two desks with temp data folders and one shared folder, no Store: one pass of `syncDeskFiles` is a round. */
function two(settings: unknown = settingsOf()) {
  const [a, b, dir] = [tmp(), tmp(), tmp()];
  const run = (dataDir: string, s: unknown = settings, main = false, now?: number) =>
    syncDeskFiles({ dataDir, dir, office: 'office-1', settings: s as never, main, now });
  return { a, b, dir, run };
}

describe('what the data needs, and the names taken from the folder', () => {
  it('pictures of headers and reports, done maps, own forms; junk is left out', () => {
    const s = {
      ...settingsOf(),
      reports: [{ images: [{ id: 'a'.repeat(40) }, { id: '../x' }] }],
      cellMaps: [
        { hash: MAP, done: true },
        { hash: 'b'.repeat(40), done: false },
        { hash: '../../x', done: true },
      ],
      reportTpls: [
        { name: 'x', file: '..\\x.xlsx' },
        { name: 'y', file: FORM },
      ],
      hdTpl: { file: FORM, name: 'ΗΔ' },
    };
    expect(neededFiles(s as never)).toEqual([
      { k: 'img', id: ID },
      { k: 'img', id: 'a'.repeat(40) },
      { k: 'map', id: MAP },
      { k: 'form', file: FORM, name: 'y' },
    ]);
    expect(neededFiles({} as never)).toEqual([]);
  });

  it('only whole names of ours', () => {
    for (const bad of [
      '..\\x.xlsx',
      '../' + ID + '.png',
      'a/' + ID + '.png',
      ID + '.png.tmp',
      ID + '.exe',
      FORM,
      'x.xlsx',
      'map-' + ID + '.xlsm',
    ])
      expect(readCopyName(bad), bad).toBeNull();
    expect(readCopyName(ID + '.png')).toMatchObject({ k: 'img' });
  });
});

describe('one pass each way', () => {
  it('two desks end with the same files, also the gray copy; a second round writes nothing', () => {
    const w = two();
    put(w.a, 'eikones', ID + '.png', emblem);
    put(w.a, 'eikones', ID + '-g.png', png('gray'));
    put(w.a, FORMS, FORM, zip('form v1'), T0);
    put(w.a, FORMS, `map-${MAP}.xlsx`, mapFile);
    w.run(w.a);
    w.run(w.b);
    expect(read(w.b, 'eikones', ID + '.png')).toEqual(emblem);
    expect(read(w.b, 'eikones', ID + '-g.png')).toEqual(png('gray'));
    expect(read(w.b, FORMS, FORM)).toEqual(zip('form v1'));
    expect(read(w.b, FORMS, `map-${MAP}.xlsx`)).toEqual(mapFile);
    const names = filesOf(w.dir);
    expect(names).toHaveLength(4);
    const times = () => names.map((n) => fs.statSync(path.join(deskFilesDir(w.dir, 'office-1'), n)).mtimeMs);
    const before = times();
    w.run(w.a);
    w.run(w.b);
    expect(filesOf(w.dir)).toEqual(names);
    expect(times()).toEqual(before);
  });

  it('nothing needed or nothing on disk: no folder', () => {
    const w = two();
    w.run(w.a, {});
    w.run(w.a);
    expect(fs.existsSync(deskFilesDir(w.dir, 'office-1'))).toBe(false);
    expect(fs.readdirSync(w.a)).toEqual([]);
  });

  it('wrong content, a half-written file, a huge file and foreign names are not taken', () => {
    const w = two();
    const f = deskFilesDir(w.dir, 'office-1');
    const huge = png('x'.repeat(DESK_FILE_MAX));
    const bigId = sha(huge);
    const s = {
      ...settingsOf(),
      heads: [
        {
          z: [
            [
              { k: 'img', id: ID },
              { k: 'img', id: bigId },
            ],
            [],
            [],
          ],
        },
      ],
    };
    put(f, '', ID + '.png', emblem.subarray(0, 6)); // half
    put(f, '', bigId + '.png', huge);
    put(f, '', `map-${MAP}.xlsx`, zip('other'));
    put(f, '', `${FORM.slice(0, -5)}.${T0}.${sha(Buffer.from('no zip'))}.xlsx`, Buffer.from('no zip'));
    put(f, '', '..\\x.xlsx', zip('evil'));
    w.run(w.b, s);
    expect(fs.existsSync(path.join(w.b, 'eikones'))).toBe(false);
    expect(fs.existsSync(path.join(w.b, FORMS))).toBe(false);
    // the desk that has the good picture writes it over the half one
    put(w.a, 'eikones', ID + '.png', emblem);
    w.run(w.a, s);
    w.run(w.b, s);
    expect(read(w.b, 'eikones', ID + '.png')).toEqual(emblem);
  });
});

describe('a changed own form', () => {
  const start = () => {
    const w = two();
    put(w.a, FORMS, FORM, zip('v1'), T0);
    w.run(w.a);
    w.run(w.b);
    return w;
  };
  const body = (d: string) => read(d, FORMS, FORM);

  it('changed in Excel on one desk: goes to the other once, never back', () => {
    const w = start();
    put(w.a, FORMS, FORM, zip('v2'), T0 + HOUR);
    w.run(w.a);
    w.run(w.b);
    expect(body(w.b)).toEqual(zip('v2'));
    const names = filesOf(w.dir);
    w.run(w.b);
    w.run(w.a);
    expect(body(w.a)).toEqual(zip('v2'));
    expect(filesOf(w.dir)).toEqual(names);
    // and a second change follows too
    put(w.a, FORMS, FORM, zip('v3'), T0 + 2 * HOUR);
    w.run(w.a);
    w.run(w.b);
    expect(body(w.b)).toEqual(zip('v3'));
  });

  it('changed on both: each keeps its own and hears it once', () => {
    const w = start();
    put(w.a, FORMS, FORM, zip('mine a'), T0 + 2 * HOUR);
    put(w.b, FORMS, FORM, zip('mine b'), T0 + HOUR);
    w.run(w.a);
    expect(w.run(w.b)).toEqual(['Το έντυπο «Κατάσταση» άλλαξε και σε άλλο γραφείο. Έμεινε το δικό σου.']);
    expect(w.run(w.b)).toEqual([]);
    expect(w.run(w.a)).toEqual([]);
    expect(body(w.a)).toEqual(zip('mine a'));
    expect(body(w.b)).toEqual(zip('mine b'));
  });

  it('the version the data row names wins over an older local change', () => {
    const w = start();
    put(w.b, FORMS, FORM, zip('mine b'), T0 + HOUR);
    const s = settingsOf(T0 + 2 * HOUR);
    put(w.a, FORMS, FORM, zip('built again'), T0 + 2 * HOUR);
    w.run(w.a, s);
    const palio = FORM.replace('.xlsx', '.palio.xlsx');
    expect(w.run(w.b, s)).toEqual([
      `Το έντυπο «Κατάσταση» άλλαξε από άλλο γραφείο. Το παλιό κρατήθηκε ως «${palio}» στον φάκελο «Πρότυπα εντύπων».`,
    ]);
    expect(body(w.b)).toEqual(zip('built again'));
    expect(read(w.b, FORMS, palio)).toEqual(zip('mine b'));
    // the kept file never travels and the line is said once
    expect(w.run(w.b, s)).toEqual([]);
    expect(filesOf(w.dir).some((n) => n.includes('palio'))).toBe(false);
    expect(readCopyName(palio)).toBeNull();
  });

  it('a file the user had not changed is replaced with no kept copy', () => {
    const w = start();
    const s = settingsOf(T0 + HOUR);
    put(w.a, FORMS, FORM, zip('v2'), T0 + HOUR);
    w.run(w.a, s);
    expect(w.run(w.b, s)).toEqual([]);
    expect(body(w.b)).toEqual(zip('v2'));
    expect(fs.readdirSync(path.join(w.b, FORMS))).toEqual([FORM]);
  });
});

describe('cleaning', () => {
  it('the main desk removes old files no data needs, only names of ours, only in the folder', () => {
    const w = two();
    put(w.a, 'eikones', ID + '.png', emblem);
    w.run(w.a);
    const f = deskFilesDir(w.dir, 'office-1');
    put(f, '', 'notes.txt', Buffer.from('user'));
    put(w.dir, '', ID + '.png', emblem);
    const later = Date.now() + 31 * 24 * HOUR;
    w.run(w.b, {}, false, later);
    expect(filesOf(w.dir)).toHaveLength(2);
    w.run(w.b, {}, true);
    expect(filesOf(w.dir)).toHaveLength(2);
    w.run(w.b, {}, true, later);
    expect(filesOf(w.dir)).toEqual(['notes.txt']);
    expect(fs.existsSync(path.join(w.dir, ID + '.png'))).toBe(true);
    expect(fs.existsSync(path.join(w.a, 'eikones', ID + '.png'))).toBe(true);
  });
});

describe('inside the round of the desks (shared folder or USB: the same code)', () => {
  const head = settingsOf().heads;
  const dirs = (pc: Pc) => read(pc.dir, 'eikones', ID + '.png');

  it('a header picked on one desk is on the other desks after the rounds', async () => {
    const w = await makeWorld();
    put(w.main.dir, 'eikones', ID + '.png', emblem);
    setSetting(w.main, 'heads', head);
    await settle(w);
    expect(dirs(w.d2)).toEqual(emblem);
    expect(dirs(w.d3)).toEqual(emblem);
  });

  it('an older desk (no dataDir) ignores the folder and stays as it was', async () => {
    const w = await makeWorld();
    put(w.main.dir, 'eikones', ID + '.png', emblem);
    setSetting(w.main, 'heads', head);
    await round(w.main, w.folder);
    const r = await round(w.d2, w.folder, undefined, { dataDir: undefined });
    expect(r.ok).toBe(true);
    expect(dirs(w.d2)).toBeNull();
    expect((w.d2.store.state.settings as { heads?: unknown }).heads).toEqual(head);
  });

  it('an office with no picture and no form makes no folder', async () => {
    const w = await makeWorld();
    await settle(w);
    expect(fs.existsSync(deskFilesDir(w.folder, 'office-1'))).toBe(false);
  });
});
