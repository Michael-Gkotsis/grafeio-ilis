// «Αναλύσεις», own rows: each kind of formula on rooms, days, soldiers and a thing, and the reader.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  checkedPlan,
  colTexts,
  readDef,
  rowCellText,
  rowTrial,
  rowWords,
  runTable,
  staysHome,
  whoList,
  PICKED_STAY,
  type OwnCol,
  type OwnRow,
  type OwnRowKind,
  type RowSpec,
  type TableAnswer,
  type TableDef,
  type Term,
} from '../src/core/tableview';
import { withoutCols } from '../src/core/tableview/fitDef';
import type { AppState } from '../src/shared/domain';
import { sameTable } from '../src/renderer/pages/tableview/model/edit';
import { TODAY, WHEN, world } from './support/tableview-world';
import { thingDef, thingsWorld, WHEN as THING_WHEN } from './support/tableview-things-world';

let s: AppState;
beforeAll(() => {
  s = world();
});

const c = (id: string): Term => ({ t: 'col', id });
const op = (o: 'plus' | 'minus' | 'times' | 'div', a: Term, b: Term): Term => ({ t: 'op', op: o, a, b });
const sum = (keys: string[]): Term => keys.slice(1).reduce((a, k) => op('plus', a, c(k)), c(keys[0]));
const list = (keys: string[]): Term => ({ t: 'mean', l: keys.map(c) });
const row = (kind: OwnRowKind, f: Term, id = 'row:aaaaaa'): OwnRow => ({ id, name: 'Δική', kind, f });

