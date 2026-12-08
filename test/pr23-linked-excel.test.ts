// PR 2.3: the linked soldiers' Excel follows the app (P-246, P-238, P-012, P-023). Only invented names.
// Out of the strength: the man leaves the main sheet and goes to «ΕΚΤΟΣ ΔΥΝΑΜΗΣ» (or stays with a warning when the file has none);
// every man in the strength with no row gets one; ΑΣΜ and phone are text; the second file has «Μόνο όσοι είναι σε δύναμη»; the window
// names the rows with no room or ΑΣΜ; the duty-check write names the soldiers with no row.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { dropNewOut, rowGaps } from '../src/core/commands/importFilter';
import { noRowNames, noRowShort, noRowText } from '../src/core/excel-in/noRow';
import { outRemark, outSheetOf, planOutSheet } from '../src/core/excel-in/outsideMove';
import { planPeopleWrite } from '../src/core/excel-in/personnelBack';
import { planSource } from '../src/core/excel-in/planSource';
import { sourceAlertLines } from '../src/renderer/widgets/sources-alert/model/view';
import type { ImportRow } from '../src/core/model/importRow';
import type { AppState, Person } from '../src/shared/domain';
import { bestFor, snapFromSheet, type SourceBinding } from '../src/shared/sources';
import type { RawSheet } from '../src/shared/roster';
import { readBook, writeSource, type SourceMeta } from '../src/main/sources';
import { Workbook } from '../src/main/xlsx';
import { fakeState } from './fixtures';

const TODAY = '2026-12-08';
const HEAD = [
  'Α/Α',
  'Βαθμός',
  'Ο/Σ',
  'Επώνυμο',
  'Όνομα',
  'Πατρώνυμο',
  'ΑΣΜ',
  'Κινητό Τηλέφωνο',
  'ΘΑΛΑΜΟΣ',
  'Σ.Ι',
  'ΠΑΡΑΤΗΡΗΣΕΙΣ',
];
const OUT_HEAD = ['ΒΑΘΜΟΣ', 'ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ', 'ΠΑΡΑΤΗΡΗΣΕΙΣ'];
const row = (p: Person, i: number) => [
  i + 1,
  p.rank,
  p.spec,
  p.last,
  p.first,
  p.father,
  p.asm,
  p.phone,
  p.room,
  p.si,
  null,
];
const mainSheet = (people: Person[]): RawSheet => ({
  name: 'ΣΥΝΟΛΙΚΟ',
  rows: [['ΔΥΝΑΜΟΛΟΓΙΟ'], ['ΣΥΝΟΛΙΚΟ'], HEAD, ...people.map(row)],
});
const outSheet = (rows: unknown[][] = []): RawSheet => ({
  name: 'ΕΚΤΟΣ ΔΥΝΑΜΗΣ',
  rows: [OUT_HEAD, ...rows] as RawSheet['rows'],
});
const bind = (sh: RawSheet): SourceBinding => {
  const x = bestFor('people', [sh])!;
  return { file: 'Δ.xlsx', sheet: x.sheet, header: x.header, cols: x.cols, write: true };
};
const out = (s: AppState, id: number, why = 'ΑΠΟΛΥΣΗ'): AppState => ({
  ...s,
  people: s.people.map((p) =>
    p.id === id
      ? { ...p, active: false, notes: 'Εκτός δύναμης: ' + why, moves: [{ id: 'm', dir: 'out', why, on: '2026-12-01' }] }
      : p,
  ),
});

