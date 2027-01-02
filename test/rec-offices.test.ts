// A table of records over the offices below (`RecDef.offices`): rows, «ΓΡΑΦΕΙΟ», order, sheets, warnings, the numbers
// of the screen and the «Αναλύσεις» table of all offices on a form. The names of the offices are made up.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { anaOfTable } from '../src/core/analytics/anaTable';
import { selfOffice } from '../src/core/org/ownLine';
import type { OrgFile } from '../src/core/org';
import { officeAsks } from '../src/core/reports/officeAsks';
import { resolveForm } from '../src/core/reports/resolveForm';
import { readRec, recRow, type RecDef } from '../src/core/reports/recShape';
import { xDefs } from '../src/core/reports/xCols';
import { colById } from '../src/core/tableview/catalogue';
import type { TableDef } from '../src/core/tableview';
import { paperGrid } from '../src/core/tableview/paper';
import { upper } from '../src/core/lib/text';
import { officeAnswers, withOffices } from '../src/main/features/reports/officeAnswers';
import { repOfficesOf } from '../src/main/features/reports/repOffices';
import { fillReport } from '../src/main/reports';
import { runTableJob } from '../src/main/shared/db/tableRun';
import { Store } from '../src/main/db';
import { Workbook } from '../src/main/xlsx';
import type { Report } from '../src/core/model/reportTypes';
import type { AppState } from '../src/shared/domain';
import { benchState } from '../bench/state';
import { body, built, col, recForm, emptyForm, TODAY } from './support/rec-paper';

const dir = await vi.hoisted(async () => {
  const [f, o, p] = [await import('fs'), await import('os'), await import('path')];
  return f.mkdtempSync(p.join(o.tmpdir(), 'ilh-rec-off-'));
});
vi.mock('../src/main/app/paths', () => ({ DATA: dir }));

const WASM = path.resolve('node_modules/sql.js/dist/sql-wasm.wasm');
const CLOCK = { today: TODAY, now: 9 * 60 + 41 };
const month = { k: 'month' as const };
const make = (n: number) => benchState({ n, days: 20, fut: 0, end: TODAY, unit: true, full: true });
const own = make(10);
const copies: Record<string, AppState> = { c1: make(12), d1: make(6), c2: make(8) };
const last = (at: string) => ({ last: { at, file: 'x.gil' } });
const org: OrgFile = {
  self: { id: 'u', level: 'unit', name: 'Μονάδα Δοκιμής' },
  remindDays: 1,
  children: [
    { id: 'c1', level: 'company', name: '1ος Λόχος', ...last(TODAY + 'T08:00:00') },
    { id: 'c2', level: 'company', name: '2ος Λόχος', ...last('2026-12-05T08:00:00') },
    { id: 'c3', level: 'company', name: '3ος Λόχος' },
    { id: 'c4', level: 'company', name: '4ος Λόχος', noApp: true },
  ],
  below: [
    { id: 'd1', level: 'company', tier: 20, name: '2η Διμοιρία', up: 'c1', via: 'c1', ...last(TODAY + 'T07:00:00') },
  ],
};
// the tree order: own, 1ος (and its διμοιρία), 2ος
const ORDER = ['u', 'c1', 'd1', 'c2'];
const stateOf = (id: string) => (id === 'u' ? own : copies[id]);
const NAME: Record<string, string> = {
  u: upper('Μονάδα Δοκιμής'),
  c1: upper('1ος Λόχος'),
  d1: upper('2η Διμοιρία (1ος Λόχος)'),
  c2: upper('2ος Λόχος'),
};

beforeAll(async () => {
  for (const [id, s] of Object.entries(copies)) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ilh-rec-make-'));
    const st = new Store(tmp, WASM);
    await st.open();
    st.commit(s);
    st.flush();
    st.close();
    fs.mkdirSync(path.join(dir, 'orgs', id), { recursive: true });
    fs.copyFileSync(path.join(tmp, 'ilh.db'), path.join(dir, 'orgs', id, 'ilh.db'));
  }
  fs.writeFileSync(path.join(dir, 'org.json'), JSON.stringify(org));
}, 60_000);

