// The table of «Αναλύσεις» on a paper of Έντυπα: the texts equal the Excel of the page, the days count from the paper day.
import { describe, expect, it } from 'vitest';
import { anaOfTable, anaSpan, readAna } from '../src/core/analytics/anaTable';
import { anaAdd, anaNewForm } from '../src/core/reports/anaForm';
import { resolveAna } from '../src/core/reports/anaResolve';
import { type OwnCol, runTable, type TableDef } from '../src/core/tableview';
import { colById } from '../src/core/tableview/catalogue';
import { paperGrid } from '../src/core/tableview/paper';
import { paperSpec } from '../src/core/tableview/paperPeriod';
import { colOf } from '../src/renderer/pages/tableview/model/edit';
import { gridOf } from '../src/renderer/pages/tableview/model/grid';
import { fitDef } from '../src/renderer/pages/tableview/model/savedViews';
import { formGrid, sheetOf } from '../src/renderer/pages/tableview/model/sheet';
import { fakeState } from './fixtures';
import { upper } from '../src/core/lib/text';
import { world } from './support/tableview-world';
import { sampleViews } from './support/sample-views';

const TODAY = '2026-12-22';
const WHEN = { today: TODAY, now: 9 * 60 + 41 };
const state = fakeState(20);
const busy = world();
const colsOf = (def: TableDef, s = state) => def.cols.map((id) => colOf(s, def, id)!);
const answerOf = (def: TableDef, when = WHEN, s = state) => {
  const a = runTable(s, def, when);
  if (!a.ok) throw new Error(a.error);
  return a;
};
const view = (id: string) => sampleViews(true).find((v) => v.id === id)!;
const DAYS: TableDef = { v: 1, row: { by: 'day' }, cols: ['str.present', 'str.free'], period: { k: 'month' } };

/** The body of the Excel of the page, numbers written as the page writes them. */
function pageRows(def: TableDef, s = state) {
  // a form takes only the «Σύνολο» closing column of a turned table
  const g = formGrid(gridOf(def, answerOf(def, WHEN, s), colsOf(def, s)), !!def.turned);
  const sheet = sheetOf('x', g, !!def.turned, '');
  const text = (row: (string | number)[], cells: { text: string }[]) => [String(row[0]), ...cells.map((c) => c.text)];
  if (def.turned) {
    const total = g.ends.find((e) => e.key === 'total');
    const rows = g.cols.map((c, i) => [
      c.name,
      ...g.rows.map((r) => r.cells[i].text),
      ...(total && g.rows.length > 1 ? [total.cells[i].text] : []),
    ]);
    return { heads: sheet.heads, rows };
  }
  const body = sheet.rows.slice(0, g.rows.length).map((r, i) => text(r, g.rows[i].cells));
  const ends = g.ends.filter((e) => e.key !== 'total');
  const total = g.ends.find((e) => e.key === 'total');
  return {
    heads: sheet.heads,
    rows: [...body, ...[...ends, ...(total ? [total] : [])].map((e) => [e.label, ...e.cells.map((c) => c.text)])],
  };
}