describe('P-238: a man out of the strength leaves the main sheet', () => {
  const s0 = fakeState(6);
  const sh = mainSheet(s0.people);
  const b = bind(sh);

  it('with a sheet «ΕΚΤΟΣ ΔΥΝΑΜΗΣ» his row is deleted, and the ΘΑΛΑΜΟΙ sheet is told', () => {
    const s = out(s0, 2);
    const p = planPeopleWrite(sh, b, s, snapFromSheet(sh, b, s0.people), [], { outSheet: true });
    expect(p.deletes).toEqual([4]); // the man 2 is on row 5 (from 1): index 4
    expect(p.cleared).toBe(1);
    expect(p.gone.map((x) => x.last)).toEqual([s0.people[1].last]);
    expect(p.sets.every((x) => x.r !== 4)).toBe(true);
  });
  it('the last man of the table is only emptied, so the totals below stay where they were', () => {
    const s = out(s0, 6);
    const p = planPeopleWrite(sh, b, s, snapFromSheet(sh, b, s0.people), [], { outSheet: true });
    expect(p.deletes).toEqual([]);
    expect(p.sets.filter((x) => x.r === 8 && x.v === null).length).toBeGreaterThan(5);
  });
  it('with no such sheet he stays, and the plan says how many stay and where', () => {
    const s = out(out(s0, 2), 3);
    const p = planPeopleWrite(sh, b, s, snapFromSheet(sh, b, s0.people), [], { outSheet: false });
    expect(p.deletes).toEqual([]);
    expect(p.warn).toEqual([
      '2 άτομα εκτός δύναμης μένουν στο φύλλο «ΣΥΝΟΛΙΚΟ». Φτιάξε στο αρχείο ένα φύλλο «ΕΚΤΟΣ ΔΥΝΑΜΗΣ» και θα περάσουν εκεί.',
    ]);
  });
  it('not asked (an old caller): nothing moves', () => {
    const p = planPeopleWrite(sh, b, out(s0, 2), snapFromSheet(sh, b, s0.people));
    expect(p.deletes).toEqual([]);
    expect(p.warn).toBeUndefined();
  });
  it('the sheet is found by its name; the remark has the reason and the day, once', () => {
    expect(outSheetOf(['ΣΥΝΟΛΙΚΟ', 'Εκτός Δύναμης', 'ΘΑΛΑΜΟΙ'], 'ΣΥΝΟΛΙΚΟ')).toBe('Εκτός Δύναμης');
    expect(outSheetOf(['ΣΥΝΟΛΙΚΟ', 'ΘΑΛΑΜΟΙ'], 'ΣΥΝΟΛΙΚΟ')).toBeUndefined();
    const p = out(s0, 2, 'ΑΠΟΛΥΣΗ').people[1];
    expect(outRemark(p)).toBe('ΑΠΟΛΥΣΗ 01/12/2026');
    expect(outRemark({ ...p, notes: 'Εκτός δύναμης: ΑΠΟΛΥΣΗ 01/12/2026' })).toBe('ΑΠΟΛΥΣΗ 01/12/2026');
  });
  it('planSource: he goes to the cells of «ΕΚΤΟΣ ΔΥΝΑΜΗΣ» with the date and the reason, as text, once', () => {
    const s = out(s0, 2);
    const plan = planSource('people', sh, b, s, { snap: snapFromSheet(sh, b, s0.people), keys: [] }, TODAY, [
      sh,
      outSheet(),
    ]);
    const cells = (plan.other || []).map((x) => [x.sheet, x.r, x.c, x.v]);
    expect(cells).toContainEqual(['ΕΚΤΟΣ ΔΥΝΑΜΗΣ', 1, 1, s0.people[1].last]);
    expect(cells).toContainEqual(['ΕΚΤΟΣ ΔΥΝΑΜΗΣ', 1, 3, 'ΑΠΟΛΥΣΗ 01/12/2026']);
    expect(plan.deletes).toEqual([4]);
    // already on the sheet: not written again
    const there = outSheet([['ΣΤΡ', s0.people[1].last, s0.people[1].first, 'ΑΠΟΛΥΣΗ 01/12/2026']]);
    expect(planOutSheet(there, s).cells).toEqual([]);
    // the sheet's own kind is linked: that writer does it
    const own = {
      ...s,
      settings: {
        ...s.settings,
        sources: { outside: { file: 'Δ.xlsx', sheet: 'ΕΚΤΟΣ ΔΥΝΑΜΗΣ', header: 0, cols: {} } },
      },
    } as AppState;
    expect(
      planSource('people', sh, b, own, { snap: snapFromSheet(sh, b, s0.people), keys: [] }, TODAY, [sh, outSheet()])
        .other,
    ).toBeUndefined();
  });
  it('a file written for real: the man leaves ΣΥΝΟΛΙΚΟ and is on ΕΚΤΟΣ ΔΥΝΑΜΗΣ; the next write changes nothing', async () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ilis-pr23-')), 'Δ.xlsx');
    const wb = await Workbook.blank('ΣΥΝΟΛΙΚΟ');
    const ws = await wb.sheet('ΣΥΝΟΛΙΚΟ');
    for (const [i, r] of [['ΔΥΝΑΜΟΛΟΓΙΟ'], ['ΣΥΝΟΛΙΚΟ'], HEAD, ...s0.people.map(row)].entries())
      for (const [c, v] of r.entries())
        if (v != null && v !== '') ws.set(String.fromCharCode(65 + c) + (i + 1), v as string | number);
    const wo = await wb.addSheet('ΕΚΤΟΣ ΔΥΝΑΜΗΣ');
    for (const [c, h] of OUT_HEAD.entries()) wo.set(String.fromCharCode(65 + c) + '1', h);
    fs.writeFileSync(file, await wb.save());
    const bf = { ...bind(mainSheet(s0.people)), file };
    const s = out(s0, 2);
    const meta = {
      keys: [],
      snap: snapFromSheet(sh, b, s0.people),
      at: 'x',
      mtime: 0,
      size: 0,
    } as unknown as SourceMeta;
    const w = await writeSource('people', bf, s, meta, TODAY);
    if (!w.ok) throw new Error(w.error);
    const sheets = (await readBook(file)).sheets;
    const main = sheets.find((x) => x.name === 'ΣΥΝΟΛΙΚΟ')!.rows;
    expect(main.some((r) => (r || []).includes(s0.people[1].last))).toBe(false);
    expect(main.filter((r) => (r || [])[3] === s0.people[0].last).length).toBe(1);
    expect(sheets.find((x) => x.name === 'ΕΚΤΟΣ ΔΥΝΑΜΗΣ')!.rows[1].slice(0, 4)).toEqual([
      s0.people[1].rank,
      s0.people[1].last,
      s0.people[1].first,
      'ΑΠΟΛΥΣΗ 01/12/2026',
    ]);
    const again = await writeSource('people', bf, s, { ...meta, ...w.meta } as SourceMeta, TODAY);
    expect(again.ok && again.unchanged).toBe(true);
  });
});