const answer = (def: TableDef, state = s, when = WHEN): TableAnswer => {
  const r = runTable(state, def, when);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const rooms = (cols: string[], ownRows?: OwnRow[], more: Partial<TableDef> = {}): TableDef => ({
  v: 1,
  row: { by: 'group', key: 'room' },
  cols,
  period: { k: 'month' },
  ...(ownRows ? { ownRows } : {}),
  ...more,
});
const cellsOf = (a: TableAnswer, key: string) => a.rows.find((r) => r.key === key)!.cells;
const only = (a: TableAnswer) => a.ownRows![0];
const COLS = ['str.total', 'pd.per'];

describe('a row that adds', () => {
  it('equals «Σύνολο» for every catalogue column that counts or divides, over all rooms', () => {
    const cols = colTexts(s)
      .filter((t) => (t.total === 'count' || t.total === 'ratio') && t.rows.includes('group'))
      .map((t) => t.id);
    expect(cols.length).toBeGreaterThan(40);
    const keys = answer(rooms(['str.total'])).rows.map((r) => r.key);
    const a = answer(rooms(cols, [row('sum', sum(keys))]));
    const total = a.ends.find((e) => e.key === 'total')!.cells;
    const made = only(a);
    // ratios are floats: compare to 9 places
    const near = (v: unknown) => (typeof v === 'number' ? Math.round(v * 1e9) / 1e9 : v);
    expect(Object.fromEntries(cols.map((id, k) => [id, near(made.cells[k])]))).toEqual(
      Object.fromEntries(cols.map((id, k) => [id, near(total[k])])),
    );
    expect(made.adds).toBe(true);
  });

  it('uses the rows there are and names the missing ones', () => {
    const a = answer(rooms(COLS, [row('sum', sum(['g:1', 'g:99']))]));
    expect(only(a).cells).toEqual(cellsOf(a, 'g:1'));
    expect(only(a).missing).toEqual(['g:99']);
    const none = answer(rooms(COLS, [row('sum', sum(['g:98', 'g:99']))]));
    expect(only(none).cells).toEqual([null, null]);
  });

  it('is made from hidden and filtered rows, and counts nowhere else', () => {
    const plain = answer(rooms(COLS));
    const own = [row('sum', sum(['g:1', 'g:2']))];
    const a = answer(rooms(COLS, own, { hide: ['g:1', 'g:2'], sort: { col: 'str.total', dir: 'down' } }));
    expect(a.rows.some((r) => r.key === 'g:1')).toBe(false);
    expect(only(a).cells[0]).toBe(Number(cellsOf(plain, 'g:1')[0]) + Number(cellsOf(plain, 'g:2')[0]));
    const without = answer(rooms(COLS, undefined, { hide: ['g:1', 'g:2'], sort: { col: 'str.total', dir: 'down' } }));
    const { ownRows: _o, ...rest } = a;
    expect(rest).toEqual(without);
    expect(a.sources).toBeUndefined();
  });

  it('makes an own column again on its numbers, not by adding percentages', () => {
    const share: OwnCol = {
      id: 'own:aaaaaa',
      name: 'Ποσοστό',
      kind: 'pct',
      f: op('div', c('st.APS'), c('str.total')),
      show: 'pct',
      dec: 1,
      end: 'same',
    };
    const def = rooms(['str.total', 'st.APS', share.id], [{ ...row('sum', sum(['g:1', 'g:2'])), name: '1 + 2' }], {
      own: [share],
    });
    // the numbers of the picture: 6 of 96 and 13 of 104 give 19 of 200
    const texts = colTexts(s);
    const plan = checkedPlan(def, () => texts);
    if (!plan.ok) throw new Error(plan.error);
    const src = (key: string, total: number, away: number) => ({ key, label: key, cells: [total, away] });
    const sources = [src('g:1', 96, 6), src('g:2', 104, 13)];
    const made = plan.finish({
      ok: true,
      from: TODAY,
      to: TODAY,
      ref: TODAY,
      rows: sources.map((x) => ({ ...x, kind: 'row' as const })),
      ends: [],
      ages: [],
      sources: { rows: sources },
    });
    if (!made.ok) throw new Error(made.error);
    const r = only(made);
    expect(r.cells).toEqual([200, 19, 9.5]);
    expect(rowCellText(r.cells[2], r.fmt[2])).toBe('9,5%');
    const trial = rowTrial(def.ownRows![0], r, def, texts).map((t) => [t.work, t.result]);
    expect(trial).toEqual([
      ['96 + 104', '200'],
      ['6 + 13', '19'],
      ['19 ÷ 200', '9,5%'],
    ]);
  });

  it('makes a ratio column from numerator and denominator', () => {
    const a = answer(rooms(['pd.per'], [row('sum', sum(['g:1', 'g:2']))]));
    const [n, d] = only(a).ratios!['pd.per'];
    expect(only(a).cells[0]).toBeCloseTo(n / d, 12);
    expect(rowTrial(row('sum', sum(['g:1', 'g:2'])), only(a), rooms(['pd.per']), colTexts(s))[0].work).toContain(' ÷ ');
  });
});

describe('the other kinds', () => {
  const two = (kind: OwnRowKind, f: Term, col = 'str.total') => {
    const a = answer(rooms([col], [row(kind, f)]));
    return { r: only(a), x: Number(cellsOf(a, 'g:1')[0]), y: Number(cellsOf(a, 'g:2')[0]) };
  };

  it('mean, difference, percentage, largest and a free formula', () => {
    const mean = two('mean', list(['g:1', 'g:2']));
    expect(mean.r.cells[0]).toBe((mean.x + mean.y) / 2);
    expect(mean.r.fmt[0]).toEqual({ dec: 1 });
    const diff = two('diff', op('minus', c('g:1'), c('g:2')));
    expect(diff.r.cells[0]).toBe(diff.x - diff.y);
    expect(diff.r.fmt[0]).toEqual({ dec: 0, signed: true });
    const pct = two('pct', op('div', c('g:1'), c('g:2')));
    expect(pct.r.cells[0]).toBeCloseTo((pct.x / pct.y) * 100, 9);
    expect(pct.r.fmt[0]).toEqual({ dec: 1, pct: true });
    const max = two('max', list(['g:1', 'g:2']));
    expect(max.r.cells[0]).toBe(Math.max(max.x, max.y));
    const free = two('free', op('times', c('g:1'), c('g:2')));
    expect(free.r.cells[0]).toBe(free.x * free.y);
    expect(free.r.adds).toBeUndefined();
  });

  it('a difference of percentages is percentage points', () => {
    const share: OwnCol = {
      id: 'own:aaaaaa',
      name: 'Π',
      kind: 'pct',
      f: op('div', c('str.present'), c('str.total')),
      show: 'pct',
      dec: 1,
      end: 'same',
    };
    const def = rooms([share.id], [row('diff', op('minus', c('g:1'), c('g:2')))], { own: [share] });
    const r = only(answer(def));
    expect(r.fmt[0]).toEqual({ dec: 1, signed: true, points: true });
    expect(rowCellText(-2.5, r.fmt[0])).toBe('−2,5 μον.');
  });

  it('a missing row or a division by 0 gives no value', () => {
    for (const kind of ['diff', 'pct'] as const)
      expect(two(kind, op(kind === 'diff' ? 'minus' : 'div', c('g:1'), c('g:99'))).r.cells).toEqual([null]);
    expect(two('free', op('times', c('g:1'), c('g:99'))).r.cells).toEqual([null]);
    expect(two('max', list(['g:1', 'g:99'])).r.cells[0]).toBe(two('max', list(['g:1', 'g:2'])).x);
    expect(two('mean', list(['g:1', 'g:99'])).r.cells[0]).toBe(two('mean', list(['g:1', 'g:2'])).x);
    const zero = op('div', c('g:1'), op('minus', c('g:2'), c('g:2')));
    expect(two('free', zero).r.cells).toEqual([null]);
  });

  it('writes the formula with the names of the rows', () => {
    const names = new Map([
      ['a', '1ος Λόχος'],
      ['b', '2ος Λόχος'],
    ]);
    expect(rowWords(row('sum', sum(['a', 'b'])), names)).toBe('1ος Λόχος + 2ος Λόχος');
    expect(rowWords(row('max', list(['a', 'z'])), names)).toBe('Μεγαλύτερο (1ος Λόχος, γραμμή που δεν υπάρχει)');
  });
});

describe('days, soldiers and a thing', () => {
  it('days: a sum and a difference', () => {
    const base: TableDef = { v: 1, row: { by: 'day' }, cols: ['str.present'], period: { k: 'month' } };
    const days = answer(base).rows.slice(0, 2);
    const a = answer({
      ...base,
      ownRows: [
        row('sum', sum([days[0].key, days[1].key])),
        row('diff', op('minus', c(days[0].key), c(days[1].key)), 'row:bbbbbb'),
      ],
    });
    const [x, y] = [Number(days[0].cells[0]), Number(days[1].cells[0])];
    expect(a.ownRows!.map((r) => r.cells[0])).toEqual([x + y, x - y]);
  });

  it('soldiers, also under groups with a group line as a row; the list is the soldiers', () => {
    const def: TableDef = {
      v: 1,
      row: { by: 'person', under: 'room' },
      cols: ['pd.duty'],
      period: { k: 'month' },
    };
    const plain = answer(def);
    const men = plain.rows.filter((r) => r.kind === 'row' && Number(r.cells[0]) > 0).slice(0, 2);
    const group = plain.rows.find((r) => r.key === 'g:1')!;
    const own = [row('sum', sum([men[0].key, men[1].key])), row('free', c('g:1'), 'row:bbbbbb')];
    const full = { ...def, ownRows: own };
    const a = answer({ ...full, hide: [men[0].key] });
    expect(a.ownRows![0].cells[0]).toBe(Number(men[0].cells[0]) + Number(men[1].cells[0]));
    // the group line counts the hidden soldier too
    expect(a.ownRows![1].cells[0]).toBe(group.cells[0]);
    const who = whoList(s, { ...full, hide: [men[0].key] }, own[0].id, 'pd.duty', WHEN);
    if (!who.ok) throw new Error(who.error);
    expect(who.rows.map((r) => r.pid)).toEqual(men.map((m) => m.pid));
    expect(who.n).toBe(a.ownRows![0].cells[0]);
    expect(staysHome(full)).toBe(PICKED_STAY);
  });

  it('a sum of rooms lists each man once; other kinds have no list', () => {
    const def = rooms(['str.total'], [row('sum', sum(['g:1', 'g:2'])), row('max', list(['g:1', 'g:2']), 'row:bbbbbb')]);
    const a = answer(def);
    const who = whoList(s, def, 'row:aaaaaa', 'str.total', WHEN);
    if (!who.ok) throw new Error(who.error);
    expect(who.n).toBe(a.ownRows![0].cells[0]);
    expect(who.rows).toHaveLength(who.n);
    expect(new Set(who.rows.map((r) => r.pid ?? r.name)).size).toBe(who.rows.length);
    expect(whoList(s, def, 'row:bbbbbb', 'str.total', WHEN)).toMatchObject({ ok: false });
    expect(staysHome(def)).toBe('');
  });

  it('a thing: records and group lines', () => {
    const state = thingsWorld();
    const def = thingDef('cadre', ['cadre.isPresent', 'cadre.duties'], {
      row: { by: 'thing', of: 'cadre' },
    });
    const items = answer(def, state, THING_WHEN).rows;
    const a = answer(
      { ...def, hide: [items[0].key], ownRows: [row('sum', sum([items[0].key, items[1].key]))] },
      state,
      THING_WHEN,
    );
    expect(only(a).cells[0]).toBe(Number(items[0].cells[0]) + Number(items[1].cells[0]));
    const grouped = thingDef('status', ['status.days'], { row: { by: 'thing', of: 'status', under: 'status.kind' } });
    const g = answer(grouped, state, THING_WHEN);
    const heads = g.rows.filter((r) => r.kind === 'group').slice(0, 2);
    expect(heads).toHaveLength(2);
    const both = answer({ ...grouped, ownRows: [row('sum', sum(heads.map((h) => h.key)))] }, state, THING_WHEN);
    expect(only(both).cells[0]).toBe(Number(heads[0].cells[0]) + Number(heads[1].cells[0]));
  });

  it('a comparison has no own rows', () => {
    const def = rooms(['str.total'], [row('sum', sum(['g:1', 'g:2']))], {
      cmp: { by: 'group', ids: ['1', '2'] },
      turned: true,
    });
    expect(answer(def).ownRows).toBeUndefined();
  });
});

describe('the definition', () => {
  const def = (ownRows: unknown, by: RowSpec = { by: 'group', key: 'room' }) => ({
    v: 1,
    row: by,
    cols: ['str.total'],
    period: { k: 'month' },
    ownRows,
  });
  const good = row('sum', sum(['g:1', 'g:2']));
  const error = (x: unknown): string => {
    const r = readDef(def(x));
    return r.ok ? '' : r.error;
  };

  it('keeps good rows; an empty list is left out', () => {
    const r = readDef(def([good]));
    expect(r.ok && r.def.ownRows).toEqual([good]);
    const none = readDef(def([]));
    expect(none.ok && 'ownRows' in none.def).toBe(false);
    if (r.ok) {
      expect(sameTable(r.def, { ...r.def, ownRows: undefined })).toBe(false);
      expect(withoutCols(r.def, new Set(), () => true).ownRows).toEqual([good]);
    }
  });

  it('refuses what it cannot compute, in Greek', () => {
    const bad: [unknown, RegExp][] = [
      ['x', /δεν διαβάζονται/],
      [Array.from({ length: 13 }, (_, i) => ({ ...good, id: 'row:aaaaa' + i.toString(36) })), /πάνω από 12/],
      [[good, good], /δεν διαβάζονται/],
      [[{ ...good, id: 'own:aaaaaa' }], /δεν διαβάζονται/],
      [[{ ...good, name: '' }], /όνομα/],
      [[{ ...good, name: 'α'.repeat(41) }], /όνομα/],
      [[{ ...good, say: 'α'.repeat(201) }], /πρόταση/],
      [[{ ...good, kind: 'median' }], /νεότερη/],
      [[{ ...good, extra: 1 }], /νεότερη/],
      [[row('free', { t: 'share', of: c('g:1') })], /δεν μπαίνουν σε δική σου γραμμή/],
      [[row('free', { t: 'rank', of: c('g:1'), dir: 'up' })], /δεν μπαίνουν/],
      [[row('free', c('row:bbbbbb'))], /άλλη δική σου γραμμή/],
      [[row('free', { t: 'num', v: 1 })], /τουλάχιστον μία/],
      [[row('sum', sum(['g:1', 'g:1']))], /δύο φορές/],
      [[row('sum', op('minus', c('g:1'), c('g:2')))], /νεότερη/],
      [[row('diff', op('minus', c('g:1'), { t: 'num', v: 2 }))], /νεότερη/],
      [[row('pct', sum(['g:1', 'g:2']))], /νεότερη/],
      [[row('max', sum(['g:1', 'g:2']))], /νεότερη/],
      [[row('free', { t: 'op' } as unknown as Term)], /γραμμής/],
    ];
    for (const [x, why] of bad) expect(error(x)).toMatch(why);
  });
});
