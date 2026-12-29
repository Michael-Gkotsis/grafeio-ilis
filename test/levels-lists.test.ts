// L2.4: «Δυναμολόγιο ανά λόχο»: the book made from a copy equals the book the company makes from its own file.
//
// Purpose: (a) `made('lists')` on a copy and on the company's state read back from its own file give the same sheets
//   (every cell value and style); (b) the file-name rule; (c) one office with no copy gives a warning, the others come out.
// Does NOT: test the dialog, Electron or the output folder.
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { Store } from '../src/main/db';
import { SCHEMA_VERSION } from '../src/main/shared/db/schema';
import { loadMirror } from '../src/main/shared/db/mirror';
import { makePack, takePack, type TakeEnv } from '../src/main/features/org/packs';
import { rosterEach } from '../src/main/features/org/listsEach';
import JSZip from 'jszip';
import { signMade } from '../src/main/exports';
import { rosterLists } from '../src/main/excel';
import { eachWord, rosterEachName, type ChildOffice, type OrgFile, type PackMeta } from '../src/core/org';
import { eachRows, eachTitle, filesLine, saveWord } from '../src/renderer/pages/unit-today/model/rosterEachView';
import type { AppState } from '../src/core/model/state';
import { benchState } from '../bench/state';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const DAY = '2026-12-09';
const self = { id: 'up', level: 'unit' as const, name: 'Μονάδα' };
const kidA: ChildOffice = { id: 'kid-a', level: 'company', name: '1ος Λόχος' };
const kidB: ChildOffice = { id: 'kid-b', level: 'company', name: '2ος Λόχος' };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gil-lists-'));

let own: AppState; // the company's state read back from its own file
let copy: AppState; // the unit's copy

beforeAll(async () => {
  const dir = tmp();
  const st = new Store(dir, WASM);
  await st.open();
  st.commit(benchState({ n: 24, days: 30, fut: 0, end: DAY }));
  st.flush();
  const db = fs.readFileSync(path.join(dir, 'ilh.db'));
  const reopened = new Store(dir, WASM);
  await reopened.open();
  own = reopened.state;
  const dataDir = tmp();
  const check = new Store(tmp(), WASM);
  await check.open();
  const env: TakeEnv = { dataDir, schema: SCHEMA_VERSION, validate: (f) => check.validate(f) };
  const meta: PackMeta = { v: 1, from: kidA, to: self, at: DAY + 'T10:00', schema: SCHEMA_VERSION, appVersion: 't' };
  const org: OrgFile = { self, children: [kidA, kidB], remindDays: 1 };
  const r = takePack(env, org, makePack(meta, db), 'a.gil');
  if (!r.ok) throw new Error(r.error);
  copy = (await loadMirror(dataDir, WASM, 'kid-a'))!;
}, 120_000);

/** What `made('lists', …)` does (main/features/exports/build.ts) without Electron: the book, then the signatures. */
async function listsOf(s: AppState) {
  const m = await rosterLists(s, DAY);
  return signMade(m.data, s, 'roster', m.marks, undefined, undefined, DAY);
}

/** Every part of the .xlsx zip (sheets, styles, strings, merges, print set-up) except `docProps` (the time of writing). */
async function parts(data: Buffer): Promise<Record<string, string>> {
  const zip = await JSZip.loadAsync(data);
  const names = Object.keys(zip.files)
    .filter((n) => !zip.files[n].dir && !n.startsWith('docProps/'))
    .sort();
  return Object.fromEntries(await Promise.all(names.map(async (n) => [n, await zip.files[n].async('string')])));
}

describe('the book of a copy', () => {
  it('has the same sheets, values and styles as the book of the company read back from its own file', async () => {
    const a = await listsOf(copy);
    const b = await listsOf(own);
    expect(a.warnings).toEqual(b.warnings);
    const pa = await parts(a.data);
    expect(Object.keys(pa).filter((n) => n.startsWith('xl/worksheets/sheet')).length).toBeGreaterThan(1);
    expect(pa['xl/sharedStrings.xml'].length).toBeGreaterThan(1000);
    expect(pa).toEqual(await parts(b.data));
  }, 60_000);
});

