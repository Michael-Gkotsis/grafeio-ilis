// Time as columns: a column of a table of soldiers, groups or offices given also for each step of the period.
import { describe, expect, it } from 'vitest';
import { readDef, runTable, whoList, type CellV, type TableAnswer, type TableDef } from '../src/core/tableview';
import { paperGrid } from '../src/core/tableview/paper';
import { world, WHEN } from './support/tableview-world';

const s = world();
const stored = (x: unknown): TableDef | undefined => {
  const r = readDef(x);
  return r.ok ? r.def : undefined;
};
const people: TableDef = {
  v: 1,
  row: { by: 'person' },
  cols: ['pd.duty'],
  period: { k: 'months3' },
  split: { step: 'month', col: 'pd.duty' },
  ends: ['total'],
};
const rooms: TableDef = {
  v: 1,
  row: { by: 'group', key: 'room' },
  cols: ['str.present'],
  period: { k: 'month' },
  split: { step: 'week', col: 'str.present' },
  ends: ['total'],
};

const run = (def: TableDef): TableAnswer => {
  const r = runTable(s, def, WHEN);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const sum = (l: CellV[]) => l.reduce<number>((a, b) => a + (b as number), 0);

describe('a period column split', () => {
  const r = run(people);

  it('keeps the total of the whole period and gives each month the number of that month', () => {
    const { split: _split, ...plain } = people;
    expect(r.rows.map((x) => x.cells)).toEqual(run(plain).rows.map((x) => x.cells));
    expect(r.split!.heads.map((h) => h.label)).toEqual(['Οκτώβριος', 'Νοέμβριος', 'Δεκέμβριος']);
    const nov = run({ ...plain, period: { k: 'month', ym: '2026-11' } });
    for (const row of nov.rows.slice(0, 10)) expect(r.split!.rows[row.key][1]).toBe(row.cells[0]);
    expect(r.split!.ends.total![1]).toBe(nov.ends[0].cells[0]);
    expect(r.note).toBeUndefined();
  });

  it('says why the weeks do not add up when duties were written by hand for a month', () => {
    const w = run({ ...people, period: { k: 'month', ym: '2026-11' }, split: { step: 'week', col: 'pd.duty' } });
    const key = 'p2';
    const whole = w.rows.find((x) => x.key === key)!.cells[0] as number;
    expect(sum(w.split!.rows[key])).toBeLessThan(whole);
    expect(w.note).toContain('με το χέρι');
  });

  it('sorts the lines by the total and keeps their steps', () => {
    const sorted = run({ ...people, sort: { col: 'pd.duty', dir: 'down' } });
    const totals = sorted.rows.map((x) => x.cells[0] as number);
    expect(totals).toEqual([...totals].sort((a, b) => b - a));
    expect(sorted.split!.rows).toEqual(r.split!.rows);
  });

  it('counts only the soldiers who pass the filter', () => {
    const one = run({ ...people, who: [[{ f: 'f.room', op: 'is', v: ['1'] }]] });
    expect(one.rows.length).toBeLessThan(r.rows.length);
    expect(Object.keys(one.split!.rows)).toEqual(one.rows.map((x) => x.key));
  });

  it('gives an own column its formula in each step, and an own row its rows together', () => {
    const d: TableDef = {
      ...people,
      cols: ['pd.duty', 'own:abcdef'],
      own: [
        {
          id: 'own:abcdef',
          name: 'Διπλές',
          kind: 'free',
          f: { t: 'op', op: 'times', a: { t: 'col', id: 'pd.duty' }, b: { t: 'num', v: 2 } },
          show: 'num',
          dec: 0,
          end: 'same',
        },
      ],
      split: { step: 'month', col: 'own:abcdef' },
      ownRows: [
        {
          id: 'row:abcdef',
          name: 'Δύο',
          kind: 'sum',
          f: { t: 'op', op: 'plus', a: { t: 'col', id: 'p7' }, b: { t: 'col', id: 'p19' } },
        },
      ],
    };
    const x = run(d);
    expect(x.split!.rows.p7).toEqual(r.split!.rows.p7.map((v) => (v as number) * 2));
    expect(x.split!.own!['row:abcdef']).toEqual(
      r.split!.rows.p7.map((v, i) => ((v as number) + (r.split!.rows.p19[i] as number)) * 2),
    );
  });

  it('goes on paper as one more column for each month, after the split column', () => {
    const g = paperGrid(s, people, WHEN);
    expect(g.heads.slice(2)).toEqual(['Οκτώβριος', 'Νοέμβριος', 'Δεκέμβριος']);
    expect(g.rows[0]).toHaveLength(g.heads.length);
    expect(g.problem).toBe('');
  });
});

describe('a day column split', () => {
  const r = run(rooms);

  it('gives each step the mean of its days and the left number the mean of the period up to today', () => {
    expect(r.split!.heads).toHaveLength(5);
    expect(r.split!.heads[2].tag).toBe('today');
    expect(r.split!.heads[4].future).toBe(true);
    const days = run({ v: 1, row: { by: 'day' }, cols: ['str.present'], period: { k: 'month' } });
    const mean = (from: string, to: string) => {
      const l = days.rows.filter((x) => x.key >= from && x.key <= to).map((x) => x.cells[0]);
      return Math.round((sum(l) / l.length) * 10) / 10;
    };
    expect(r.ends[0].cells[0]).toBe(mean('2026-12-01', '2026-12-15'));
    expect(r.split!.ends.total![0]).toBe(mean('2026-12-01', '2026-12-06'));
    expect(r.split!.ends.total![2]).toBe(mean('2026-12-14', '2026-12-15'));
    expect(r.averaged).toEqual(['str.present']);
    expect(r.note).toBeUndefined();
  });

  it('lists the men behind the left number with their days', () => {
    const l = whoList(s, rooms, r.rows[0].key, 'str.present', WHEN);
    if (!l.ok) throw new Error(l.error);
    expect(l.heads).toEqual(['Όνομα', 'Θάλαμος', 'Μέρες']);
    expect(l.n).toBe(r.rows[0].cells[0]);
  });
});

describe('what cannot be split', () => {
  const error = (def: TableDef): string => {
    const x = runTable(s, def, WHEN);
    return x.ok ? '' : x.error;
  };

  it('refuses facts and texts, days, things and more than 62 columns', () => {
    expect(error({ ...people, cols: ['f.room'], split: { step: 'month', col: 'f.room' } })).toContain('δεν χωρίζεται');
    expect(error({ ...rooms, row: { by: 'day' } })).toContain('στις γραμμές');
    expect(
      error({
        ...people,
        row: { by: 'thing', of: 'seat' },
        cols: ['seat.duty'],
        split: { step: 'month', col: 'seat.duty' },
      }),
    ).not.toBe('');
    expect(error({ ...people, period: { k: 'year' }, split: { step: 'day', col: 'pd.duty' } })).toContain(
      'πιο μεγάλο βήμα',
    );
  });

  it('keeps a stored split, and reads a broken one away', () => {
    expect(stored(people)).toEqual(people);
    expect(stored({ ...people, split: { step: 'hour', col: 'pd.duty' } })?.split).toBeUndefined();
    expect(stored({ ...people, split: { step: 'month', col: 'nothing' } })?.split).toBeUndefined();
  });
});
