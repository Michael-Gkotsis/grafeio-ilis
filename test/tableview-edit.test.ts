// The changes of a table definition: each gives a definition that the engine reads and runs.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  colById,
  colTexts,
  MAX_COLS,
  readDef,
  runTable,
  sayOf,
  type RowSpec,
  type TableDef,
} from '../src/core/tableview';
import { barWordsOf } from './support/tableview-bar';
import { BLANK, condWords, draftsOf, filterCols, opsFor, toConds } from '../src/renderer/pages/tableview/model/conds';
import { findCols, matchRange, sectionsOf } from '../src/renderer/pages/tableview/model/colList';
import * as E from '../src/renderer/pages/tableview/model/edit';
import { defOf } from '../src/renderer/pages/tableview/model/views';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';
import { sampleViews } from './support/sample-views';

const WHEN = { today: '2026-12-22', now: 600 };
let s: AppState;
beforeAll(() => {
  s = fakeState(20);
});

const views = () => sampleViews(true);
const ready = (id: string): TableDef => defOf(views().find((v) => v.id === id)!, undefined);

/** The definition is one the engine reads and answers. */
function runs(def: TableDef) {
  const read = readDef(def);
  expect(read.ok, JSON.stringify(def)).toBe(true);
  if (!read.ok) return undefined;
  expect(read.def).toEqual(def);
  const r = runTable(s, def, WHEN);
  expect(r.ok, r.ok ? '' : r.error).toBe(true);
  return r.ok ? r : undefined;
}

const ROWS: RowSpec[] = [
  { by: 'day' },
  { by: 'person' },
  { by: 'person', under: 'room' },
  { by: 'group', key: 'rank' },
  { by: 'office' },
];

describe('setRow', () => {
  it('every ready view can become every row kind, and the result runs', () => {
    for (const v of views()) {
      for (const row of ROWS) {
        const def = E.setRow(s, ready(v.id), row);
        expect(def.row).toEqual(row);
        expect(def.cols.length).toBeGreaterThan(0);
        expect(def.cols.every((c) => colById(s, c)!.rows.includes(row.by))).toBe(true);
        runs(def);
      }
    }
  });
  it('takes the small start set when nothing fits, and drops what no longer makes sense', () => {
    const day = ready('month-days');
    const full = { ...day, sort: { col: 'str.present', dir: 'down' as const }, hide: ['2026-12-01'] };
    const person = E.setRow(s, full, { by: 'person' });
    expect(person.cols).toEqual(['f.rank', 'f.room', 'pd.duty']);
    expect([person.sort, person.hide, person.ends]).toEqual([undefined, undefined, undefined]);
    const rooms = E.setTurned(ready('month-duty-rooms'), true);
    expect(E.setRow(s, rooms, { by: 'day' }).turned).toBe(true);
    expect(E.setRow(s, rooms, { by: 'day' }).ends).toEqual(['mean', 'max']);
    expect(E.setRow(s, ready('month-days'), { by: 'group', key: 'rank' }).ends).toBeUndefined();
  });
  it('gives the columns of the ready view back when told to', () => {
    const day = ready('month-days');
    const away = E.setRow(s, day, { by: 'person' });
    expect(E.setRow(s, away, { by: 'day' }, day.cols).cols).toEqual(day.cols);
  });
  it('keeps the soldiers that were hidden when only the group lines change', () => {
    const d = E.hideRow(ready('month-duty-people'), '3');
    expect(E.setRow(s, d, { by: 'person', under: 'rank' }).hide).toEqual(['3']);
    expect(E.setRow(s, d, { by: 'group', key: 'rank' }).hide).toBeUndefined();
  });
});

