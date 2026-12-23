// «Αναλύσεις», «Ποσοστό»: what a column is a percentage of, totals made again, own rows, offices, the reader.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  checkedPlan,
  colTexts,
  mergeAnswers,
  officeDef,
  pctOffered,
  readDef,
  rowWhy,
  runTable,
  totalWhy,
  usedPct,
  type PctSpec,
  type TableAnswer,
  type TableDef,
} from '../src/core/tableview';
import { withoutCols } from '../src/core/tableview/fitDef';
import { viewColIds } from '../src/core/tableview/savedView';
import type { AppState } from '../src/shared/domain';
import { TODAY, WHEN, world } from './support/tableview-world';

let s: AppState;
beforeAll(() => {
  s = world();
});

const BOTH = (of: PctSpec['of']): PctSpec => ({ show: 'both', of });
const groups = (pct: TableDef['pct'], extra: Partial<TableDef> = {}): TableDef => ({
  v: 1,
  row: { by: 'group', key: 'room' },
  cols: ['str.total', 'str.present'],
  period: { k: 'today' },
  ...(pct ? { pct } : {}),
  ...extra,
});
const answer = (def: TableDef, state = s): TableAnswer => {
  const r = runTable(state, def, WHEN);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const col = (id: string) => colTexts(s).find((c) => c.id === id)!;
const pctOf = (a: number, b: number) => (a / b) * 100;

describe('a percentage of groups', () => {
  it('leaves the numbers byte for byte and adds the percentages', () => {
    const plain = answer(groups(undefined));
    const { pct, ...rest } = answer(groups({ 'str.present': BOTH('row') }));
    expect(rest).toEqual(plain);
    const present = pct!['str.present'];
    for (const r of plain.rows) {
      const [all, here] = r.cells as number[];
      expect(present.rows[r.key].den).toBe(all);
      expect(present.rows[r.key].v).toBeCloseTo(pctOf(here, all), 8);
    }
  });

  it('makes «Σύνολο» from the totals, not from the rows', () => {
    const a = answer(groups({ 'str.present': BOTH('row') }));
    const [all, here] = a.ends.find((e) => e.key === 'total')!.cells as number[];
    expect(a.pct!['str.present'].ends.total).toEqual({ v: pctOf(here, all), den: all });
  });

  it('of the column total: each row is its part, the total is 100%', () => {
    const a = answer(groups({ 'str.present': BOTH('total') }, { ends: ['total', 'mean'] }));
    const whole = a.ends.find((e) => e.key === 'total')!.cells[1] as number;
    for (const r of a.rows)
      expect(a.pct!['str.present'].rows[r.key].v).toBeCloseTo(pctOf(r.cells[1] as number, whole), 8);
    expect(a.pct!['str.present'].ends.total!.v).toBe(100);
    const mean = a.pct!['str.present'].ends.mean!;
    expect(mean.v).toBeCloseTo(100 / a.rows.length, 8);
  });

  it('the «Μέσος όρος» is the mean number over the mean base', () => {
    const a = answer(groups({ 'str.present': BOTH('row') }, { ends: ['mean'] }));
    const sum = (i: number) => a.rows.reduce((t, r) => t + (r.cells[i] as number), 0);
    expect(a.pct!['str.present'].ends.mean!.v).toBeCloseTo(pctOf(sum(1), sum(0)), 8);
  });

  it('of another column, and a base of 0 gives no value', () => {
    const a = answer(groups({ 'str.present': BOTH({ col: 'str.away' }) }));
    const away = answer(groups(undefined, { cols: ['str.present', 'str.away'] }));
    for (const r of away.rows) {
      const [here, gone] = r.cells as number[];
      const got = a.pct!['str.present'].rows[r.key];
      expect(got.den).toBe(gone);
      if (gone) expect(got.v).toBeCloseTo(pctOf(here, gone), 8);
      else expect(got.v).toBeNull();
    }
  });

  it('sorts by the percentage when only the percentage shows, else by the number', () => {
    const sort = { col: 'str.present', dir: 'down' as const };
    const by = (show: 'pct' | 'both') => answer(groups({ 'str.present': { show, of: 'row' } }, { sort }));
    const shares = by('pct').rows.map((r) => by('pct').pct!['str.present'].rows[r.key].v!);
    expect(shares).toEqual([...shares].sort((x, y) => y - x));
    const numbers = by('both').rows.map((r) => r.cells[1] as number);
    expect(numbers).toEqual([...numbers].sort((x, y) => y - x));
  });

  it('an own row that adds is made from the sum of its rows', () => {
    const def = groups(
      { 'str.present': BOTH('row') },
      {
        ownRows: [
          {
            id: 'row:aaaaaa',
            name: 'Δύο',
            kind: 'sum',
            f: { t: 'op', op: 'plus', a: { t: 'col', id: 'g:1' }, b: { t: 'col', id: 'g:2' } },
          },
        ],
      },
    );
    const a = answer(def);
    const [x, y] = ['g:1', 'g:2'].map((k) => a.rows.find((r) => r.key === k)!.cells as number[]);
    expect(a.ownRows![0].cells).toEqual([x[0] + y[0], x[1] + y[1]]);
    expect(a.pct!['str.present'].own['row:aaaaaa']).toEqual({ v: pctOf(x[1] + y[1], x[0] + y[0]), den: x[0] + y[0] });
  });

  it('a comparison gives the difference in points', () => {
    const ids = ['1', '2'].map((n) => 'g:' + n);
    const def = groups({ 'str.present': BOTH('row') }, { turned: true, cmp: { by: 'group', ids, diff: true } });
    const a = answer(def);
    const [x, y] = a.rows.map((r) => a.pct!['str.present'].rows[r.key].v!);
    const round = (v: number) => Math.round(v * 10) / 10;
    expect(a.pct!['str.present'].diff).toBeCloseTo(round(round(y) - round(x)), 8);
  });
});

describe('a percentage of soldiers', () => {
  const people = (pct: TableDef['pct']): TableDef => ({
    v: 1,
    row: { by: 'person' },
    cols: ['pd.duty', 'pd.week'],
    period: { k: 'month' },
    pct,
  });
  it('is of all his column, or of another column of his own line', () => {
    const a = answer(people({ 'pd.duty': BOTH('total'), 'pd.week': BOTH({ col: 'pd.duty' }) }));
    const whole = a.rows.reduce((t, r) => t + (r.cells[0] as number), 0);
    for (const r of a.rows.slice(0, 5)) {
      const [duty, week] = r.cells as number[];
      expect(a.pct!['pd.duty'].rows[r.key].v).toBeCloseTo(pctOf(duty, whole), 8);
      if (duty) expect(a.pct!['pd.week'].rows[r.key].v).toBeCloseTo(pctOf(week, duty), 8);
    }
  });
  it('has no «Δύναμη» of one man, and no percentage of a yes/no or words', () => {
    expect(rowWhy(col('pd.duty'), { by: 'person' })).not.toBe('');
    expect(rowWhy(col('pd.duty'), { by: 'group', key: 'room' })).toBe('Μετράει υπηρεσίες, όχι άτομα');
    expect(pctOffered(col('str.present'), { by: 'person' })).toBe(false);
    expect(pctOffered(col('p.rank'), { by: 'group', key: 'room' })).toBe(false);
  });
});

describe('what is refused', () => {
  it('a level of the days has no total', () => {
    const day: TableDef = { v: 1, row: { by: 'day' }, cols: ['str.present'], period: { k: 'month' } };
    expect(totalWhy(col('str.present'), day)).not.toBe('');
    expect(usedPct({ ...day, pct: { 'str.present': BOTH('total') } }, colTexts(s))).toEqual([]);
    expect(usedPct({ ...day, pct: { 'str.present': BOTH('row') } }, colTexts(s))).toHaveLength(1);
  });
  it('a gone base column leaves the number', () => {
    const def = groups({ 'str.present': BOTH({ col: 'str.gone' }) });
    expect(answer(def)).toEqual(answer(groups(undefined)));
  });
  it('the reader drops junk', () => {
    const r = readDef({
      ...groups(undefined),
      pct: {
        'str.present': BOTH('row'),
        'str.total': { show: 'x', of: 'row' },
        gone: BOTH('row'),
        'own:aaaaaa': BOTH('row'),
      },
    });
    expect(r.ok && r.def.pct).toEqual({ 'str.present': BOTH('row') });
    for (const pct of [null, 1, 'a', [], { 'str.present': null }, { 'str.present': BOTH({ col: 'str.present' }) }]) {
      const got = readDef({ ...groups(undefined), pct });
      expect(got.ok && got.def.pct).toBeFalsy();
    }
  });
  it('a column that leaves the table takes its entry, and the base is kept by name', () => {
    const def = groups({ 'str.present': BOTH({ col: 'str.away' }) });
    expect(viewColIds(def)).toContain('str.away');
    expect(withoutCols(def, new Set(['str.present']), () => true).pct).toBeUndefined();
    expect(withoutCols(def, new Set(), (c) => c !== 'str.away').pct).toBeUndefined();
    expect(withoutCols(def, new Set(), () => true).pct).toEqual(def.pct);
  });
});

describe('days, steps of time and other things', () => {
  it('a day is a percentage of the «Δύναμη» of that day', () => {
    const def: TableDef = {
      v: 1,
      row: { by: 'day' },
      cols: ['str.present'],
      period: { k: 'month' },
      pct: { 'str.present': BOTH('row') },
    };
    const a = answer(def);
    const strength = answer({ ...def, cols: ['str.total'], pct: undefined });
    for (const [i, r] of a.rows.entries()) {
      if (typeof r.cells[0] !== 'number') continue;
      const all = strength.rows[i].cells[0] as number;
      expect(a.pct!['str.present'].rows[r.key].v).toBeCloseTo(pctOf(r.cells[0], all), 8);
    }
  });

  it('the steps of the time split stay numbers', () => {
    const def: TableDef = {
      v: 1,
      row: { by: 'person' },
      cols: ['pd.duty'],
      period: { k: 'months3' },
      split: { step: 'month', col: 'pd.duty' },
      pct: { 'pd.duty': BOTH('total') },
    };
    const a = answer(def);
    const plain = answer({ ...def, pct: undefined });
    expect(a.rows.map((r) => r.cells)).toEqual(plain.rows.map((r) => r.cells));
    expect(Object.keys(a.pct!)).toEqual(['pd.duty']);
  });

  it('a table of seats: each service is its part of all', () => {
    const def: TableDef = {
      v: 1,
      row: { by: 'thing', of: 'seat', under: 'seat.service', fold: true },
      cols: ['seat.empty'],
      period: { k: 'month' },
      pct: { 'seat.empty': BOTH('total') },
    };
    const a = answer(def);
    const whole = a.ends.find((e) => e.key === 'total')!.cells[0] as number;
    expect(whole).toBeGreaterThan(0);
    for (const row of a.rows)
      expect(a.pct!['seat.empty'].rows[row.key].v).toBeCloseTo(pctOf(row.cells[0] as number, whole), 8);
  });
});

describe('«Όλη η Μονάδα»', () => {
  it('each office and the total come from the joined numbers', () => {
    const def: TableDef = {
      v: 1,
      row: { by: 'office' },
      cols: ['str.present'],
      period: { k: 'today' },
      pct: { 'str.present': BOTH('row') },
    };
    const plan = checkedPlan(def, () => colTexts(s), true);
    if (!plan.ok) throw new Error(plan.error);
    expect(plan.base.pct).toBeUndefined();
    const parts = [s, world(20)].map((st, i) => ({
      id: 'o' + i,
      name: 'o' + i,
      day: TODAY,
      answer: answer(officeDef(plan.base, 'o' + i), st),
    }));
    const r = plan.finish(mergeAnswers(plan.base, colTexts(s), parts, { from: TODAY, to: TODAY, ref: TODAY }));
    if (!r.ok) throw new Error(r.error);
    const sum = (i: number) => parts.reduce((t, p) => t + (p.answer.ends[0].cells[i] as number), 0);
    const at = (id: string) => plan.base.cols.indexOf(id);
    expect(r.pct!['str.present'].ends.total!.v).toBeCloseTo(pctOf(sum(at('str.present')), sum(at('str.total'))), 8);
    expect(r.ends[0].cells).toHaveLength(1);
  });
});
