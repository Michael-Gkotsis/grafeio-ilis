// PR 2.20b (sim P-022): the duty check of the unit has one sheet per month; one reading takes every month sheet with the
// same columns, and a write puts each day in the sheet of its month. Fake names only.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { apply, type Ctx } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import type { RawSheet } from '../src/shared/roster';
import { bestFor, dutiesCmd, planDuties, planDutiesWrite, type SourceBinding } from '../src/shared/sources';
import { mergeDutyPlans, otherMonthSheets, readSheetsText } from '../src/core/excel-in/dutyMonths';
import { writeGroupMonths } from '../src/main/dutyMonthsWrite';
import { readBook, type SourceMeta } from '../src/main/sources';
import { Workbook, colName } from '../src/main/xlsx';
import { fakeState } from './fixtures';

const TODAY = '2026-12-20';
const ctx: Ctx = { today: TODAY, newId: () => 'd1' };
const C1 = 12; // column of the 1st (from 0)

/** A month sheet like sample 03; `shift` puts extra columns before the days (another layout). */
function monthSheet(s: AppState, name: string, title: string, cells: Record<string, string> = {}, shift = 0): RawSheet {
  const days = Array.from({ length: 31 }, (_, i) => String(i + 1));
  const pad = Array.from({ length: shift }, () => 'Χ');
  return {
    name,
    rows: [
      [title],
      [
        'Α/Α',
        'ΒΘΜ',
        'Ο-Σ',
        'ΕΠΩΝΥΜΟ',
        'ΟΝΟΜΑ',
        'ΘΑΛΑΜΟΣ',
        'ΑΡΓΕΙΑ',
        'ΚΑΘΗΜΕΡΙΝΗ',
        'ΣΥΝΟΛΟ',
        'ΣΚΟΠΙΑ',
        'ΜΑΓΕΙΡΕΙΑ',
        'ΘΑΛΑΜΟΦΥΛΑΚΑΣ',
        ...pad,
        ...days,
      ],
      ...s.people
        .slice(0, 6)
        .map((p, i) => [
          i + 1,
          p.rank,
          p.spec,
          p.last,
          p.first,
          p.room,
          0,
          0,
          0,
          0,
          0,
          0,
          ...pad,
          ...days.map((d) => cells[i + ':' + d] || null),
        ]),
    ],
  };
}
const NOV = 'ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ΝΟΕΜΒΡΙΟΥ 2026';
const DEC = 'ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ΔΕΚΕΜΒΡΙΟΥ 2026';
const bindOf = (sh: RawSheet): SourceBinding => {
  const x = bestFor('duties', [sh])!;
  return { file: 'x.xlsx', sheet: sh.name, header: x.header, cols: x.cols, write: true };
};

