// L6.3: an office below with NO app, «numbers only». The Excel form (made by `formBook`, filled like a clerk would, read back by the
// app's own reader), the rules of a take (`takeForm`), the kept sums (`sums.json`, newest wins), the numbers of «Σήμερα · Όλη η
// Μονάδα» (`officeRowsOf`), the shared folder (an empty form stays, a good one moves, no answer is ever written) and the places
// that must skip such an office quietly.
import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { emptyState } from '../src/core/model/state';
import {
  answerOf,
  formLayout,
  formMetaCells,
  FORM_V,
  readOrg,
  readSums,
  XL_FORM_SHEET,
  type OrgFile,
} from '../src/core/org';
import { treeOf } from '../src/core/org/relay';
import { carrierName } from '../src/core/org/xlCarrier';
import { formBook } from '../src/main/excelForm';
import { makeNoApp } from '../src/main/features/org/invite';
import { READ_DIR } from '../src/main/features/org/names';
import { pollFolderAsync, takeFilesAsync } from '../src/main/features/org/service';
import { writeAnswer } from '../src/main/features/org/receipts';
import { readSumsFile } from '../src/main/shared/facts/sums';
import { officeRowsOf } from '../src/main/shared/db/mirror';
import type { TakeEnv } from '../src/main/features/org/packs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gil-noapp-'));
const self = { id: 'up', level: 'unit' as const, name: 'Μονάδα' };
const kid = { id: 'kid-1', level: 'company' as const, name: 'Φυλάκιο', noApp: true as const };
const orgOf = (): OrgFile => ({ self, children: [kid], remindDays: 1 });
const TODAY = '2026-12-10';
const NOW = { at: '2026-12-10T10:05:00', today: TODAY };
const env = (dataDir: string, clock = NOW): TakeEnv =>
  ({ dataDir, schema: 3, validate: () => null, clock: () => clock }) as unknown as TakeEnv;
const nameOf = (d = new Date(2026, 11, 10, 10, 5, 0)) => carrierName(kid.name, self.name, d);
const noAnswer = (async () => null) as never;

/** The form of office `kid` for `to`, as `orgFormMake` makes it (the pieces that need no Electron). */
async function formOf(from: string, until: string, to = self.id): Promise<Buffer> {
  const l = formLayout('ΔΥΝΑΜΗ ΤΟΥ ΦΥΛΑΚΙΟΥ ΓΙΑ ΜΟΝΑΔΑ', from, until);
  if (!l.ok) throw new Error(l.error);
  const cells = formMetaCells({
    v: FORM_V,
    kind: 'form',
    to,
    office: kid.id,
    name: kid.name,
    from,
    until,
    made: NOW.at,
  });
  return formBook({ s: emptyState(), date: TODAY, layout: l, cells });
}

/** What a clerk does: types numbers in the white cells (`rows[i]` = ΔΥΝΑΜΗ, ΑΠΟΝΤΕΣ, ΚΩΛΥΟΜΕΝΟΙ, ΣΕ ΥΠΗΡΕΣΙΑ of the i-th day). */
async function fill(book: Buffer, rows: (number | string | null)[][]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(book);
  const ws = wb.getWorksheet(XL_FORM_SHEET)!;
  rows.forEach((r, i) => {
    const row = ws.getRow(5 + i);
    [2, 3, 4, 6].forEach((c, k) => {
      row.getCell(c).value = r[k] as never;
    });
  });
  return Buffer.from(await wb.xlsx.writeBuffer());
}

const put = (dir: string, buf: Buffer, name = nameOf()) => {
  const f = path.join(dir, name);
  fs.writeFileSync(f, buf);
  return f;
};

describe('the form', () => {
  it('has the visible sheet, a very hidden meta sheet, locked dates and a formula for ΔΙΑΘΕΣΙΜΟΙ', async () => {
    const book = await formOf('2026-12-04', '2026-12-10');
    const JSZip = (await import('jszip')).default;
    const zip = await JSZip.loadAsync(book);
    expect(await zip.file('xl/workbook.xml')!.async('string')).toMatch(/name="_ΓΛ"[^>]*state="veryHidden"/);
    const sheet = await zip.file(/sheet1\.xml$/)[0].async('string');
    expect(sheet).toMatch(/<sheetProtection/);
    expect(sheet).not.toMatch(/password|hashValue/i);
    expect(sheet).toMatch(/<f>IF\(B5=&quot;&quot;,&quot;&quot;,B5-C5\)<\/f>/);
    expect(sheet).toMatch(/type="whole"/);
  });
  it('62 days stay under 40 KB', async () => {
    const book = await formOf('2026-10-10', '2026-12-10');
    expect(book.length).toBeLessThan(40 * 1024);
  });
  it('more than 62 days or a wrong order has no layout', () => {
    expect(formLayout('x', '2026-09-01', '2026-12-10').ok).toBe(false);
    expect(formLayout('x', '2026-12-10', '2026-12-01').ok).toBe(false);
  });
});

