// Weeks and months as rows: the steps of a period, what each column is over many days, the closing lines and the list.
import { describe, expect, it } from 'vitest';
import {
  bucketsOf,
  catalogueOf,
  resolvePeriod,
  runTable,
  whoList,
  readDef,
  type CellV,
  type TableAnswer,
  type TableDef,
} from '../src/core/tableview';
import { paperGrid } from '../src/core/tableview/paper';
import { world, WHEN } from './support/tableview-world';

const s = world();
const stored = (x: unknown): TableDef | undefined => {
  const r = readDef(x);
  return r.ok ? r.def : undefined;
};
const month = { k: 'month' } as const;
const COLS = ['str.present', 'duty.men', 'look.out'];
const days: TableDef = { v: 1, row: { by: 'day' }, cols: COLS, period: month };
const weeks: TableDef = { ...days, row: { by: 'day', step: 'week' }, ends: ['total', 'mean', 'max', 'min'] };

const run = (def: TableDef): TableAnswer => {
  const r = runTable(s, def, WHEN);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const nums = (cells: CellV[]): number[] => cells as number[];
const mean = (l: number[]) => Math.round((l.reduce((a, b) => a + b, 0) / l.length) * 10) / 10;
const sum = (l: number[]) => l.reduce((a, b) => a + b, 0);

describe('bucketsOf', () => {
  it('cuts weeks to the period and says the days of a cut week', () => {
    const b = bucketsOf('2026-12-01', '2026-12-20', 'week');
    expect(b.map((x) => [x.key, x.to, x.label, x.sub])).toEqual([
      ['2026-12-01', '2026-12-06', '01/12', '01/12–06/12'],
      ['2026-12-07', '2026-12-13', '07/12', undefined],
      ['2026-12-14', '2026-12-20', '14/12', undefined],
    ]);
  });
  it('says «1 μέρα» for a week cut to the day of its heading, as a row and as a column', () => {
    const b = bucketsOf('2026-11-01', '2026-11-08', 'week');
    expect(b.map((x) => [x.label, x.sub])).toEqual([
      ['01/11', '1 μέρα'],
      ['02/11', undefined],
    ]);
    const def: TableDef = { ...days, period: { k: 'range', from: '2026-12-06', to: '2026-12-13' } };
    expect(run({ ...def, row: { by: 'day', step: 'week' } }).rows[0].sub).toBe('1 μέρα');
  });
  it('names months, with the year when the period has two', () => {
    expect(bucketsOf('2026-11-01', '2026-12-31', 'month').map((x) => x.label)).toEqual(['Νοέμβριος', 'Δεκέμβριος']);
    expect(bucketsOf('2026-12-10', '2027-01-31', 'month').map((x) => [x.label, x.sub])).toEqual([
      ['Δεκέμβριος 2026', '10/12–31/12'],
      ['Ιανουάριος 2027', undefined],
    ]);
  });
  it('gives each day its own step', () => {
    expect(bucketsOf('2026-12-22', '2026-12-23', 'day').map((x) => x.label)).toEqual(['Τρί 22/12', 'Τετ 23/12']);
  });
});

describe('what each day column is over many days', () => {
  const SUM = [
    'look.disch',
    'flow.in',
    'flow.out',
    'duty.men',
    'duty.empty',
    'duty.people',
    'duty.armed',
    'duty.posts',
    'duty.filled',
    'duty.aposts',
    'duty.afilled',
    'duty.aempty',
    'look.out',
    'look.back',
    'req.all',
    'req.ok',
    'req.no',
    'req.pending',
    'out.outs',
    'out.out',
    'out.dn',
    'ret.dn',
    'ret.out',
    'ret.tonight',
    'ret.tomorrow',
    'cadre.duty',
    'w.moves.out',
    'w.moves.in',
    'ends.day',
  ];
  const all = catalogueOf(s).filter((c) => c.shape === 'day');
  const duties = all.filter((c) => c.id.startsWith('duty.b:') || c.id.startsWith('duty.be:'));

  it('every day column has a rule; things of a day add, a column of now is nothing, the rest is a mean', () => {
    const expected = all.map((c) => [c.id, c.now ? 'none' : SUM.includes(c.id) || duties.includes(c) ? 'sum' : 'mean']);
    expect(all.map((c) => [c.id, c.overDays])).toEqual(expected);
    expect(SUM.filter((id) => !all.some((c) => c.id === id))).toEqual([]);
    expect(all.filter((c) => c.total === 'ratio')).toEqual([]);
  });
});

describe('weeks as rows', () => {
  const byDay = run(days);
  const byWeek = run(weeks);
  const cellsOf = (from: string, to: string, i: number) =>
    nums(byDay.rows.filter((r) => r.key >= from && r.key <= to).map((r) => r.cells[i]));

  it('adds what happens and averages a level, only up to today in the week of today', () => {
    expect(byWeek.rows.map((r) => r.key)).toEqual([
      '2026-12-01',
      '2026-12-07',
      '2026-12-14',
      '2026-12-21',
      '2026-12-28',
    ]);
    const today = byWeek.rows[2];
    expect(today.tag).toBe('today');
    expect(today.cells).toEqual([
      mean(cellsOf('2026-12-14', '2026-12-15', 0)),
      sum(cellsOf('2026-12-14', '2026-12-15', 1)),
      sum(cellsOf('2026-12-14', '2026-12-15', 2)),
    ]);
    expect(byWeek.rows.slice(3).every((r) => r.future)).toBe(true);
    expect(byWeek.averaged).toEqual(['str.present']);
  });

  it('closes with the days of the period, never a mean of means', () => {
    const [total, avg, max, min] = byWeek.ends;
    expect(total.label).toBe('Σύνολο ως σήμερα');
    expect(total.cells).toEqual([
      mean(cellsOf('2026-12-01', '2026-12-15', 0)),
      sum(cellsOf('2026-12-01', '2026-12-15', 1)),
      sum(cellsOf('2026-12-01', '2026-12-15', 2)),
    ]);
    expect(avg.label).toBe('Μέσος όρος ως σήμερα (3 εβδομάδες)');
    expect(max.cells[1]).toBe(Math.max(...nums(byWeek.rows.slice(0, 3).map((r) => r.cells[1]))));
    expect(min.cells[1]).toBe(Math.min(...nums(byWeek.rows.slice(0, 3).map((r) => r.cells[1]))));
  });

  it('filters and hides whole weeks, and sorts them', () => {
    const r = run({ ...weeks, hide: ['2026-12-07'], sort: { col: 'duty.men', dir: 'down' } });
    expect(r.rows.map((x) => x.key)).not.toContain('2026-12-07');
    expect(r.shown).toEqual({ n: 4, of: 5, hidden: 1 });
    const men = nums(r.rows.map((x) => x.cells[1]));
    expect(men).toEqual([...men].sort((a, b) => b - a));
    const few = run({ ...weeks, rows: [[{ f: 'duty.men', op: 'min', v: 1 }]] });
    expect(few.rows.every((x) => (x.cells[1] as number) >= 1)).toBe(true);
  });

  it('lists each man of a week once with his days', () => {
    const l = whoList(s, weeks, '2026-12-07', 'str.present', WHEN);
    if (!l.ok) throw new Error(l.error);
    expect(l.heads).toEqual(['Όνομα', 'Θάλαμος', 'Μέρες']);
    expect(l.n).toBe(byWeek.rows[1].cells[0]);
    expect(new Set(l.rows.map((r) => r.pid)).size).toBe(l.rows.length);
    expect(Math.round((sum(l.rows.map((r) => Number(r.cells[1]))) / 7) * 10) / 10).toBe(l.n);
    const duty = whoList(s, weeks, 'total', 'duty.men', WHEN);
    if (!duty.ok) throw new Error(duty.error);
    expect(duty.n).toBe(byWeek.ends[0].cells[1]);
  });

  it('writes own columns and own rows from the numbers of the week', () => {
    const r = run({
      ...weeks,
      cols: ['str.present', 'duty.men', 'own:abcdef'],
      own: [
        {
          id: 'own:abcdef',
          name: 'Ανά άνδρα',
          kind: 'div',
          f: { t: 'op', op: 'div', a: { t: 'col', id: 'duty.men' }, b: { t: 'col', id: 'str.present' } },
          show: 'num',
          dec: 2,
          end: 'same',
        },
      ],
      ownRows: [
        {
          id: 'row:abcdef',
          name: 'Δύο εβδομάδες',
          kind: 'sum',
          f: { t: 'op', op: 'plus', a: { t: 'col', id: '2026-12-07' }, b: { t: 'col', id: '2026-12-14' } },
        },
      ],
    });
    const w = r.rows[1];
    expect(w.cells[2]).toBeCloseTo((w.cells[1] as number) / (w.cells[0] as number), 6);
    expect(r.ownRows![0].cells[1]).toBe(nums(r.rows.slice(1, 3).map((x) => x.cells[1])).reduce((a, b) => a + b));
    // 7 days of one week and 2 of the next, as one period
    expect(r.ownRows![0].cells[0]).toBeCloseTo(sum(cellsOf('2026-12-07', '2026-12-15', 0)) / 9, 6);
  });

  it('makes months, and a year with 12 rows', () => {
    const r = run({ ...weeks, row: { by: 'day', step: 'month' }, period: { k: 'year' } });
    expect(r.rows).toHaveLength(12);
    expect(r.rows[0].label).toBe('Ιανουάριος');
    expect(resolvePeriod(s, { k: 'year' }, WHEN)).toMatchObject({ from: '2026-01-01', to: '2026-12-31' });
  });

  it('goes on paper with its own heading and one decimal for a mean', () => {
    const g = paperGrid(s, weeks, WHEN);
    expect(g.heads[0]).toBe('Εβδομάδα');
    expect(g.rows[0][0]).toBe('01/12 01/12–06/12');
    expect(g.rows[0][1]).toMatch(/^\d+,\d$/);
    expect(g.problem).toBe('');
  });

  it('keeps step and year in a stored table; a definition without them is as before', () => {
    expect(stored({ ...weeks, period: { k: 'year' } })).toEqual({ ...weeks, period: { k: 'year' } });
    expect(stored({ ...days, row: { by: 'day', step: 'decade' } })).toEqual(days);
    expect(run(days).averaged).toBeUndefined();
  });
});
