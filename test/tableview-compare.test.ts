// «Σύγκριση» of «Αναλύσεις»: every line of a comparison says what the ordinary table says for the same thing.
import { describe, expect, it } from 'vitest';
import {
  comparedDef,
  periodSpans,
  readDef,
  runTable,
  whoList,
  type Comparison,
  type RowSpec,
  type TableAnswer,
  type TableDef,
} from '../src/core/tableview';
import { TODAY, WHEN, world } from './support/tableview-world';

const s = world();
const month = { k: 'month' } as const;
const COLS = ['str.present', 'str.away', 'pd.men', 'pd.duty', 'pd.per', 'pd.leave'];
const ask = (def: TableDef, when = WHEN): TableAnswer => {
  const r = runTable(s, def, when);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const ROOMS: RowSpec = { by: 'group', key: 'room' };
const rooms = (ids: string[], more: Partial<Comparison> = {}): TableDef => ({
  v: 1,
  row: ROOMS,
  cols: COLS,
  period: month,
  turned: true,
  cmp: { by: 'group', ids, ...more } as Comparison,
});
const periods = (list: Extract<Comparison, { by: 'period' }>['list'], cols = COLS): TableDef => ({
  v: 1,
  row: { by: 'office' },
  cols,
  period: month,
  turned: true,
  cmp: { by: 'period', list },
});

describe('reading a comparison', () => {
  const read = (row: RowSpec, cmp: unknown) => {
    const r = readDef({ v: 1, row, cols: ['pd.duty'], period: month, cmp });
    if (!r.ok) throw new Error(r.error);
    return r.def;
  };
  it('turns the table, drops repeats and cuts at the limit', () => {
    const d = read(ROOMS, { by: 'group', ids: ['3', '3', '5', 7, ''], diff: true });
    expect(d.cmp).toEqual({ by: 'group', ids: ['3', '5'], diff: true });
    expect(d.turned).toBe(true);
    const many = Array.from({ length: 12 }, (_, i) => String(i + 1));
    expect((read(ROOMS, { by: 'group', ids: many }).cmp as { ids: string[] }).ids).toHaveLength(8);
    expect(
      (read({ by: 'person' }, { by: 'person', ids: [1, 2, 3, 4, 5, -1, 1.5] }).cmp as { ids: number[] }).ids,
    ).toEqual([1, 2, 3, 4]);
    const list = [
      { k: 'back', n: 0 },
      { k: 'back', n: 0 },
      { k: 'back', n: 25 },
      { k: 'range', from: '2026-12-02', to: '2026-12-01' },
    ];
    expect(read({ by: 'office' }, { by: 'period', list }).cmp).toEqual({ by: 'period', list: [{ k: 'back', n: 0 }] });
  });
  it.each([
    [ROOMS, 'x'],
    [ROOMS, { by: 'group', ids: [] }],
    [ROOMS, { by: 'person', ids: [1] }],
    [ROOMS, { by: 'thing', ids: ['1'] }],
    [{ by: 'group', key: 'rank' } as RowSpec, { by: 'group', ids: ['ΣΤΡ'] }],
    [{ by: 'day' } as RowSpec, { by: 'period', list: [{ k: 'back', n: 1 }] }],
    [{ by: 'office' } as RowSpec, { by: 'period', list: [{ k: 'range', from: '2026-02-30', to: '2026-03-01' }, null] }],
    [{ by: 'office' } as RowSpec, { by: 'period', list: 'x' }],
  ])('junk gives no comparison: %j %j', (row, cmp) => {
    const d = read(row, cmp);
    expect(d.cmp).toBeUndefined();
    expect(d.turned).toBeUndefined();
  });
  it('the engine ignores sorting, hiding, filters on lines and closing lines', () => {
    const def: TableDef = {
      ...rooms(['5', '3']),
      sort: { col: 'pd.duty', dir: 'up' },
      rows: [[{ f: 'pd.duty', op: 'min', v: 999 }]],
      hide: ['g:3'],
      ends: ['total', 'mean'],
    };
    expect(comparedDef(def).ends).toEqual([]);
    const r = ask(def);
    expect(r.rows.map((x) => x.key)).toEqual(['g:5', 'g:3']);
    expect(r.ends).toEqual([]);
    expect(r.shown).toBeUndefined();
  });
});

describe('rooms, platoons, series and soldiers', () => {
  const plain = ask({ v: 1, row: ROOMS, cols: COLS, period: month });
  it('a room line equals the line of the same room in the ordinary table, in the asked order', () => {
    const r = ask(rooms(['5', '3']));
    expect(r.rows.map((x) => x.label)).toEqual(['Θ5', 'Θ3']);
    for (const line of r.rows) expect(line.cells).toEqual(plain.rows.find((x) => x.key === line.key)!.cells);
  });
  it('a room with nobody counts 0; a room that is gone has its id and no numbers', () => {
    const t = { ...s, settings: { ...s.settings, rooms: { ...s.settings.rooms!, n: 30 } } };
    const r = runTable(t, rooms(['29', '99']), WHEN);
    if (!r.ok) throw new Error(r.error);
    expect(r.rows.map((x) => x.label)).toEqual(['Θ29', '99']);
    expect(r.rows[0].cells.slice(0, 3)).toEqual([0, 0, 0]);
    expect(r.rows[1].cells).toEqual(COLS.map(() => null));
    const who = whoList(t, rooms(['29', '99']), 'g:29', 'pd.men', WHEN);
    expect(who.ok && who.n).toBe(0);
  });
  it('platoons and series compare too', () => {
    for (const key of ['platoon', 'esso'] as const) {
      const all = ask({ v: 1, row: { by: 'group', key }, cols: COLS, period: month });
      const id = all.rows[0].key.slice(2);
      const r = ask({ ...rooms([id]), row: { by: 'group', key } });
      expect(r.rows[0].cells).toEqual(all.rows[0].cells);
    }
  });
  it('a soldier line equals his line of the ordinary table; a gone soldier has no numbers', () => {
    const def: TableDef = { v: 1, row: { by: 'person' }, cols: ['f.rank', 'pd.duty'], period: month };
    const all = ask(def);
    const r = ask({ ...def, turned: true, cmp: { by: 'person', ids: [5, 2, 4444] } });
    expect(r.rows.map((x) => x.key)).toEqual(['p5', 'p2', 'p4444']);
    for (const line of r.rows.slice(0, 2)) expect(line.cells).toEqual(all.rows.find((x) => x.key === line.key)!.cells);
    expect(r.rows[0].label).toBe(r.rows[0].short);
    expect(r.rows[2]).toMatchObject({ label: '4444', cells: [null, null] });
  });
  it('a press on a number lists what the number counts', () => {
    const def = rooms(['3', '5']);
    const r = ask(def);
    for (const [at, col] of COLS.entries()) {
      const who = whoList(s, def, 'g:3', col, WHEN);
      expect(who.ok && who.n).toBe(r.rows[0].cells[at]);
      expect(who.ok && who.title).toContain('Θ3');
    }
  });
});

describe('periods', () => {
  const spans = (list: Parameters<typeof periodSpans>[0], today: string) =>
    periodSpans(list, { today, now: 0 }).map((x) => [x.from, x.to, x.label, x.sub]);
  const two = [
    { k: 'back', n: 1 },
    { k: 'back', n: 0 },
  ] as const;
  it('a running month cuts the other months to the same days', () => {
    expect(spans([...two], '2026-12-23')).toEqual([
      ['2026-11-01', '2026-11-23', 'Νοέμβριος', '01/11–23/11'],
      ['2026-12-01', '2026-12-23', 'Δεκέμβριος', '01/12–23/12'],
    ]);
    expect(spans([...two], '2026-12-31').map((x) => x.slice(0, 2))).toEqual([
      ['2026-11-01', '2026-11-30'],
      ['2026-12-01', '2026-12-31'],
    ]);
    expect(spans([...two], '2026-12-30')[0][1]).toBe('2026-11-30');
  });
  it('without this month the months are whole; an earlier year is named', () => {
    expect(
      spans(
        [
          { k: 'back', n: 1 },
          { k: 'back', n: 12 },
        ],
        '2026-12-23',
      ),
    ).toEqual([
      ['2026-11-01', '2026-11-30', 'Νοέμβριος', '01/11–30/11'],
      ['2025-12-01', '2025-12-31', 'Δεκέμβριος 2025', '01/12–31/12'],
    ]);
    expect(spans([{ k: 'range', from: '2026-12-01', to: '2026-12-07' }], '2026-12-23')[0].slice(2)).toEqual([
      '01/12–07/12',
      undefined,
    ]);
  });
  it('a period line equals «Σύνολο» of the ordinary table of that period', () => {
    const def = periods([...two]);
    const r = ask(def);
    expect(r.rows.map((x) => [x.key, x.label, x.sub])).toEqual([
      ['c:0', 'Νοέμβριος', '01/11–15/11'],
      ['c:1', 'Δεκέμβριος', '01/12–15/12'],
    ]);
    const spanned = [
      ['2026-11-01', '2026-11-15'],
      ['2026-12-01', TODAY],
    ];
    for (const [i, [from, to]] of spanned.entries()) {
      const table = ask({ v: 1, row: ROOMS, cols: COLS, period: { k: 'range', from, to } });
      // the columns of groups are counted too («Υπηρεσίες ανά άτομο»)
      expect(r.rows[i].cells[4]).not.toBeNull();
      expect(r.rows[i].cells).toEqual(table.ends.find((e) => e.key === 'total')!.cells);
      for (const [at, col] of COLS.entries()) {
        const who = whoList(s, def, 'c:' + i, col, WHEN);
        expect(who.ok && who.n).toBe(r.rows[i].cells[at]);
        expect(who.ok && who.title).toContain(r.rows[i].label);
      }
    }
    expect([r.from, r.to]).toEqual(['2026-11-01', TODAY]);
  });
});

describe('the difference and own columns', () => {
  it('second minus first, numbers only, with exactly two lines', () => {
    const def = rooms(['3', '5'], { diff: true });
    const r = ask({ ...def, cols: [...COLS, 'f.rank', 'dt.last'] });
    const [a, b] = r.rows;
    expect(r.diff!.slice(0, 6)).toEqual(
      a.cells
        .slice(0, 6)
        .map((v, i) => (typeof v === 'number' ? Math.round(((b.cells[i] as number) - v) * 10) / 10 : null)),
    );
    expect(r.diff!.slice(6)).toEqual([null, null]);
    expect(ask(rooms(['3', '5', '6'], { diff: true })).diff).toBeUndefined();
    expect(ask(rooms(['3', '5'])).diff).toBeUndefined();
  });
  it('an own column is made on the compared lines; its share is of the whole office', () => {
    const col = (id: string) => ({ t: 'col' as const, id });
    const own = [
      {
        id: 'own:abcdef',
        name: 'Μερίδιο',
        kind: 'free' as const,
        f: { t: 'share' as const, of: col('pd.duty') },
        show: 'pct' as const,
        dec: 1 as const,
        end: 'none' as const,
      },
    ];
    const read = readDef({ ...rooms(['3', '5']), cols: ['pd.duty', 'own:abcdef'], own });
    if (!read.ok) throw new Error(read.error);
    const r = ask(read.def);
    const whole = ask({ v: 1, row: ROOMS, cols: ['pd.duty'], period: month }).ends[0].cells[0] as number;
    for (const line of r.rows) expect(line.cells[1]).toBeCloseTo((100 * (line.cells[0] as number)) / whole, 6);
    expect(r.ends).toEqual([]);
  });
});