describe('the take', () => {
  it('a filled form gives the days, a line in Greek and `last.form`; the formula column is recomputed', async () => {
    const dir = tmp();
    const f = put(
      dir,
      await fill(await formOf('2026-12-08', '2026-12-10'), [
        [20, 2, 1, 3],
        [20, 3, 1, 3],
        [21, 0, 0, 0],
      ]),
    );
    const r = await takeFilesAsync(env(dir), orgOf(), [f], noAnswer);
    expect(r.lines[0]).toMatchObject({ status: 'new', text: 'Φυλάκιο: πήρα τα νούμερα 3 ημερών από Excel.' });
    expect(r.org.children[0].last).toEqual({ at: NOW.at, file: nameOf(), form: true });
    const sums = readSumsFile(dir, 'kid-1')!;
    expect(sums.days['2026-12-09']).toEqual({ total: 20, apo: 3, kol: 1, avail: 17, guardsN: 3 });
    expect(sums.days['2026-12-10']).toMatchObject({ total: 21, avail: 21 });
  });
  it('a day left empty is no day; bad rows are named (3 first, then «και N ακόμα»)', async () => {
    const dir = tmp();
    const rows = [
      [20, 2, 1, 3],
      [null, null, null, null],
      ['x', 1, 1, 1],
      [5, 9, 0, 0],
      [-1, 0, 0, 0],
      ['', '', '', ''],
    ];
    const f = put(dir, await fill(await formOf('2026-12-05', '2026-12-10'), rows));
    const r = await takeFilesAsync(env(dir), orgOf(), [f], noAnswer);
    expect(r.lines[0].status).toBe('new');
    expect(r.lines[0].text).toMatch(/^Φυλάκιο: πήρα τα νούμερα 1 μέρας από Excel\. 3 γραμμές δεν μπήκαν: /);
    expect(Object.keys(readSumsFile(dir, 'kid-1')!.days)).toEqual(['2026-12-05']);
  });
  it('an empty form is `old` and writes nothing', async () => {
    const dir = tmp();
    const f = put(dir, await formOf('2026-12-08', '2026-12-10'));
    const r = await takeFilesAsync(env(dir), orgOf(), [f], noAnswer);
    expect(r.lines[0]).toMatchObject({ status: 'old', text: 'Φυλάκιο: το έντυπο δεν έχει νούμερα ακόμα.' });
    expect(readSumsFile(dir, 'kid-1')).toBeNull();
    expect(r.org.children[0].last).toBeUndefined();
  });
  it('a form for another office, or from an office that is not on the list of offices with no app, is refused', async () => {
    const dir = tmp();
    const other = put(
      dir,
      await fill(await formOf('2026-12-10', '2026-12-10', 'zz'), [[5, 0, 0, 0]]),
      'a προς b 10-12-2026 100000.xlsx',
    );
    const r1 = await takeFilesAsync(env(dir), orgOf(), [other], noAnswer);
    expect(r1.lines[0]).toMatchObject({ status: 'refused', text: 'Το έντυπο είναι για άλλο γραφείο.' });
    const mine = put(dir, await fill(await formOf('2026-12-10', '2026-12-10'), [[5, 0, 0, 0]]));
    const withApp: OrgFile = { ...orgOf(), children: [{ ...kid, noApp: undefined }] };
    const r2 = await takeFilesAsync(env(dir), withApp, [mine], noAnswer);
    expect(r2.lines[0].text).toBe('Το έντυπο είναι για γραφείο που δεν είναι στη λίστα σου χωρίς εφαρμογή.');
  });
  it('the newest take wins for each day; other days stay', async () => {
    const dir = tmp();
    const a = put(
      dir,
      await fill(await formOf('2026-12-09', '2026-12-10'), [
        [20, 1, 0, 0],
        [20, 2, 0, 0],
      ]),
      nameOf(),
    );
    await takeFilesAsync(env(dir), orgOf(), [a], noAnswer);
    const later = { at: '2026-12-10T12:00:00', today: TODAY };
    const b = put(
      dir,
      await fill(await formOf('2026-12-10', '2026-12-10'), [[22, 4, 0, 0]]),
      'x προς y 10-12-2026 120000.xlsx',
    );
    await takeFilesAsync(env(dir, later), orgOf(), [b], noAnswer);
    const days = readSumsFile(dir, 'kid-1')!.days;
    expect(days['2026-12-09'].total).toBe(20);
    expect(days['2026-12-10']).toMatchObject({ total: 22, apo: 4, avail: 18 });
  });
  it('a bad sums file reads as none', () => {
    expect(readSums({ v: 99 })).toBeNull();
    expect(readSums('junk')).toBeNull();
  });
});

