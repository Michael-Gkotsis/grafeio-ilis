// L6.6: «Νούμερα και λίστα στρατιωτών» for an office with no app. The reading rules of the list sheet, the meta row (and how an older
// app reads it), the form with the second sheet (and the numbers-only form, byte for byte as before), the take that keeps people.json,
// the ΑΣΜ check, «Δυναμολόγιο ανά λόχο» from the list, and the words of the screens.
import { describe, it, expect } from 'vitest';
import crypto from 'crypto';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { emptyState } from '../src/core/model/state';
import {
  asmClashes,
  formLayout,
  formMetaCells,
  FORM_V,
  LIST_FIRST_ROW,
  LIST_MAX,
  LIST_SHEET,
  listCheck,
  listState,
  readFormMeta,
  readListRows,
  readOrg,
  readPeopleFile,
  withList,
  XL_FORM_SHEET,
  type ChildOffice,
  type OrgFile,
} from '../src/core/org';
import { carrierName } from '../src/core/org/xlCarrier';
import { formBook } from '../src/main/excelForm';
import { readPeopleList, writePeopleList } from '../src/main/shared/facts/peopleList';
import { takeFilesAsync } from '../src/main/features/org/service';
import { clashesOf } from '../src/main/shared/db/mirror';
import { rosterEach } from '../src/main/features/org/listsEach';
import { signMade } from '../src/main/exports';
import { rosterLists } from '../src/main/excel';
import type { TakeEnv } from '../src/main/features/org/packs';
import { clashRows, fixNote, isDirect, NO_APP_FIX } from '../src/renderer/pages/exchange/model/clashes';
import { eachRows } from '../src/renderer/pages/unit-today/model/rosterEachView';
import { cameWords } from '../src/renderer/features/noapp-office';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gil-list-'));
const self = { id: 'up', level: 'unit' as const, name: 'Μονάδα' };
const kid = { id: 'kid-1', level: 'company' as const, name: 'Φυλάκιο', noApp: true as const };
const orgOf = (c: ChildOffice = kid): OrgFile => ({ self, children: [c], remindDays: 1 });
const TODAY = '2026-12-10';
const NOW = { at: '2026-12-10T10:05:00', today: TODAY };
const env = (dataDir: string): TakeEnv =>
  ({ dataDir, schema: 3, validate: () => null, clock: () => NOW }) as unknown as TakeEnv;
const noAnswer = (async () => null) as never;
const nameOf = () => carrierName(kid.name, self.name, new Date(2026, 11, 10, 10, 5, 0));

const metaOf = (list: boolean, from = '2026-12-08', until = '2026-12-10') => ({
  v: FORM_V as 1,
  kind: 'form' as const,
  to: self.id,
  office: kid.id,
  name: kid.name,
  from,
  until,
  made: NOW.at,
  ...(list && { list: true as const }),
});

async function formOf(list?: Parameters<typeof formBook>[0]['list'], from = '2026-12-08', until = '2026-12-10') {
  const l = formLayout('ΔΥΝΑΜΗ ΤΟΥ ΦΥΛΑΚΙΟΥ ΓΙΑ ΜΟΝΑΔΑ', from, until);
  if (!l.ok) throw new Error(l.error);
  return formBook({
    s: emptyState(),
    date: TODAY,
    layout: l,
    cells: formMetaCells(metaOf(!!list, from, until)),
    ...(list && { list }),
  });
}

describe('numbers-only form', () => {
  it('is byte for byte the file the app made before L6.6', async () => {
    const book = await formOf(undefined, '2026-12-01', '2026-12-10');
    // every part of the zip but `docProps` (the time of writing), hashed; the value was made on main BEFORE this change
    const zip = await JSZip.loadAsync(book);
    const h = crypto.createHash('sha256');
    for (const n of Object.keys(zip.files)
      .filter((k) => !zip.files[k].dir && !k.startsWith('docProps/'))
      .sort()) {
      h.update(n);
      h.update(Buffer.from([0]));
      h.update(await zip.files[n].async('nodebuffer'));
      h.update(Buffer.from([0]));
    }
    expect(h.digest('hex')).toBe('542d7e6caad53d0710d0a1b118de1f4c0a743cc7fc5928294d3cb35004d88635');
  });
});