const rec = (of: RecDef['of'], offices: RecDef['offices'] = {}, more: Partial<RecDef> = {}): RecDef => ({
  v: 2,
  of,
  period: month,
  offices,
  ...more,
});

/** The form, made and filled as the app does it. */
async function paper(form: Report, cols: { f: string; h: string }[], s: AppState = own) {
  const { tpl, r } = await built(
    s,
    cols.map((c) => col(c.f, c.h)),
    form,
  );
  const o = await withOffices(s, r, TODAY, { clock: CLOCK });
  const out = await fillReport(tpl, s, r, [], TODAY, o);
  const wb = await Workbook.open(out.data);
  const names = wb.sheetNames();
  const grids = await Promise.all(names.map((n) => wb.values(n, 400, 40)));
  return { out, names, grids, grid: grids[0], r };
}

const page = (s: AppState, of: RecDef['of'], ids: string[]) => {
  const def: TableDef = { v: 1, row: recRow(of), cols: ids, period: month, ends: [] };
  return paperGrid(s, def, { ...CLOCK, paper: TODAY });
};

const COLS = [
  { f: 'x:label', h: 'ΟΝΟΜΑ' },
  { f: 'x:office', h: 'ΓΡΑΦΕΙΟ' },
  { f: 'x:veh.km', h: 'ΧΛΜ' },
];
const rowsOfSheet = (grid: unknown[][], heads: string[], n: number) => body(grid, heads, n);
const HEADS = ['ΟΝΟΜΑ', 'ΓΡΑΦΕΙΟ', 'ΧΛΜ'];

