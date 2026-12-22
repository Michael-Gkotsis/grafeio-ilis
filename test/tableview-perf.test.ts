// «Αναλύσεις», the table engine: a table of 139 soldiers with ten day columns stays inside generous limits (a development PC is about 6-10
// times faster than the Atom target).
import { beforeAll, describe, expect, it } from 'vitest';
import { catalogueOf, runTable, type TableDef } from '../src/core/tableview';
import { benchState } from '../bench/state';
import type { AppState } from '../src/shared/domain';

const END = '2026-12-15';
const COLS = [
  'str.total',
  'str.present',
  'str.kol',
  'str.away',
  'str.free',
  'duty.men',
  'duty.empty',
  'cat.abs',
  'look.out',
  'look.back',
];
let s: AppState;
beforeAll(() => {
  s = benchState({ n: 139, days: 364, fut: 0, end: END });
}, 120_000);

const time = (def: TableDef): number => {
  const a = performance.now();
  const r = runTable({ ...s }, def, { today: END, now: 600 });
  const ms = performance.now() - a;
  if (!r.ok) throw new Error(r.error);
  return ms;
};

describe('table speed', () => {
  it('a month of days', () => {
    expect(time({ v: 1, row: { by: 'day' }, cols: COLS, period: { k: 'month' } })).toBeLessThan(1500);
  });
  it('a year of days', () => {
    const year = { k: 'range', from: '2025-12-16', to: END } as const;
    expect(time({ v: 1, row: { by: 'day' }, cols: COLS, period: year })).toBeLessThan(12_000);
  }, 60_000);
  it('a month of people', () => {
    const def: TableDef = {
      v: 1,
      row: { by: 'person', under: 'room' },
      cols: [
        'pd.duty',
        'pd.hol',
        'pd.diff',
        'pd.can',
        'dt.last',
        'pd.away',
        'pd.leave',
        'pd.med',
        'lv.kan',
        'dt.disch',
      ],
      period: { k: 'month' },
    };
    expect(time(def)).toBeLessThan(2000);
  });
  it('a month of days with a filter stays near the same time', () => {
    const def: TableDef = {
      v: 1,
      row: { by: 'day' },
      cols: COLS,
      period: { k: 'month' },
      who: [
        [
          { f: 'f.room', op: 'is', v: ['1', '2', '3'] },
          { f: 'str.away', op: 'no' },
        ],
        [{ f: 'pd.duty', op: 'min', v: 3 }],
      ],
    };
    expect(time(def)).toBeLessThan(2000);
  });
});

// limits: about 4 times the time measured on the build machine (124 ms and 390 ms)
describe('table speed with many columns', () => {
  let big: AppState;
  beforeAll(() => {
    big = benchState({ n: 150, days: 364, fut: 0, end: END });
  }, 120_000);
  const timed = (def: TableDef): number => {
    const a = performance.now();
    const r = runTable({ ...big }, def, { today: END, now: 600 });
    const ms = performance.now() - a;
    if (!r.ok) throw new Error(r.error);
    return ms;
  };
  const colsOf = (day: boolean, n: number): string[] =>
    catalogueOf(big)
      .filter((c) => !!c.day === day)
      .slice(0, n)
      .map((c) => c.id);

  it('a month of days with 40 columns', () => {
    const cols = colsOf(true, 40);
    expect(cols.length).toBe(40);
    expect(timed({ v: 1, row: { by: 'day' }, cols, period: { k: 'month' } })).toBeLessThan(600);
  }, 60_000);
  it('150 soldiers with 60 columns', () => {
    const cols = colsOf(false, 60);
    expect(cols.length).toBe(60);
    expect(timed({ v: 1, row: { by: 'person' }, cols, period: { k: 'month' } })).toBeLessThan(1600);
  }, 60_000);
});