describe('the columns', () => {
  it('adds after its section, moves among all, drops, and never goes below one', () => {
    const d = ready('month-days');
    const added = E.addCol(s, d, 'str.total');
    const at = added.cols.indexOf('str.total');
    expect(at).toBeGreaterThan(0);
    expect(colById(s, added.cols[at - 1])!.section).toBe(colById(s, 'str.total')!.section);
    expect(E.addCol(s, added, 'str.total')).toBe(added);
    expect(E.addCol(s, d, 'f.rank')).toBe(d);
    expect(E.addCol(s, d, 'str.total', d.cols[0]).cols[1]).toBe('str.total');
    expect(E.moveCol(d, d.cols[1], -1).cols[0]).toBe(d.cols[1]);
    expect(E.moveCol(d, d.cols[0], -1)).toBe(d);
    const one = d.cols.slice(1).reduce((x, c) => E.dropCol(x, c), d);
    expect(one.cols).toEqual([d.cols[0]]);
    expect(E.dropCol(one, d.cols[0])).toBe(one);
    runs(added);
    runs(one);
  });
  it('stops at the most columns', () => {
    const all = E.offered(s, 'day', false).reduce((d, c) => E.addCol(s, d, c.id), ready('month-days'));
    expect(all.cols).toHaveLength(MAX_COLS);
    runs(all);
  });
  it('dropping the sort column lets the second sort take its place, and its bar goes', () => {
    let d = ready('month-duty-people');
    d = E.setSort(d, { col: 'pd.duty', dir: 'down' });
    d = E.setThen(d, { col: 'pd.hol', dir: 'up' });
    d = E.setBar(d, 'pd.duty', true);
    const out = E.dropCol(d, 'pd.duty');
    expect(out.sort).toEqual({ col: 'pd.hol', dir: 'up' });
    expect([out.then, out.bars]).toEqual([undefined, undefined]);
    runs(out);
  });
  it('a family goes in and out as one', () => {
    const d = ready('month-days');
    const family = E.offered(s, 'day', false).find((c) => c.family)!.family!.id;
    const in_ = E.addFamily(s, d, family);
    const members = E.offered(s, 'day', false).filter((c) => c.family?.id === family);
    expect(members.every((c) => in_.cols.includes(c.id))).toBe(true);
    expect(E.dropFamily(s, in_, family).cols).toEqual(d.cols);
    runs(in_);
  });
});