describe('paperGrid', () => {
  it.each(sampleViews(true).map((v) => [v.id, v] as const))('says what the page says: %s', (_id, v) => {
    const p = paperGrid(state, v.def, WHEN);
    expect(p.problem).toBe('');
    const want = pageRows(v.def);
    expect(p.heads).toEqual(want.heads);
    expect(p.rows).toEqual(want.rows);
  });

  it('counts the period from the day of the paper (past, tomorrow, month end)', () => {
    const labels = (paper: string) => paperGrid(state, DAYS, { ...WHEN, paper }).rows.map((r) => r[0]);
    expect(labels('2026-11-10')[0]).toBe('Κυρ 01/11');
    expect(labels('2026-11-10')).toContain('Δευ 30/11');
    expect(labels('2026-12-23')[0]).toBe('Τρί 01/12');
    expect(labels('2027-01-31')[0]).toBe('Παρ 01/01');
    const range = answerOf({ ...DAYS, period: { k: 'ahead', days: 7 } }, { ...WHEN, paper: '2026-12-31' } as never);
    expect(range.from).toBe('2027-01-01');
    expect(range.to).toBe('2027-01-07');
  });

  it('a column with a value only today is «—» on the paper of another day', () => {
    const def: TableDef = { v: 1, row: { by: 'group', key: 'room' }, cols: ['req.waiting'], period: { k: 'today' } };
    expect(colById(state, 'req.waiting')?.now).toBe(true);
    const cells = (paper: string) => paperGrid(state, def, { ...WHEN, paper }).rows.map((r) => r[1]);
    expect(cells(TODAY).every((t) => t !== '—')).toBe(true);
    expect(cells('2026-12-10').every((t) => t === '—')).toBe(true);
  });

  it('keeps filters and hidden rows, groups soldiers and lists things', () => {
    const people = view('month-duty-people').def;
    const all = paperGrid(state, people, WHEN);
    const hidden = answerOf(people).rows.find((r) => r.kind === 'row')!.key;
    const less = paperGrid(state, { ...people, hide: [hidden] }, WHEN);
    expect(less.rows.length).toBe(all.rows.length - 1);
    expect(all.lines.length).toBeGreaterThan(0);
    const room1: TableDef = { ...people, who: [[{ f: 'f.room', op: 'is', v: ['1'] }]] };
    expect(paperGrid(state, room1, WHEN).rows.length).toBeLessThan(all.rows.length);
    const things: TableDef = { v: 1, row: { by: 'thing', of: 'weapon' }, cols: ['wpn.type'], period: { k: 'today' } };
    const w = paperGrid(state, things, WHEN);
    expect(w.problem).toBe('');
    // no weapon in this office: the paper says so above the total the page shows
    expect(w.rows).toEqual([['ΚΑΜΙΑ ΓΡΑΜΜΗ', ''], ...pageRows(things).rows]);
  });

  it('says «ΚΑΝΕΙΣ» when nobody is left', () => {
    const def: TableDef = {
      v: 1,
      row: { by: 'person' },
      cols: ['pd.duty'],
      period: { k: 'month' },
      who: [[{ f: 'pd.duty', op: 'min', v: 999 }]],
    };
    const p = paperGrid(state, def, WHEN);
    expect(p.rows[0][0]).toBe('ΚΑΝΕΙΣ');
  });

  it('gives a problem, not an error, for a column that does not exist', () => {
    const def: TableDef = { v: 1, row: { by: 'day' }, cols: ['no.such'], period: { k: 'month' } };
    expect(paperGrid(state, def, WHEN).problem).not.toBe('');
  });
});

const col = (id: string) => ({ t: 'col' as const, id });
const own = (x: Partial<OwnCol> & Pick<OwnCol, 'id' | 'name' | 'f'>): OwnCol => ({
  kind: 'free',
  show: 'num',
  dec: 0,
  end: 'same',
  ...x,
});
const PCT = own({
  id: 'own:pctaaa',
  name: 'ΣΚ %',
  f: { t: 'op', op: 'div', a: col('pd.hol'), b: col('pd.duty') },
  show: 'pct',
  dec: 1,
  end: 'none',
});
const AVG = own({
  id: 'own:avgaaa',
  name: 'Μισές',
  f: { t: 'op', op: 'div', a: col('pd.duty'), b: { t: 'num', v: 2 } },
  dec: 2,
});
const GONE = own({
  id: 'own:goneaa',
  name: 'Με σκοπιά',
  f: { t: 'op', op: 'plus', a: col('pd.svc:b:gone'), b: col('pd.duty') },
});
const rooms = (x: Partial<TableDef> = {}): TableDef => ({
  v: 1,
  row: { by: 'group', key: 'room' },
  cols: ['pd.duty', PCT.id, AVG.id, 'pd.hol'],
  period: { k: 'month' },
  ends: ['total', 'mean'],
  own: [PCT, AVG],
  ...x,
});