describe('a list of records of many offices', () => {
  it('has the rows of every office that has a copy, in the order of the tree, with «ΓΡΑΦΕΙΟ»', async () => {
    const want = ORDER.flatMap((id) =>
      page(stateOf(id), 'vehicle', ['veh.km']).rows.map((r) => [upper(r[0]), NAME[id]]),
    );
    const p = await paper(recForm(rec('vehicle')), COLS);
    const got = rowsOfSheet(p.grid, HEADS, want.length);
    expect(want.length).toBeGreaterThan(3);
    expect(got.map((r) => [String(r[0]), String(r[1])])).toEqual(want);
    expect(xDefs(own, 'vehicle', true).map((d) => d.k)).toContain('x:office');
  });
  it('names what is missing and late', async () => {
    const p = await paper(recForm(rec('vehicle')), COLS);
    const w = p.out.warnings.join('\n');
    expect(w).toContain('δεν έχει στείλει ακόμα πακέτο');
    expect(w).toContain('δεν έχει την εφαρμογή');
    expect(w).toContain('05/12');
    const gone = await paper(recForm(rec('vehicle', { ids: ['c1', 'x9'] })), COLS);
    expect(gone.out.warnings).toContain('Ένα γραφείο που είχες διαλέξει δεν υπάρχει πια.');
    const first = rowsOfSheet(gone.grid, HEADS, page(copies.c1, 'vehicle', []).rows.length);
    expect(new Set(first.map((r) => r[1]))).toEqual(new Set([NAME.c1]));
  });
  it('the same numbers as the page of all offices; `n` and the sort hold over all of them', async () => {
    const def: TableDef = { v: 1, row: { by: 'person' }, cols: ['pd.duty'], period: month, ends: [] };
    const children = [
      selfOffice(org, own)!,
      ...ORDER.slice(1).map((id) => [...org.children, ...org.below!].find((c) => c.id === id)!),
    ];
    const a = await runTableJob('ALL', { dir, wasm: WASM, children }, own, def, CLOCK);
    if (!a.ok) throw new Error(a.error);
    const rows = a.rows.filter((r) => r.kind === 'row');
    const heads = ['ΟΝΟΜΑ', 'ΥΠ'];
    const cols = [
      { f: 'x:label', h: heads[0] },
      { f: 'x:pd.duty', h: heads[1] },
    ];
    const p = await paper(recForm(rec('soldier', {})), cols);
    const got = rowsOfSheet(p.grid, heads, rows.length);
    expect(got.map((r) => [String(r[0]), Number(r[1] ?? 0)])).toEqual(
      rows.map((r) => [upper(r.label), Number(r.cells[0])]),
    );
    const top = await paper(recForm(rec('soldier', {}, { sort: { col: 'pd.duty', dir: 'down' }, n: 5 })), cols);
    const best = [...rows.map((r) => Number(r.cells[0]))].sort((x, y) => y - x).slice(0, 5);
    expect(rowsOfSheet(top.grid, heads, 6).map((r) => (r[0] === null ? null : Number(r[1])))).toEqual([...best, null]);
  });
  it('a status list and conditions', async () => {
    const who = [[{ f: 'f.room', op: 'is' as const, v: ['1'] }]];
    const s = resolveForm(own, recForm(rec('status', {})), TODAY, CLOCK);
    expect(s.r).toBeDefined();
    const p = await paper(recForm(rec('status', {})), [
      { f: 'x:label', h: 'ΟΝΟΜΑ' },
      { f: 'x:office', h: 'ΓΡΑΦΕΙΟ' },
    ]);
    const n = ORDER.reduce((x, id) => x + page(stateOf(id), 'status', []).rows.length, 0);
    expect(rowsOfSheet(p.grid, ['ΟΝΟΜΑ', 'ΓΡΑΦΕΙΟ'], n + 1).filter((r) => r[0] !== null)).toHaveLength(n);
    const list = await repOfficesOf(own, rec('soldier', {}, { who }), undefined, TODAY, CLOCK);
    if (!list.ok) throw new Error(list.error);
    for (const id of ORDER) {
      const one = paperGrid(
        stateOf(id),
        { v: 1, row: { by: 'person' }, cols: [], period: month, who, ends: [] },
        CLOCK,
      );
      expect(list.offices.find((o) => o.id === id)!.n).toBe(one.rows.length);
    }
  });
  it('a column of one office only stays empty; the others keep their values', async () => {
    const local = xDefs(own, 'soldier', true).find((d) => colById(own, d.k.slice(2))?.local);
    expect(local).toBeDefined();
    const p = await paper(recForm(rec('soldier', {})), [
      { f: 'x:label', h: 'ΟΝΟΜΑ' },
      { f: local!.k, h: 'ΤΟΠ' },
    ]);
    expect(p.out.warnings.some((w) => w.includes('μόνο σε ένα γραφείο'))).toBe(true);
    const got = rowsOfSheet(p.grid, ['ΟΝΟΜΑ', 'ΤΟΠ'], 5);
    expect(got.every((r) => r[0] !== null && r[1] === null)).toBe(true);
  });
  it('a row of another office never shows a man of the own office', async () => {
    const form = recForm(rec('soldier', {}));
    const p = await paper(form, [
      { f: 'x:office', h: 'ΓΡΑΦΕΙΟ' },
      { f: 'name', h: 'ΕΠΩΝΥΜΟ' },
    ]);
    const n = ORDER.reduce((x, id) => x + page(stateOf(id), 'soldier', []).rows.length, 0);
    const got = rowsOfSheet(p.grid, ['ΓΡΑΦΕΙΟ', 'ΕΠΩΝΥΜΟ'], n);
    const mine = got.filter((r) => r[0] === NAME.u);
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((r) => r[1] !== null)).toBe(true);
    expect(got.filter((r) => r[0] !== NAME.u).every((r) => r[1] === null)).toBe(true);
    expect(p.out.warnings.some((w) => w.includes('μόνο για το δικό σου γραφείο'))).toBe(true);
  });
  it('one sheet for each office, with its own Α/Α from 1', async () => {
    const p = await paper(recForm(rec('vehicle', { each: true })), [{ f: 'aa', h: 'Α/Α' }, ...COLS]);
    expect(p.names).toHaveLength(ORDER.length);
    for (const [i, id] of ORDER.entries()) {
      const n = page(stateOf(id), 'vehicle', []).rows.length;
      const got = rowsOfSheet(p.grids[i], ['Α/Α', ...HEADS], n);
      expect(got.map((r) => Number(r[0]))).toEqual(got.map((_r, j) => j + 1));
      expect(got.every((r) => r[2] === NAME[id])).toBe(true);
    }
  });
});