describe('PR 2.20b: one reading takes every month sheet', () => {
  const s = fakeState(12);
  const nov = monthSheet(s, 'ΝΟΕΜΒΡΙΟΣ', NOV, { '0:3': 'Θ1α' });
  const dec = monthSheet(s, 'ΔΕΚΕΜΒΡΙΟΣ', DEC, { '1:2': 'Μ1' });

  it('reads two month sheets in one go, each day in its own month', () => {
    const b = bindOf(nov);
    const more = otherMonthSheets([nov, dec], b, TODAY, '2026-11');
    expect(more.skipped).toEqual([]);
    expect(more.use.map((x) => [x.sheet.name, x.month, x.b.sheet])).toEqual([['ΔΕΚΕΜΒΡΙΟΣ', '2026-12', 'ΔΕΚΕΜΒΡΙΟΣ']]);
    const p0 = planDuties(nov, b, s, '2026-11', TODAY);
    const p1 = planDuties(dec, more.use[0].b, s, '2026-12', TODAY);
    const p = mergeDutyPlans(p0, [{ name: 'ΔΕΚΕΜΒΡΙΟΣ', plan: p1 }]);
    expect(p.days.map((d) => d.date)).toEqual(['2026-11-03', '2026-12-02']);
    expect(p.changes).toBe(2);
    const cmd = {
      t: 'importDuties' as const,
      ...dutiesCmd(p),
      source: 'Ελεγχος.xlsx',
      sheets: ['ΝΟΕΜΒΡΙΟΣ', 'ΔΕΚΕΜΒΡΙΟΣ'],
      skipped: [],
    };
    const r = apply(s, cmd, ctx);
    expect(r.state.guards['2026-11-03']).toEqual({ th1: 1 });
    expect(r.state.guards['2026-12-02']).toEqual({ mg1: 2 });
    expect(r.text).toBe(
      'Από Excel (Ελεγχος.xlsx), έλεγχος υπηρεσιών. Διαβάστηκαν τα φύλλα ΝΟΕΜΒΡΙΟΣ, ΔΕΚΕΜΒΡΙΟΣ: 2 υπηρεσίες.',
    );
  });

  it('skips a month sheet with other columns and names it', () => {
    const odd = monthSheet(s, 'ΙΑΝΟΥΑΡΙΟΣ 2027', 'ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ΙΑΝΟΥΑΡΙΟΥ 2027', {}, 2);
    const more = otherMonthSheets([nov, odd, dec], bindOf(nov), TODAY, '2026-11');
    expect(more.use.map((x) => x.sheet.name)).toEqual(['ΔΕΚΕΜΒΡΙΟΣ']);
    expect(more.skipped).toEqual([{ name: 'ΙΑΝΟΥΑΡΙΟΣ 2027', why: 'layout' }]);
    expect(readSheetsText(['ΝΟΕΜΒΡΙΟΣ', 'ΔΕΚΕΜΒΡΙΟΣ'], more.skipped, 2)).toBe(
      'Διαβάστηκαν τα φύλλα ΝΟΕΜΒΡΙΟΣ, ΔΕΚΕΜΒΡΙΟΣ: 2 υπηρεσίες. Δεν διαβάστηκε το φύλλο ΙΑΝΟΥΑΡΙΟΣ 2027: δεν έχει τις ίδιες στήλες.',
    );
  });

  it('never reads a month older than the saved sheet (the unit history), and does not name it', () => {
    const old = monthSheet(s, 'ΟΚΤΩΒΡΙΟΣ', 'ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ΟΚΤΩΒΡΙΟΥ 2026', { '0:3': 'Θ1α' });
    const more = otherMonthSheets([old, nov, dec], bindOf(nov), TODAY, '2026-11');
    expect(more.use.map((x) => x.sheet.name)).toEqual(['ΔΕΚΕΜΒΡΙΟΣ']);
    expect(more.skipped).toEqual([]);
  });

  it('a file with no other month sheet reads the saved sheet only, and the text is the old one', () => {
    const help: RawSheet = { name: 'ΟΔΗΓΙΕΣ', rows: [['Κείμενο']] };
    const more = otherMonthSheets([nov, help], bindOf(nov), TODAY, '2026-11');
    expect(more).toEqual({ use: [], skipped: [] });
    expect(readSheetsText(['ΝΟΕΜΒΡΙΟΣ'], [], 1)).toBe('');
    const p = planDuties(nov, bindOf(nov), s, '2026-11', TODAY);
    const r = apply(s, { t: 'importDuties', ...dutiesCmd(p), source: 'x' }, ctx);
    expect(r.text).toBe('Από Excel (x), έλεγχος υπηρεσιών: 1 υπηρεσία σε 1 μέρα');
  });

  it('an old binding (no new field) reads: the binding keeps its shape', () => {
    const b = bindOf(nov);
    expect(Object.keys(b).sort()).toEqual(['cols', 'file', 'header', 'sheet', 'write']);
    const more = otherMonthSheets([nov, dec], b, TODAY, '2026-11');
    expect(Object.keys(more.use[0].b).sort()).toEqual(['cols', 'file', 'header', 'month', 'sheet', 'write']);
  });

  it('the plan of the saved November sheet never takes a December day', () => {
    const s2: AppState = { ...s, guards: { '2026-12-02': { th1: 1 } } };
    const b = bindOf(nov);
    expect(planDutiesWrite(nov, b, s2, TODAY).sets).toEqual([]);
    const m = otherMonthSheets([nov, dec], b, TODAY, '2026-11').use[0];
    expect(planDutiesWrite(dec, m.b, s2, TODAY).sets).toEqual([{ r: 2, c: C1 + 1, v: 'Θ1α' }]);
  });
});