describe('own columns on a paper', () => {
  it.each([
    ['upright', rooms()],
    ['turned', rooms({ turned: true })],
    ['soldiers, sorted by an own column', rooms({ row: { by: 'person' }, sort: { col: PCT.id, dir: 'down' } })],
  ])('say what the page says: %s', (_name, def) => {
    const p = paperGrid(busy, def, WHEN);
    expect(p.problem).toBe('');
    const want = pageRows(def, busy);
    expect(p.heads).toEqual(want.heads);
    expect(p.rows).toEqual(want.rows);
    expect(p.rows.flat().some((t) => /^\d+,\d%$/.test(t))).toBe(true);
    expect(p.rows.flat().some((t) => /^\d+,\d\d$/.test(t))).toBe(true);
  });

  it('a column with no total closes with «—»', () => {
    const p = paperGrid(busy, rooms(), WHEN);
    expect(p.rows.at(-1)?.[0]).toBe('Σύνολο');
    expect(p.rows.at(-1)?.[2]).toBe('—');
  });

  it('a form keeps the own columns through JSON', () => {
    const ana = anaOfTable(rooms(), 'Δικές', busy, TODAY);
    const read = readAna(JSON.parse(JSON.stringify(ana)));
    expect(read?.what.t === 'table' && read.what.def.own).toEqual([PCT, AVG]);
  });

  const broken = rooms({ cols: ['pd.duty', GONE.id, AVG.id], own: [GONE, AVG], sort: { col: GONE.id, dir: 'up' } });

  it('leaves the column of a gone formula empty, names it and fills the others', () => {
    const p = paperGrid(busy, broken, WHEN);
    expect(p.problem).toContain('Η στήλη «Με σκοπιά» δεν βγαίνει');
    expect(p.heads).toEqual(['Θάλαμος', 'Υπηρεσίες', 'Με σκοπιά', 'Μισές']);
    expect(p.rows.every((r) => r[2] === '')).toBe(true);
    // the other columns are what the page shows without the gone one
    const page = pageRows(fitDef(busy, broken), busy);
    expect(p.rows.map((r) => [r[0], r[1], r[3]])).toEqual(page.rows);
    const turnedGrid = paperGrid(busy, { ...broken, turned: true }, WHEN);
    expect(turnedGrid.rows.map((r) => r[0])).toEqual(['Υπηρεσίες', 'Με σκοπιά', 'Μισές']);
    expect(turnedGrid.rows[1].slice(1).every((t) => t === '')).toBe(true);
  });

  it('warns on the form and keeps every column under its heading', () => {
    const ana = anaOfTable(broken, 'Δικές', busy, TODAY);
    const heads = ['Θάλαμος', 'Υπηρεσίες', 'Με σκοπιά', 'Μισές'];
    const form = { ...anaNewForm(ana, 'r1'), cols: heads.map((h, i) => ({ c: i + 1, f: 'col' as const, h })) };
    const out = resolveAna(busy, form, TODAY, WHEN);
    expect(out.warnings).toHaveLength(1);
    expect(out.warnings[0]).toContain('Η στήλη «Με σκοπιά» δεν βγαίνει');
    expect(out.r.cols[2].o?.vals?.every((v) => v === '')).toBe(true);
    expect(out.r.cols[3].o?.vals?.some((v) => v !== '')).toBe(true);
  });
});

