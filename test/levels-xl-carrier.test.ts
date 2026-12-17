// L6.2: «Στείλε ως Excel…» and the take of an Excel package. The book (two readable sheets + a very hidden data sheet),
// the read back (same bytes as the `.gil`, sha1 checked), a plain Excel refused, and the shared folder (a package for
// another office stays, one for this office is taken and moves to «Διαβάστηκαν»).
import { describe, it, expect, beforeAll } from 'vitest';
import ExcelJS from 'exceljs';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { Store } from '../src/main/db';
import { SCHEMA_VERSION } from '../src/main/shared/db/schema';
import { makePack, type TakeEnv } from '../src/main/features/org/packs';
import { carrierFilesIn, pollFolderAsync, takeFilesAsync } from '../src/main/features/org/service';
import { READ_DIR } from '../src/main/features/org/names';
import { unwrapCarrier } from '../src/main/features/org/xlTake';
import { carrierBook } from '../src/main/excelCarrier';
import { Workbook } from '../src/main/shared/excel/xlsx';
import { carrierCells, carrierName, XL_DATA_SHEET } from '../src/core/org/xlCarrier';
import { daySums, officeRow, type OrgFile, type PackMeta, type UnitSumLine } from '../src/core/org';
import type { AppState } from '../src/shared/domain';
import { fakePeople } from './fixtures';
import { apply } from '../src/shared/commands';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gil-xl-'));
const self = { id: 'up', level: 'unit' as const, name: 'Μονάδα' };
const kid = { id: 'kid-1', level: 'company' as const, name: '1ος Λόχος' };
const DAY = '2026-12-09';
const orgOf = (): OrgFile => ({ self, children: [kid], remindDays: 1 });
const meta: PackMeta = { v: 1, from: kid, to: self, at: DAY + 'T10:00:00', schema: SCHEMA_VERSION, appVersion: 't' };
let dbBytes: Buffer;
let state: AppState;
let validate: TakeEnv['validate'];
const env = (dataDir: string): TakeEnv => ({ dataDir, schema: SCHEMA_VERSION, validate });

beforeAll(async () => {
  const dir = tmp();
  const st = new Store(dir, WASM);
  await st.open();
  const rows = fakePeople(5).map(({ id, active, ...p }) => p);
  const ctx = { today: DAY, newId: () => Math.random().toString(36).slice(2) };
  st.commit(apply(st.state, { t: 'importPeople', rows, source: 't', deactivateMissing: false }, ctx).state);
  st.flush();
  dbBytes = fs.readFileSync(path.join(dir, 'ilh.db'));
  validate = (f) => st.validate(f);
  state = st.state;
});

/** What `xlSend.ts` does, with the pieces that need no Electron. */
async function carrierOf(gil: Buffer, lines: UnitSumLine[] = []): Promise<Buffer> {
  const own: UnitSumLine = { office: kid, row: officeRow(state, DAY), last: { at: meta.at, file: '' } };
  return carrierBook({
    s: state,
    date: DAY,
    name: kid.name,
    lines: [own, ...lines],
    days: daySums(state, '2026-11-26', DAY).reverse(),
    cells: carrierCells(gil.toString('base64'), crypto.createHash('sha1').update(gil).digest('hex'), {
      from: kid.name,
      to: self.name,
      at: meta.at,
    }),
  });
}
const nameOf = () => carrierName(kid.name, self.name, new Date(2026, 11, 9, 10, 0, 0));

describe('the book', () => {
  it('has the two readable sheets, then a very hidden data sheet; ΗΜΕΡΕΣ has 14 days, newest first', async () => {
    const book = await carrierOf(makePack(meta, dbBytes));
    const wb = await Workbook.open(book);
    expect(wb.sheetNames()).toEqual(['ΣΥΓΚΕΝΤΡΩΤΙΚΗ ΔΥΝΑΜΗ', 'ΗΜΕΡΕΣ', XL_DATA_SHEET]);
    const xml = await (await zipOf(book)).file('xl/workbook.xml')!.async('string');
    expect(xml).toMatch(/name="_ΓΛ"[^>]*state="veryHidden"/);
    const days = await wb.sheet('ΗΜΕΡΕΣ');
    expect(days.get('A3')).toBe('ΗΜΕΡΟΜΗΝΙΑ');
    expect(days.get('A4')).toBe('09/12/2026');
    expect(days.get('A17')).toBe('26/11/2026');
    expect(days.get('A18')).toBeNull();
    const sum = await wb.sheet('ΣΥΓΚΕΝΤΡΩΤΙΚΗ ΔΥΝΑΜΗ');
    expect(sum.get('B4')).toBe('1ος ΛΟΧΟΣ'); // the own office is the first row
  });
  it('every cell of the data sheet is a string, also one that starts with «=» or «+»', async () => {
    const book = await carrierBook({
      s: state,
      date: DAY,
      name: 'Χ',
      lines: [],
      days: [],
      cells: [
        ['=1+1', '+5'],
        ['-3', '007'],
      ],
    });
    const ws = await (await Workbook.open(book)).sheet(XL_DATA_SHEET);
    expect([ws.get('A1'), ws.get('B1'), ws.get('A2'), ws.get('B2')]).toEqual(['=1+1', '+5', '-3', '007']);
    expect(ws.hasFormula('A1')).toBe(false);
    const x = await zipOf(book);
    const sheet = await x.file(/sheet3\.xml$/)[0].async('string');
    expect(sheet).not.toMatch(/<f>|<f /);
    expect(sheet).not.toMatch(/t="n"/);
  });
});