describe('PR 2.20b: a write goes to the sheet of its month', () => {
  it('writes a December day into ΔΕΚΕΜΒΡΙΟΣ and never into ΝΟΕΜΒΡΙΟΣ', async () => {
    const s = fakeState(12);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gi-m220b-'));
    const file = path.join(dir, 'Ελεγχος.xlsx');
    const sheets = [monthSheet(s, 'ΝΟΕΜΒΡΙΟΣ', NOV), monthSheet(s, 'ΔΕΚΕΜΒΡΙΟΣ', DEC)];
    const wb = await Workbook.blank('ΝΟΕΜΒΡΙΟΣ');
    for (const sh of sheets) {
      const ws = sh.name === 'ΝΟΕΜΒΡΙΟΣ' ? await wb.sheet(sh.name) : await wb.addSheet(sh.name);
      for (const [r, row] of sh.rows.entries())
        for (const [c, v] of row.entries()) if (v != null) ws.set(colName(c + 1) + (r + 1), v as string | number);
    }
    fs.writeFileSync(file, await wb.save());
    const b: SourceBinding = { ...bindOf(sheets[0]), file };
    const s2: AppState = { ...s, guards: { '2026-11-03': { th1: 1 }, '2026-12-02': { th1: 2 } } };
    const meta = { at: 'x', keys: [] } as unknown as SourceMeta;
    const [r] = await writeGroupMonths([{ kind: 'duties', b, meta }], s2, TODAY);
    if (!r.ok) throw new Error(r.error);
    expect(r.unchanged).toBe(false);
    expect(r.meta.keys?.sort()).toEqual(['2026-11-03|1', '2026-12-02|2']);
    const book = await readBook(file);
    const at = (name: string, row: number, day: number) =>
      book.sheets.find((x) => x.name === name)!.rows[row][C1 + day - 1];
    expect(at('ΔΕΚΕΜΒΡΙΟΣ', 3, 2)).toBe('Θ1α'); // person 2 is the second row of the people (row 3 from 0)
    expect(at('ΝΟΕΜΒΡΙΟΣ', 3, 2) ?? null).toBeNull();
    expect(at('ΝΟΕΜΒΡΙΟΣ', 2, 3)).toBe('Θ1α');
    expect(at('ΔΕΚΕΜΒΡΙΟΣ', 2, 3) ?? null).toBeNull();
  }, 20_000);

  it('never writes into a month sheet older than the saved one (the unit history)', async () => {
    const s = fakeState(12);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gi-m220b-'));
    const file = path.join(dir, 'Ελεγχος.xlsx');
    const sheets = [monthSheet(s, 'ΔΕΚΕΜΒΡΙΟΣ', DEC), monthSheet(s, 'ΝΟΕΜΒΡΙΟΣ', NOV)];
    const wb = await Workbook.blank('ΔΕΚΕΜΒΡΙΟΣ');
    for (const sh of sheets) {
      const ws = sh.name === 'ΔΕΚΕΜΒΡΙΟΣ' ? await wb.sheet(sh.name) : await wb.addSheet(sh.name);
      for (const [r, row] of sh.rows.entries())
        for (const [c, v] of row.entries()) if (v != null) ws.set(colName(c + 1) + (r + 1), v as string | number);
    }
    fs.writeFileSync(file, await wb.save());
    const b: SourceBinding = { ...bindOf(sheets[0]), file };
    const s2: AppState = { ...s, guards: { '2026-11-03': { th1: 1 }, '2026-12-02': { th1: 2 } } };
    const meta = { at: 'x', keys: [] } as unknown as SourceMeta;
    const [r] = await writeGroupMonths([{ kind: 'duties', b, meta }], s2, TODAY);
    if (!r.ok) throw new Error(r.error);
    const book = await readBook(file);
    const at = (name: string, row: number, day: number) =>
      book.sheets.find((x) => x.name === name)!.rows[row][C1 + day - 1];
    expect(at('ΔΕΚΕΜΒΡΙΟΣ', 3, 2)).toBe('Θ1α');
    expect(at('ΝΟΕΜΒΡΙΟΣ', 2, 3) ?? null).toBeNull();
  }, 20_000);
});