describe('the file name', () => {
  it('puts the office in capitals after ΔΥΝΑΜΟΛΟΓΙΟ and keeps the ordinal ending', () => {
    expect(rosterEachName({}, '1ος Λόχος', DAY)).toBe('ΔΥΝΑΜΟΛΟΓΙΟ 1ος ΛΟΧΟΣ 09-12-2026.xlsx');
    expect(rosterEachName({}, 'Μονάδα Α', DAY)).toBe('ΔΥΝΑΜΟΛΟΓΙΟ ΜΟΝΑΔΑ Α 09-12-2026.xlsx');
  });
  it('uses the separator and the date format of the copy, and drops its own stem', () => {
    const fileNames = { date: 'Y-m-d' as const, per: { lists: { name: 'ΑΛΛΟ', sep: '_' as const } } };
    expect(rosterEachName({ fileNames }, '2ος Λόχος', DAY)).toBe('ΔΥΝΑΜΟΛΟΓΙΟ 2ος ΛΟΧΟΣ_2026-12-09.xlsx');
  });
  it('has no slash or colon from the office name', () => {
    expect(rosterEachName({}, 'Α/Β: Λόχος', DAY)).not.toMatch(/[\\/:]/);
  });
});

describe('the loop', () => {
  const make = async () => ({ data: Buffer.from('x'), warnings: [] as string[] });
  it('an office with no copy gives a warning and the others still come out, in order', async () => {
    const r = await rosterEach([kidA, kidB], ['kid-b', 'kid-a'], DAY, {
      loadState: async (id) => (id === 'kid-a' ? copy : null),
      make,
    });
    expect(r.files.map((f) => f.name)).toEqual(['ΔΥΝΑΜΟΛΟΓΙΟ 1ος ΛΟΧΟΣ 09-12-2026.xlsx']);
    expect(r.warnings).toEqual(['2ος Λόχος: δεν υπάρχει αντίγραφο, δεν βγήκε Δυναμολόγιο.']);
  });
  it('an error in one office is a warning too; an unknown id is named; equal names do not overwrite', async () => {
    const twin = { ...kidB, name: kidA.name };
    const r = await rosterEach([kidA, twin], ['kid-a', 'kid-b', 'nope'], DAY, {
      loadState: async () => copy,
      make: async (_s, _d) => ({ data: Buffer.from('x'), warnings: ['κάτι'] }),
    });
    expect(r.files.map((f) => f.name)).toEqual([
      'ΔΥΝΑΜΟΛΟΓΙΟ 1ος ΛΟΧΟΣ 09-12-2026.xlsx',
      'ΔΥΝΑΜΟΛΟΓΙΟ 1ος ΛΟΧΟΣ 09-12-2026 (2).xlsx',
    ]);
    expect(r.warnings).toContain('1ος Λόχος: κάτι');
    expect(r.warnings).toContain('Άγνωστο γραφείο: δεν βγήκε Δυναμολόγιο.');
    const bad = await rosterEach([kidA], ['kid-a'], DAY, {
      loadState: async () => {
        throw new Error('σπασμένο');
      },
      make,
    });
    expect(bad.files).toEqual([]);
    expect(bad.warnings[0]).toContain('1ος Λόχος');
  });
});

describe('the words of the dialog', () => {
  const line = (office: ChildOffice, has: boolean) => ({
    office,
    row: has ? { total: 1, apo: 0, kol: 0, avail: 1, guardsN: 0 } : null,
    last: has ? { at: '2026-12-05T10:00:00', file: 'a.gil' } : undefined,
    fresh: { ok: true as const },
  });
  it('follows the level and ticks only offices with a copy', () => {
    const lines = [line(kidA, true), line(kidB, false)];
    expect(eachWord(lines.map((l) => l.office))).toBe('λόχο');
    expect(eachTitle(eachWord(lines.map((l) => l.office)))).toBe('Δυναμολόγιο ανά λόχο');
    expect(eachRows(lines).map((r) => [r.copy, r.at])).toEqual([
      [true, '05/12'],
      [false, ''],
    ]);
    expect(eachWord([{ level: 'unit' }])).toBe('μονάδα');
    expect(eachWord([{ level: 'unit' }, { level: 'company' }])).toBe('γραφείο');
  });
  it('writes the files line and the button word', () => {
    expect(filesLine(['a.xlsx', 'b.xlsx'])).toBe('Αρχεία: «a.xlsx», «b.xlsx»');
    expect(filesLine(['a.xlsx', 'b.xlsx', 'c.xlsx'])).toBe('Αρχεία: «a.xlsx», …');
    expect(saveWord(1)).toBe('Αποθήκευση 1 αρχείου');
    expect(saveWord(3)).toBe('Αποθήκευση 3 αρχείων');
  });
});