describe('the take', () => {
  it('the bytes inside are the package; the copy taken equals the one from the .gil', async () => {
    const gil = makePack(meta, dbBytes);
    const u = await unwrapCarrier(await carrierOf(gil));
    expect(u.ok && u.bytes.equals(gil)).toBe(true);
    const dir = tmp();
    const xl = path.join(dir, nameOf());
    fs.writeFileSync(xl, await carrierOf(gil));
    const plain = path.join(dir, 'a.gil');
    fs.writeFileSync(plain, gil);
    const a = tmp();
    const b = tmp();
    const rx = await takeFilesAsync(env(a), orgOf(), [xl], (async () => null) as never);
    const rg = await takeFilesAsync(env(b), orgOf(), [plain], (async () => null) as never);
    expect(rx.lines[0]).toMatchObject({ file: nameOf(), status: 'new' });
    expect(rg.lines[0].status).toBe('new');
    expect(rx.org.children[0].last).toEqual({ ...rg.org.children[0].last, file: nameOf() });
    const live = (d: string) => fs.readFileSync(path.join(d, 'orgs', 'kid-1', 'ilh.db'));
    expect(live(a).equals(live(b))).toBe(true);
  });
  it('a cell that was changed (sha1 or length) is refused with a Greek line', async () => {
    const gil = makePack(meta, dbBytes);
    const cells = carrierCells(gil.toString('base64'), '0'.repeat(40), { from: 'a', to: 'b', at: meta.at });
    const book = await carrierBook({ s: state, date: DAY, name: 'Χ', lines: [], days: [], cells });
    expect(await unwrapCarrier(book)).toEqual({ ok: false, error: 'Το αρχείο Excel άλλαξε μετά την αποστολή.' });
    const cut = carrierCells(gil.toString('base64'), '0'.repeat(40), { from: 'a', to: 'b', at: meta.at });
    cut.pop();
    const r = await unwrapCarrier(
      await carrierBook({ s: state, date: DAY, name: 'Χ', lines: [], days: [], cells: cut }),
    );
    expect(r).toEqual({ ok: false, error: 'Το αρχείο Excel δεν έχει όλο το πακέτο.' });
  });
  it('a plain Excel and junk are refused: «δεν είναι πακέτο της εφαρμογής»', async () => {
    const wb = new ExcelJS.Workbook();
    wb.addWorksheet('Φύλλο1').getCell('A1').value = 'x';
    const plain = Buffer.from(await wb.xlsx.writeBuffer());
    const bad = { ok: false, error: 'Το αρχείο Excel δεν είναι πακέτο της εφαρμογής.' };
    expect(await unwrapCarrier(plain)).toEqual(bad);
    expect(await unwrapCarrier(Buffer.from('junk'))).toEqual(bad);
    const dir = tmp();
    const f = path.join(dir, 'ΛΟΧΟΣ προς Μονάδα 09-12-2026 100000.xlsx');
    fs.writeFileSync(f, plain);
    const r = await takeFilesAsync(env(tmp()), orgOf(), [f], (async () => null) as never);
    expect(r.lines[0]).toMatchObject({ status: 'refused', text: bad.error });
  });
});

describe('the shared folder', () => {
  it('a carrier for another office stays; one for this office is taken and moves to Διαβάστηκαν', async () => {
    const folder = tmp();
    const mine = path.join(folder, nameOf());
    const other = path.join(folder, carrierName('2ος Λόχος', 'Άλλο', new Date(2026, 11, 9, 10, 0, 0)));
    fs.writeFileSync(mine, await carrierOf(makePack(meta, dbBytes)));
    fs.writeFileSync(other, await carrierOf(makePack({ ...meta, to: { ...self, id: 'zz' } }, dbBytes)));
    fs.writeFileSync(path.join(folder, 'Πίνακας.xlsx'), 'not a package'); // no « προς »: never opened
    expect(
      carrierFilesIn(folder)
        .map((f) => path.basename(f))
        .sort(),
    ).toHaveLength(2);
    const r = await pollFolderAsync(env(tmp()), orgOf(), folder, (async () => null) as never);
    expect(r.lines.map((l) => [l.file, l.status])).toEqual([[nameOf(), 'new']]);
    expect(fs.existsSync(other)).toBe(true);
    expect(fs.existsSync(mine)).toBe(false);
    expect(fs.existsSync(path.join(folder, READ_DIR, nameOf()))).toBe(true);
    expect(fs.existsSync(path.join(folder, 'Πίνακας.xlsx'))).toBe(true);
  });
});

async function zipOf(buf: Buffer) {
  const JSZip = (await import('jszip')).default;
  return JSZip.loadAsync(buf);
}