describe('readListRows', () => {
  const R = (...rows: unknown[][]) => readListRows(rows, TODAY);
  it('skips empty rows, writes names in capitals, keeps the typed ΑΣΜ and reads the state words', () => {
    const r = R(
      ['0123', 'στρ', 'Παπας', 'Γιαννης', ''],
      [null, null, null, null, null],
      ['77', 'ΔΝΕΑΣ', 'Νικου', 'Α', 'κωλυομενος'],
      ['5', '', 'Β', 'Γ', 'ΑΠΩΝ'],
    );
    expect(r.problems).toEqual([]);
    expect(r.rows.map((x) => [x.asm, x.rank, x.last, x.state])).toEqual([
      ['0123', 'ΣΤΡ', 'ΠΑΠΑΣ', 'p'],
      ['77', 'ΔΝΕΑΣ', 'ΝΙΚΟΥ', 'k'],
      ['5', '', 'Β', 'a'],
    ]);
  });
  it('names a row with no ΑΣΜ, a repeated ΑΣΜ (the last row wins) and an unknown state', () => {
    const r = R(
      ['', 'ΣΤΡ', 'Α', 'Β', ''],
      ['1', 'ΣΤΡ', 'Α', 'Β', ''],
      [' 1 ', 'ΣΤΡ', 'Γ', 'Δ', 'ΑΠΩΝ'],
      ['2', 'ΣΤΡ', 'Ε', 'Ζ', 'χαμένος'],
    );
    expect(r.rows.map((x) => [x.asm, x.last, x.state])).toEqual([
      ['1', 'Γ', 'a'],
      ['2', 'Ε', 'u'],
    ]);
    expect(r.problems).toEqual([
      'Γραμμή 4: λείπει το ΑΣΜ.',
      'Γραμμή 6: το ΑΣΜ 1 υπάρχει δύο φορές, μένει η τελευταία γραμμή.',
      'Γραμμή 7 (Ε Ζ): η κατάσταση «χαμένος» δεν είναι γνωστή. Μπήκε χωρίς κατάσταση.',
    ]);
  });
  it('lists at most 20 problems, then «και N ακόμα»', () => {
    const r = readListRows(
      Array.from({ length: 25 }, () => ['', 'ΣΤΡ', 'Α', 'Β', '']),
      TODAY,
    );
    expect(r.problems).toHaveLength(21);
    expect(r.problems[20]).toBe('και 5 ακόμα');
  });
  it('is not hurt by junk', () => {
    expect(readListRows(null, TODAY)).toEqual({ rows: [], problems: [] });
    expect(readListRows([null, 'x', [1, 2, 3, 4, 5]], TODAY).rows).toHaveLength(1);
  });
});

describe('listCheck', () => {
  const rows = readListRows(
    [
      ['1', '', 'Α', 'Β', ''],
      ['2', '', 'Γ', 'Δ', 'ΑΠΩΝ'],
      ['3', '', 'Ε', 'Ζ', 'ΚΩΛΥΟΜΕΝΟΣ'],
    ],
    TODAY,
  ).rows;
  it('says nothing when the counts agree, a warning for each count that differs', () => {
    expect(listCheck(rows, { total: 3, apo: 1, kol: 1, avail: 2, guardsN: 0 }, '2026-12-10')).toEqual([]);
    expect(listCheck(rows, { total: 5, apo: 0, kol: 1, avail: 5, guardsN: 0 }, '2026-12-10')).toEqual([
      'Η λίστα έχει 3 στρατιώτες, ενώ η δύναμη στις 10/12/2026 είναι 5.',
      'Η λίστα έχει 1 απόντα, ενώ στις 10/12/2026 είναι 0.',
    ]);
    expect(listCheck(rows, null, '2026-12-10')).toEqual([]);
  });
});

describe('the meta row', () => {
  it('has the extra row `list` only with the list, and readFormMeta reads it back', () => {
    expect(formMetaCells(metaOf(false))).toHaveLength(7);
    const cells = formMetaCells(metaOf(true));
    expect(cells).toHaveLength(8);
    expect(cells[7]).toEqual(['list', '1']);
    const m = readFormMeta(cells);
    expect(m.ok && m.meta.list).toBe(true);
    const n = readFormMeta(formMetaCells(metaOf(false)));
    expect(n.ok && 'list' in n.meta).toBe(false);
  });
  it('an older app reads only the first 7 rows: it still takes the numbers', () => {
    const old = formMetaCells(metaOf(true)).slice(0, 7);
    const m = readFormMeta(old);
    expect(m.ok).toBe(true);
    expect(m.ok && m.meta.office).toBe('kid-1');
  });
});