describe('P-246: every man in the strength gets a row', () => {
  const s0 = fakeState(8);
  const have = s0.people.slice(0, 5);
  const sh = mainSheet(have);
  const b = bind(sh);

  it('the men of a second file (not «Νέος στρατιώτης») get rows, in their room, once', () => {
    const p = planPeopleWrite(sh, b, s0, snapFromSheet(sh, b, have));
    expect(p.added).toBe(3);
    expect(p.fresh.sort()).toEqual([6, 7, 8]);
    expect(p.keys.sort()).toEqual(['6', '7', '8']);
    // the next write: they are in `keys` and have rows now; a man whose row the sergeant deleted does not come back
    const gone = planPeopleWrite(sh, b, s0, snapFromSheet(sh, b, have), ['6', '7', '8']);
    expect(gone.added).toBe(0);
  });
  it('a man who has a row (same ΑΣΜ, or the same name when the sheet has no father) does not get a second one', () => {
    const noFather = {
      ...sh,
      rows: sh.rows.map((r, i) => (i >= 3 ? r.map((v, c) => (c === 5 || c === 6 ? null : v)) : r)),
    };
    const nb = bind(noFather);
    expect(planPeopleWrite(noFather, nb, { ...s0, people: have }, snapFromSheet(noFather, nb, have)).added).toBe(0);
    expect(planPeopleWrite(sh, b, { ...s0, people: have }, snapFromSheet(sh, b, have)).added).toBe(0);
  });
  it('a man out of the strength gets no new row', () => {
    const p = planPeopleWrite(sh, b, out(s0, 7), snapFromSheet(sh, b, have));
    expect(p.fresh.sort()).toEqual([6, 8]);
  });
  it('ΑΣΜ and phone are text (a zero at the start stays); the new row has the ΕΣΣΟ of the series in unit mode', () => {
    const unit = {
      ...s0,
      settings: { ...s0.settings, mode: 'unit', essos: { s: 'Α', y: 2027 } },
      people: s0.people.map((x) => (x.id === 6 ? { ...x, asm: '0123456', phone: '0690000001', essos: '' } : x)),
    } as AppState;
    const head = [...HEAD, 'ΕΣΣΟ'];
    const sheet: RawSheet = { name: 'ΣΥΝΟΛΙΚΟ', rows: [['ΔΥΝΑΜΟΛΟΓΙΟ'], ['ΣΥΝΟΛΙΚΟ'], head, ...have.map(row)] };
    const bu = bind(sheet);
    const p = planPeopleWrite(sheet, bu, unit, snapFromSheet(sheet, bu, have));
    const at = p.sets.find((x) => x.c === 3 && x.v === unit.people[5].last)!.r;
    const mine = Object.fromEntries(p.sets.filter((x) => x.r === at).map((x) => [x.c, x.v]));
    expect(mine[6]).toBe('0123456');
    expect(mine[7]).toBe('0690000001');
    expect(mine[bu.cols.essos]).toBe('2027 Α΄');
    expect(mine[2]).toBe('ΠΖ'); // Ο/Σ
  });
});