describe('the screens', () => {
  it('repOffices gives every office its number and the chosen rows in paper order', async () => {
    const got = await repOfficesOf(own, rec('vehicle', { ids: ['c1', 'd1'] }), undefined, TODAY, CLOCK);
    if (!got.ok) throw new Error(got.error);
    expect(got.offices.map((o) => [o.id, o.depth, o.why ?? ''])).toEqual([
      ['u', 0, ''],
      ['c1', 1, ''],
      ['d1', 2, ''],
      ['c2', 1, ''],
      ['c3', 1, 'noPack'],
      ['c4', 1, 'noApp'],
    ]);
    const n = (id: string) => page(stateOf(id), 'vehicle', []).rows.length;
    expect(got.offices.map((o) => o.n)).toEqual([n('u'), n('c1'), n('d1'), n('c2'), 0, 0]);
    expect(got.rows.map((r) => r.office)).toEqual([...Array(n('c1')).fill(NAME.c1), ...Array(n('d1')).fill(NAME.d1)]);
  });
});

describe('a table of «Αναλύσεις» of many offices on a form', () => {
  const def: TableDef = { v: 1, row: { by: 'office' }, cols: ['str.total', 'str.present'], period: { k: 'today' } };
  it.each(['ALL', 'sub:c1'] as const)('«%s»: the texts of the page', async (scope) => {
    const a = anaOfTable(def, 'Δύναμη', own, TODAY, scope);
    const heads = ['ΓΡΑΦΕΙΟ', 'ΔΥΝΑΜΗ', 'ΠΑΡΟΝΤΕΣ'];
    const form = emptyForm('blank', { ana: a });
    const o = await officeAnswers(own, form, TODAY, CLOCK);
    const t = Object.values(o!.by)[0];
    if (!t.ok) throw new Error(t.error);
    const p = await paper(
      form,
      heads.map((h) => ({ f: 'col', h })),
    );
    const want = [...t.rows, ...t.ends].map((r) => r.cells.map((c) => (c === null ? '—' : String(c))));
    const got = rowsOfSheet(p.grid, heads, want.length);
    expect(got.map((r) => [String(r[1]), String(r[2])])).toEqual(want);
    expect(t.rows.length).toBeGreaterThan(1);
  });
});

describe('older versions, alone, and no answer', () => {
  it('the rule of the version that is out reads nothing of v 2', () => {
    const older = (x: { v?: unknown; of?: unknown }) => (x.v !== 1 || typeof x.of !== 'string' ? null : x);
    expect(older(rec('vehicle'))).toBeNull();
    expect(readRec(rec('vehicle', { ids: ['a', 'a'] }))!.offices).toEqual({ ids: ['a'] });
    expect(readRec({ v: 1, of: 'vehicle', period: month, offices: {} })!.offices).toBeUndefined();
    expect(readRec({ v: 2, of: 'vehicle', period: month })).toBeNull();
  });
  it('a form with no such table asks nothing: the options are the same object', async () => {
    const o = { clock: CLOCK };
    const plain = recForm({ v: 1, of: 'vehicle', period: month });
    expect(await withOffices(own, plain, TODAY, o)).toBe(o);
    expect(officeAsks(own, plain, TODAY, CLOCK)).toEqual([]);
  });
  it('no answer given: an empty table and a warning, never the own rows', async () => {
    const { tpl, r } = await built(
      own,
      COLS.map((c) => col(c.f, c.h)),
      recForm(rec('vehicle')),
    );
    const out = await fillReport(tpl, own, r, [], TODAY, { clock: CLOCK });
    const wb = await Workbook.open(out.data);
    const grid = await wb.values(wb.sheetNames()[0], 60, 20);
    expect(rowsOfSheet(grid, HEADS, 3).every((x) => x.every((v) => v === null))).toBe(true);
    expect(out.warnings.some((w) => w.includes('δεν διαβάστηκαν'))).toBe(true);
  });
});