describe('the form with the list', () => {
  it('has a second visible sheet with the kept soldiers first and unlocked text cells', async () => {
    const book = await formOf({
      title: 'ΣΤΡΑΤΙΩΤΕΣ: ΦΥΛΑΚΙΟ · ΣΤΙΣ 10/12/2026',
      rows: [{ asm: '0123', rank: 'ΣΤΡ', last: 'ΠΑΠΑΣ', first: 'ΓΙΑΝΝΗΣ', state: 'a' }],
    });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(book);
    expect(wb.worksheets.map((w) => w.name)).toEqual([XL_FORM_SHEET, LIST_SHEET, '_ΓΛ']);
    const ws = wb.getWorksheet(LIST_SHEET)!;
    expect(ws.state).toBe('visible');
    expect(ws.getRow(3).values).toEqual([undefined, 'ΑΣΜ', 'ΒΑΘΜΟΣ', 'ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ', 'ΚΑΤΑΣΤΑΣΗ']);
    expect(ws.getCell('A' + LIST_FIRST_ROW).value).toBe('0123');
    expect(ws.getCell('E' + LIST_FIRST_ROW).value).toBe('ΑΠΩΝ');
    expect(ws.getCell('A' + (LIST_FIRST_ROW + 1)).value).toBeNull();
    expect(ws.getCell('E' + (LIST_FIRST_ROW + 5)).dataValidation.type).toBe('list');
    expect(ws.getCell('B' + (LIST_FIRST_ROW + LIST_MAX - 1)).protection.locked).toBe(false);
    expect(ws.getCell('B' + (LIST_FIRST_ROW + LIST_MAX)).protection?.locked).not.toBe(false);
    expect(ws.getCell('A' + LIST_FIRST_ROW).numFmt).toBe('@');
  }, 30_000);
});

/** A clerk's work: numbers on ΔΥΝΑΜΗ and soldiers on ΣΤΡΑΤΙΩΤΕΣ. */
async function fill(book: Buffer, days: number[][], soldiers: string[][]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(book);
  const ws = wb.getWorksheet(XL_FORM_SHEET)!;
  days.forEach((r, i) => {
    [2, 3, 4, 6].forEach((c, k) => {
      ws.getRow(5 + i).getCell(c).value = r[k] as never;
    });
  });
  const ls = wb.getWorksheet(LIST_SHEET)!;
  soldiers.forEach((r, i) => {
    r.forEach((v, k) => {
      ls.getRow(LIST_FIRST_ROW + i).getCell(k + 1).value = v;
    });
  });
  return Buffer.from(await wb.xlsx.writeBuffer());
}
const put = (dir: string, buf: Buffer) => {
  const f = path.join(dir, nameOf());
  fs.writeFileSync(f, buf);
  return f;
};
const BLANK = { title: 'ΣΤΡΑΤΙΩΤΕΣ', rows: [] };