describe('a table of the page in a form', () => {
  const def = view('month-duty-rooms').def;
  const ana = anaOfTable(def, 'Υπηρεσίες ανά θάλαμο', state, TODAY);
  const form = anaNewForm(ana, 'r1');

  it('keeps the definition, without its moved day, through JSON', () => {
    const moved = anaOfTable({ ...def, day: '2026-12-20' }, 'x', state, TODAY);
    expect(moved.what).toEqual({ t: 'table', def });
    expect(readAna(JSON.parse(JSON.stringify(ana)))).toEqual(ana);
    expect(readAna({ ...ana, what: { t: 'table', def: { v: 9 } } })).toBeNull();
  });

  it('a chosen month of the past stays a fixed range', () => {
    expect(paperSpec({ k: 'month', ym: '2026-12' }, TODAY)).toEqual({ k: 'month' });
    expect(paperSpec({ k: 'month', ym: '2026-11' }, TODAY)).toEqual({
      k: 'range',
      from: '2026-11-01',
      to: '2026-11-30',
    });
    expect(anaSpan(ana, state, TODAY)).toEqual({ from: '2026-12-01', to: '2026-12-31' });
  });

  it('an older version reads nothing and says so (its reader knows people and answers only)', () => {
    const oldReader = (x: { what: { t: string } }) => (x.what.t === 'people' || x.what.t === 'answer' ? x : null);
    expect(oldReader(ana as never)).toBeNull();
  });

  const cellsOf = (r: ReturnType<typeof resolveAna>) => r.r.cols.map((c) => c.o?.vals);

  it('fills the cells the same every time', () => {
    const r = { ...form, cols: paperGrid(state, def, WHEN).heads.map((h, i) => ({ c: i + 1, f: 'col' as const, h })) };
    const a = resolveAna(state, r, TODAY, WHEN);
    const b = resolveAna(state, r, TODAY, WHEN);
    expect(a).toEqual(b);
    expect(a.warnings).toEqual([]);
    expect(cellsOf(a)[0]!.length).toBeGreaterThan(1);
    expect(cellsOf(a)[0]![0]).toBe(paperGrid(state, def, { ...WHEN, paper: TODAY }).rows[0][0].toLocaleUpperCase('el'));
  });

  it('a second table of a form follows its own paper day', () => {
    const built = { title: 'x', cols: [], head: true, date: true, sig: 'list' as const, land: false, sz: 11 };
    const { form: f } = anaAdd(form, built as never, ana, ['Θάλαμος', 'α'], 't2');
    expect(resolveAna(state, f, TODAY, WHEN).r.more?.[0].ana).toEqual(ana);
  });

  it('a turned table of groups that changed its columns warns and stays empty', () => {
    const turned = view('gaps').def;
    const a = anaOfTable(turned, 'Κενά', state, TODAY);
    const cols = [
      { c: 1, f: 'col' as const, h: 'Άλλη' },
      { c: 2, f: 'col' as const, h: 'Στήλη' },
    ];
    const r = { ...anaNewForm(a, 'r2'), cols };
    const out = resolveAna(state, r, TODAY, WHEN);
    expect(out.warnings.join(' ')).toContain('άλλαξε στήλες');
  });
});

describe('a comparison on a paper', () => {
  const two: TableDef = {
    v: 1,
    row: { by: 'group', key: 'room' },
    cols: ['pd.duty', 'pd.hol'],
    period: { k: 'month' },
    cmp: {
      by: 'group',
      ids: answerOf(view('month-duty-rooms').def, WHEN, busy)
        .rows.filter((r) => r.kind === 'row')
        .slice(0, 2)
        .map((r) => r.key.slice(2)),
      diff: true,
    },
    turned: true,
  };
  const months: TableDef = {
    v: 1,
    row: { by: 'office' },
    cols: ['pd.duty', 'pd.hol'],
    period: { k: 'month' },
    cmp: {
      by: 'period',
      list: [
        { k: 'back', n: 1 },
        { k: 'back', n: 0 },
      ],
      diff: true,
    },
    turned: true,
  };

  it.each([
    ['two rooms with their difference', two],
    ['two months with their difference', months],
  ])('says what the page says: %s', (_name, def) => {
    const p = paperGrid(busy, def, WHEN);
    expect(p.problem).toBe('');
    const want = pageRows(def, busy);
    expect(p.heads).toEqual(want.heads);
    expect(p.rows[0][1]).toMatch(/^\d+$/);
    // the page adds its difference column to each line
    const g = gridOf(def, answerOf(def, WHEN, busy), colsOf(def, busy));
    expect(p.rows).toEqual(want.rows.map((r, i) => [...r, g.diff![i].text]));
    expect(p.heads.at(-1)).toBe('Διαφορά');
  });

  it('a form writes the headings of the paper day, not of the day it was made', () => {
    const ana = anaOfTable(months, 'Σύγκριση', busy, TODAY);
    const heads = paperGrid(busy, months, WHEN).heads;
    const form = { ...anaNewForm(ana, 'r1'), cols: heads.map((h, i) => ({ c: i + 1, f: 'col' as const, h })) };
    const later = resolveAna(busy, form, '2027-02-10', { ...WHEN, today: '2027-02-10' });
    const want = paperGrid(busy, months, { ...WHEN, today: '2027-02-10', paper: '2027-02-10' }).heads;
    // (everything written into Excel is in capitals)
    expect(later.r.cols.map((c) => c.o?.hNow).slice(1)).toEqual(want.slice(1).map((h) => upper(h)));
  });
});