describe('P-246: the second file', () => {
  const s0 = fakeState(3);
  const known = (p: Person, extra: Partial<ImportRow> = {}): ImportRow => ({ ...p, ...extra }) as ImportRow;
  const rows: ImportRow[] = [
    known(s0.people[0]), // in the strength, in the app
    known(s0.people[1], { active: false }), // out in the file, in the app: still updated
    { ...known(s0.people[2]), asm: '555', last: 'ΞΕΝΟΣ', first: 'ΝΕΟΣ', active: false }, // out, not in the app
    { ...known(s0.people[2]), asm: '', last: 'ΑΛΛΟΣ', first: 'ΕΚΤΟΣ', outRow: true }, // sheet ΕΚΤΟΣ ΔΥΝΑΜΗΣ, not in the app
    { ...known(s0.people[2]), asm: '556', last: 'ΝΕΟΣΥΛΛΕΚΤΟΣ', first: 'ΑΛΦΑΣ', room: undefined as never },
  ];
  it('«Μόνο όσοι είναι σε δύναμη»: the out men who are not in the app stay out of the import', () => {
    const r = dropNewOut(s0, rows);
    expect(r.dropped.map((x) => x.last)).toEqual(['ΞΕΝΟΣ', 'ΑΛΛΟΣ']);
    expect(r.rows.length).toBe(3);
    expect(r.rows.map((x) => x.last)).toContain(s0.people[1].last);
  });
  it('the window names the men with no room and no ΑΣΜ (men out of the strength do not count)', () => {
    const gaps = rowGaps([...rows, { ...known(s0.people[0]), asm: '', last: 'ΧΩΡΙΣΑΣΜ', first: 'Χ' }]);
    expect(gaps.noRoom).toEqual(['ΝΕΟΣΥΛΛΕΚΤΟΣ ΑΛΦΑΣ']);
    expect(gaps.noAsm).toEqual(['ΧΩΡΙΣΑΣΜ Χ']);
  });
});

describe('P-023: the duty-check write names the soldiers with no row', () => {
  it('the names, the sentence of the result and the line of «Σήμερα»', () => {
    expect(noRowNames(['ΑΛΦΑ Α.', '(δεν βρέθηκε ο μήνας στον τίτλο του φύλλου)'])).toEqual(['ΑΛΦΑ Α.']);
    expect(noRowText(['ΑΛΦΑ Α.', 'ΒΗΤΑ Β.'], 'ΔΕΚΕΜΒΡΙΟΣ')).toBe(
      '2 στρατιώτες δεν έχουν γραμμή στο φύλλο «ΔΕΚΕΜΒΡΙΟΣ» και δεν γράφτηκαν οι υπηρεσίες τους: ΑΛΦΑ Α., ΒΗΤΑ Β.',
    );
    const many = Array.from({ length: 14 }, (_, i) => 'Σ' + i);
    expect(noRowShort(many)).toMatch(/^14 στρατιώτες δεν έχουν γραμμή: Σ0, .*Σ11 και 2 ακόμα$/);
    const st = {
      sources: [
        {
          kind: 'duties',
          file: 'C:\\x\\ΕΛΕΓΧΟΣ.xlsx',
          exists: true,
          changed: false,
          synced: true,
          at: '',
          noRow: ['ΑΛΦΑ Α.'],
        },
      ],
      forms: [],
    } as never;
    expect(sourceAlertLines(st, TODAY)).toEqual([
      'ΕΛΕΓΧΟΣ.xlsx: Έλεγχος υπηρεσιών (μηνιαίο) · 1 στρατιώτης δεν έχει γραμμή: ΑΛΦΑ Α.',
    ]);
  });
});