describe('the take', () => {
  it('keeps people.json, says the count and warns when it does not agree with the numbers', async () => {
    const dir = tmp();
    const f = put(
      dir,
      await fill(
        await formOf(BLANK),
        [
          [3, 1, 0, 0],
          [3, 1, 0, 0],
          [3, 0, 0, 0],
        ],
        [
          ['01', 'ΣΤΡ', 'Α', 'Β', ''],
          ['02', 'ΣΤΡ', 'Γ', 'Δ', 'ΑΠΩΝ'],
        ],
      ),
    );
    const r = await takeFilesAsync(env(dir), orgOf({ ...kid, list: true }), [f], noAnswer);
    expect(r.lines[0].status).toBe('new');
    expect(r.lines[0].text).toBe(
      'Φυλάκιο: πήρα τα νούμερα 3 ημερών από Excel. Λίστα: 2 στρατιώτες. Η λίστα έχει 2 στρατιώτες, ενώ η δύναμη στις 10/12/2026 είναι 3. Η λίστα έχει 1 απόντα, ενώ στις 10/12/2026 είναι 0.',
    );
    expect(r.org.children[0].last).toEqual({ at: NOW.at, file: nameOf(), form: true, list: 2 });
    const kept = readPeopleList(dir, 'kid-1')!;
    expect(kept.day).toBe('2026-12-10');
    expect(kept.rows.map((x) => [x.asm, x.state])).toEqual([
      ['01', 'p'],
      ['02', 'a'],
    ]);
  }, 30_000);
  it('a form with an empty list keeps the old list; a list alone is still a take', async () => {
    const dir = tmp();
    writePeopleList(dir, 'kid-1', {
      v: 1,
      day: '2026-12-01',
      at: 'x',
      file: 'y',
      rows: [{ asm: '9', rank: '', last: 'Χ', first: 'Ψ', state: 'p' }],
    });
    const withLast = orgOf({
      ...kid,
      list: true,
      last: { at: '2026-12-01T09:00:00', file: 'old.xlsx', form: true, list: 1 },
    });
    const numbers = put(dir, await fill(await formOf(BLANK), [[3, 0, 0, 0]], []));
    const r1 = await takeFilesAsync(env(dir), withLast, [numbers], noAnswer);
    expect(r1.lines[0].status).toBe('new');
    expect(readPeopleList(dir, 'kid-1')!.rows.map((x) => x.asm)).toEqual(['9']);
    expect(r1.org.children[0].last?.list).toBe(1);
    const dir2 = tmp();
    const only = put(dir2, await fill(await formOf(BLANK), [], [['7', 'ΣΤΡ', 'Α', 'Β', '']]));
    const r2 = await takeFilesAsync(env(dir2), orgOf({ ...kid, list: true }), [only], noAnswer);
    expect(r2.lines[0].status).toBe('new');
    expect(r2.lines[0].text).toBe('Φυλάκιο: το έντυπο δεν έχει νούμερα ακόμα. Λίστα: 1 στρατιώτης.');
    expect(readPeopleList(dir2, 'kid-1')!.rows).toHaveLength(1);
  }, 30_000);
  it('a numbers-only form writes no people.json and the line is as before', async () => {
    const dir = tmp();
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await formOf(undefined, '2026-12-10', '2026-12-10'));
    wb.getWorksheet(XL_FORM_SHEET)!.getRow(5).getCell(2).value = 3;
    const f = put(dir, Buffer.from(await wb.xlsx.writeBuffer()));
    const r = await takeFilesAsync(env(dir), orgOf(), [f], noAnswer);
    expect(r.lines[0].text).toBe('Φυλάκιο: πήρα τα νούμερα 1 μέρας από Excel.');
    expect(r.org.children[0].last).toEqual({ at: NOW.at, file: nameOf(), form: true });
    expect(readPeopleList(dir, 'kid-1')).toBeNull();
  }, 30_000);
});

describe('files and org.json', () => {
  it('readPeopleFile never throws and drops junk rows', () => {
    expect(readPeopleFile(null)).toBeNull();
    expect(readPeopleFile({ v: 2 })).toBeNull();
    const r = readPeopleFile({
      v: 1,
      day: '2026-12-10',
      at: 'a',
      file: 'f',
      rows: [{ asm: '1', last: 'Α', state: 'k' }, { last: 'x' }, 5],
    })!;
    expect(r.rows).toEqual([{ asm: '1', rank: '', last: 'Α', first: '', state: 'k' }]);
  });
  it('`list` and `last.list` survive readOrg; `withList` turns the choice on and off', () => {
    const org = orgOf({ ...kid, list: true, last: { at: NOW.at, file: 'f', form: true, list: 52 } });
    const back = readOrg(JSON.parse(JSON.stringify(org)), () => 'new');
    expect(back.children[0].list).toBe(true);
    expect(back.children[0].last?.list).toBe(52);
    expect(withList({ ...kid, list: true }, false)).toEqual(kid);
    expect(withList(kid, true).list).toBe(true);
    // an office with an app never keeps the mark
    expect(
      readOrg({ ...org, children: [{ ...org.children[0], noApp: undefined }] }, () => 'new').children[0].list,
    ).toBeUndefined();
  });
});