describe('the rest', () => {
  it('closing lines, sorting, turning, hidden rows and the day', () => {
    const d = ready('month-days');
    expect(E.setEnds(d, ['total', 'min', 'mean']).ends).toEqual(['mean', 'min']);
    expect(E.setEnds(d, []).ends).toEqual([]);
    expect(E.setSort(d, { col: 'nope', dir: 'up' }).sort).toBeUndefined();
    expect(E.setThen(d, { col: d.cols[0], dir: 'up' }).then).toBeUndefined();
    expect(E.setTurned(d, true).turned).toBe(true);
    expect(E.setTurned(E.setTurned(d, true), false).turned).toBeUndefined();
    expect(E.setDay(d, '2026-12-03').day).toBeUndefined();
    expect(E.setDay(ready('month-duty-people'), '2026-12-03').day).toBe('2026-12-03');
    const hidden = E.hideRow(E.hideRow(d, '2026-12-01'), '2026-12-01');
    expect(hidden.hide).toEqual(['2026-12-01']);
    expect(E.showAll(hidden).hide).toBeUndefined();
    runs(E.setEnds(d, []));
    runs(hidden);
    runs(E.setTurned(d, true));
  });
  it('a view is changed only when the table differs', () => {
    const d = ready('month-days');
    expect(E.sameTable(d, E.setEnds(d, ['max', 'mean']))).toBe(true);
    const added = E.addCol(s, d, 'str.total');
    expect(E.sameTable(d, added)).toBe(false);
    expect(E.sameTable(d, E.dropCol(added, 'str.total'))).toBe(true);
    expect(E.sameTable(d, { ...d, period: { k: 'today' } })).toBe(false);
  });
  it('filters: an unfinished line stays out, a whole one goes in', () => {
    const d = ready('month-duty-people');
    const lines = [
      [{ f: 'pd.duty', op: 'min' as const, v: '' }, BLANK, { f: 'str.away', op: 'yes' as const, v: '' }],
      [{ f: 'f.rank', op: 'is' as const, v: [] as string[] }],
      [{ f: 'pd.duty', op: 'max' as const, v: '1,5' }],
    ];
    const conds = toConds(s, lines);
    expect(conds).toEqual([[{ f: 'str.away', op: 'yes' }], [{ f: 'pd.duty', op: 'max', v: 1.5 }]]);
    const who = E.setWho(d, conds);
    expect(who.who).toEqual(conds);
    expect(runs(who)!.shown).toBeDefined();
    expect(E.setWho(who, []).who).toBeUndefined();
    expect(draftsOf(conds)[1][0]).toEqual({ f: 'pd.duty', op: 'max', v: '1.5' });
  });
  it('every column of the who filter takes each of its operators', () => {
    const d = ready('month-duty-people');
    for (const col of filterCols(s, d, 'who', false)) {
      for (const op of opsFor(col, 'who')) {
        const v = op.id === 'is' || op.id === 'not' ? [''] : col.date ? '2026-12-01' : '1';
        runs(E.setWho(d, toConds(s, [[{ f: col.id, op: op.id, v }]])));
      }
    }
  });
  it('row limits are only for tables of days, groups and offices', () => {
    const d = ready('month-days');
    const lim = E.setRows(d, [[{ f: 'str.present', op: 'min', v: 1 }]]);
    expect(lim.rows).toHaveLength(1);
    runs(lim);
    expect(E.setRows(ready('month-duty-people'), lim.rows!).rows).toBeUndefined();
    for (const col of filterCols(s, d, 'rows', false)) runs(E.setRows(d, [[{ f: col.id, op: 'max', v: 1 }]]));
  });
});

describe('the words and the list', () => {
  it('finds by name, section and meaning without accents, and bolds the letters', () => {
    const cols = E.offered(s, 'day', false);
    expect(findCols(cols, 'ΠΑΡΟΝΤΕΣ').map((c) => c.id)).toContain('str.present');
    expect(findCols(cols, 'zzzz')).toEqual([]);
    expect(matchRange('Παρόντες', 'ρον')).toEqual([2, 5]);
    expect(matchRange('Παρόντες', '')).toBeNull();
    const families = sectionsOf(cols)
      .flatMap((x) => x.items)
      .filter((i) => 'family' in i);
    expect(families.length).toBeGreaterThan(0);
  });
  it('says a condition in words', () => {
    expect(condWords(s, { f: 'pd.duty', op: 'min', v: 3 }, WHEN.today)).toBe(
      colById(s, 'pd.duty')!.name + ': τουλάχιστον 3',
    );
    expect(condWords(s, { f: 'str.away', op: 'no' }, WHEN.today)).toContain(': όχι');
  });
  it('writes the buttons of the bar', () => {
    const d = E.setWho(ready('month-duty-people'), [[{ f: 'str.away', op: 'yes' }]]);
    expect(barWordsOf(s, E.setSort(d, { col: 'pd.duty', dir: 'down' }))).toEqual([
      'Στρατιώτες ανά θάλαμο',
      colById(s, 'pd.duty')!.name + ' ↓',
      '1 όρος',
    ]);
  });
});

describe('the sentences of a changed table', () => {
  it('name the earliest day, also when the rows are not in date order', () => {
    const def = ready('next-14');
    const answer = runs(def)!;
    const say = (rows: typeof answer.rows) =>
      sayOf(def, { ...answer, rows }, colTexts(s)).map((l) => l.map((p) => p.t).join(''));
    expect(say(answer.rows).length).toBeGreaterThan(0);
    expect(say([...answer.rows].reverse())).toEqual(say(answer.rows));
  });
});