describe('numbers for the unit', () => {
  it('officeRowsOf reads sums.json for the day; a missing day is a null row; no copy is opened', async () => {
    const dir = tmp();
    const f = put(dir, await fill(await formOf('2026-12-10', '2026-12-10'), [[20, 2, 1, 3]]));
    await takeFilesAsync(env(dir), orgOf(), [f], noAnswer);
    const org = { ...orgOf(), children: [{ ...kid, last: { at: NOW.at, file: 'f', form: true as const } }] };
    const hit = await officeRowsOf(dir, '/nonexistent.wasm', org.children, TODAY, 1);
    expect(hit[0].row).toEqual({ total: 20, apo: 2, kol: 1, avail: 18, guardsN: 3 });
    const miss = await officeRowsOf(dir, '/nonexistent.wasm', org.children, '2026-12-01', 1);
    expect(miss[0].row).toBeNull();
  });
});

describe('the shared folder and the quiet skips', () => {
  it('an empty form stays in the folder; a filled one moves to Διαβάστηκαν; no answer file is written', async () => {
    const folder = tmp();
    const dir = tmp();
    const empty = put(folder, await formOf('2026-12-08', '2026-12-10'));
    const r1 = await pollFolderAsync(env(dir), orgOf(), folder, noAnswer);
    expect(r1.lines[0].status).toBe('old');
    expect(fs.existsSync(empty)).toBe(true);
    fs.writeFileSync(empty, await fill(await formOf('2026-12-08', '2026-12-10'), [[20, 2, 1, 3]]));
    const r2 = await pollFolderAsync(env(dir), r1.org, folder, noAnswer);
    expect(r2.lines[0].status).toBe('new');
    expect(fs.existsSync(path.join(folder, READ_DIR, nameOf()))).toBe(true);
    expect(fs.readdirSync(folder).filter((n) => n.endsWith('.gila'))).toEqual([]);
  });
  it('a carrier is told from a form by the marker: a form for this office never goes to the package path', async () => {
    const dir = tmp();
    const f = put(dir, await fill(await formOf('2026-12-10', '2026-12-10'), [[5, 0, 0, 0]]));
    const r = await takeFilesAsync(env(dir), orgOf(), [f], noAnswer);
    expect(r.lines[0].status).toBe('new');
    expect(fs.existsSync(path.join(dir, 'orgs', 'kid-1', 'ilh.db'))).toBe(false);
  });
  it('no answer, no relay line, and the answer of a child with no app is refused', () => {
    const c = { ...kid, seq: { base: 'b', n: 1 }, needFull: true as const };
    expect(answerOf(c)).toBeNull();
    const org: OrgFile = { ...orgOf(), children: [kid] };
    // L6.4 (replaces the L6.3 rule «never in the tree»): it is in the tree, marked noApp, so the office above shows its numbers
    expect(treeOf(org)).toEqual([{ id: kid.id, level: kid.level, name: kid.name, up: self.id, noApp: true }]);
    const w = writeAnswer(tmp(), org, kid.id, NOW.at, 't');
    expect(JSON.stringify(w)).toMatch(/δεν έχει εφαρμογή/);
  });
  it('readOrg keeps `noApp` and `last.form` only when true', () => {
    const o = readOrg(
      {
        self,
        children: [
          { id: 'a', level: 'company', name: 'A', noApp: true, last: { at: NOW.at, file: 'f', form: true } },
          { id: 'b', level: 'company', name: 'B', noApp: 'yes', last: { at: NOW.at, file: 'f', form: 1 } },
        ],
      },
      () => 'x',
    );
    expect(o.children[0]).toMatchObject({ noApp: true, last: { form: true } });
    expect(o.children[1].noApp).toBeUndefined();
    expect(o.children[1].last?.form).toBeUndefined();
  });
});

describe('a new office with no app', () => {
  it('is marked `noApp`, takes the next tier down, and a twin name is refused', () => {
    const base: OrgFile = { self: { ...self, name: 'Μονάδα' }, children: [], remindDays: 1 };
    const r = makeNoApp(base, 'Φυλάκιο Β');
    expect(r.ok && r.org.children[0].noApp).toBe(true);
    if (!r.ok) return;
    const again = makeNoApp(r.org, ' φυλάκιο β ');
    expect(again).toEqual({ ok: false, error: 'Υπάρχει ήδη γραφείο με αυτό το όνομα.' });
  });
  it('an empty own name is refused first', () => {
    const r = makeNoApp({ self: { ...self, name: '' }, children: [], remindDays: 1 }, 'Χ');
    expect(r.ok).toBe(false);
  });
});