describe('the ΑΣΜ check with a list', () => {
  const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
  it('a noApp child with people.json joins the search; a noApp office with no list does not', async () => {
    const data = tmp();
    writePeopleList(data, 'kid-1', {
      v: 1,
      day: '2026-12-09',
      at: 'x',
      file: 'y',
      rows: [{ asm: '100222', rank: 'ΣΤΡ', last: 'ΠΑΠΑΣ', first: 'ΓΙΑΝΝΗΣ', state: 'p' }],
    });
    const other = { id: 'kid-2', level: 'company' as const, name: 'Λόχος 2' };
    const none = { ...kid, id: 'kid-3', name: 'Χωρίς λίστα' };
    // `loadMirror` of kid-2 finds no copy: the clash needs two offices, so a second noApp list is used instead
    writePeopleList(data, 'kid-4', {
      v: 1,
      day: '2026-12-08',
      at: 'x',
      file: 'y',
      rows: [{ asm: '100222', rank: 'ΛΧΙΑΣ', last: 'ΠΑΠΑΣ', first: 'Γ', state: 'k' }],
    });
    const kid4 = { ...kid, id: 'kid-4', name: 'Άλλο Φυλάκιο' };
    const r = await clashesOf(data, WASM, [kid, other, none, kid4], TODAY);
    expect(r).toHaveLength(1);
    expect(r[0].rows.map((x) => [x.officeId, x.noApp, x.at])).toEqual([
      ['kid-1', true, '2026-12-09'],
      ['kid-4', true, '2026-12-08'],
    ]);
  });
  it('the screen gives no order button for such a row and says why', () => {
    const [c] = asmClashes(
      [
        {
          id: 'a',
          name: 'A',
          people: listState(emptyState().settings, [{ asm: '1', rank: 'ΣΤΡ', last: 'Α', first: 'Β', state: 'p' }])
            .people,
          noApp: true,
        },
        {
          id: 'b',
          name: 'B',
          people: listState(emptyState().settings, [{ asm: '1', rank: 'ΣΤΡ', last: 'Α', first: 'Β', state: 'p' }])
            .people,
        },
      ],
      TODAY,
    );
    const rows = clashRows([c])[0].rows;
    expect(rows.map(isDirect)).toEqual([false, true]);
    expect(fixNote(rows[0])).toBe(NO_APP_FIX);
    expect(NO_APP_FIX).toBe('Γραφείο χωρίς εφαρμογή: διόρθωσέ το στο επόμενο Excel.');
  });
});

describe('«Δυναμολόγιο ανά λόχο» from the list', () => {
  it('makes the book from the unit settings and the people of the list; the roster view offers only an office with a list', async () => {
    const rows = [
      { asm: '1', rank: 'ΣΤΡ', last: 'ΠΑΠΑΣ', first: 'ΓΙΑΝΝΗΣ', state: 'p' as const },
      { asm: '2', rank: 'ΣΤΡ', last: 'ΝΙΚΟΥ', first: 'ΑΝΑΣΤΑΣΙΟΣ', state: 'a' as const },
    ];
    const state = listState(emptyState().settings, rows);
    expect(state.people.map((p) => [p.id, p.asm, p.active])).toEqual([
      [1, '1', true],
      [2, '2', true],
    ]);
    const made = async (s: typeof state, d: string) => {
      const m = await rosterLists(s, d);
      const b = await signMade(m.data, s, 'roster', m.marks, undefined, undefined, d);
      return { data: b.data, warnings: b.warnings };
    };
    const r = await rosterEach([{ ...kid, list: true }], ['kid-1'], '2026-12-10', {
      loadState: async () => state,
      make: made,
    });
    expect(r.files).toHaveLength(1);
    expect(r.files[0].data.length).toBeGreaterThan(1000);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(r.files[0].data);
    const texts = wb.worksheets.flatMap((w) => {
      const out: string[] = [];
      w.eachRow((row) => row.eachCell((c) => out.push(String(c.value ?? ''))));
      return out;
    });
    expect(texts.some((t) => t.includes('ΠΑΠΑΣ'))).toBe(true);
    const line = (office: ChildOffice) => ({ office, row: null, fresh: { ok: true as const } });
    const withL = {
      ...kid,
      id: 'a',
      list: true as const,
      last: { at: '2026-12-10T10:00:00', file: 'f', form: true as const, list: 2 },
    };
    const noL = { ...kid, id: 'b', last: { at: '2026-12-10T10:00:00', file: 'f', form: true as const } };
    expect(eachRows([line(withL), line(noL)]).map((x) => [x.id, x.copy])).toEqual([['a', true]]);
  }, 60_000);
});

describe('the words', () => {
  it('the exchange cell says the list', () => {
    expect(cameWords('2026-12-17T10:05:00', 52)).toBe('από Excel 17/12 10:05 · λίστα 52');
    expect(cameWords('2026-12-17T10:05:00')).toBe('από Excel 17/12 10:05');
  });
});
