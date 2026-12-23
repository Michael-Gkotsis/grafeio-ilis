// The pure view logic of the page «Αναλύσεις»: period text, ready views, grid, words, Excel sheet, arrows.
import { describe, expect, it } from 'vitest';
import {
  colById,
  readyViews,
  type WhoAnswer,
  runTable,
  whoList,
  type ColDef,
  type TableAnswer,
  type TableDef,
} from '../src/core/tableview';
import { nextStop } from '../src/renderer/pages/tableview/model/focus';
import { countWords, gridOf, rowTitle } from '../src/renderer/pages/tableview/model/grid';
import { periodChips, periodLabel, periodText, readPeriod } from '../src/renderer/pages/tableview/model/period';
import { sheetOf } from '../src/renderer/pages/tableview/model/sheet';
import { askScopeOf, defOf, viewOf, viewShape } from '../src/renderer/pages/tableview/model/views';
import { agesOf, asOfText, meaningOf, whoKinds, whoRowsOf } from '../src/renderer/pages/tableview/model/words';
import { fakeState } from './fixtures';

const TODAY = '2026-12-22';
const WHEN = { today: TODAY, now: 9 * 60 + 41 };
const state = fakeState(20);

function answer(def: TableDef): { a: TableAnswer; cols: ColDef[] } {
  const r = runTable(state, def, WHEN);
  if (!r.ok) throw new Error(r.error);
  return { a: r, cols: def.cols.flatMap((id) => colById(state, id) ?? []) };
}
const view = (id: string) => defOf(viewOf(id, true), undefined);

describe('the period of the route', () => {
  it('every chip survives the route text', () => {
    for (const c of periodChips(TODAY)) expect(readPeriod(periodText(c.spec))).toEqual(c.spec);
  });
  it('this week runs Monday to Sunday; the month before crosses the year', () => {
    expect(periodChips(TODAY)[1].spec).toEqual({ k: 'range', from: '2026-12-21', to: '2026-12-27' });
    expect(periodChips('2027-01-05')[3].spec).toEqual({ k: 'month', ym: '2026-12' });
  });
  it('the words of the button, and junk is nothing', () => {
    expect(periodLabel({ k: 'month' }, TODAY)).toBe('Δεκέμβριος 2026');
    expect(periodLabel({ k: 'ahead', days: 14 }, TODAY)).toBe('Επόμενες 14 μέρες');
    for (const junk of [undefined, '', 'x', 'm2026-13', 'r2026-12-01', 3]) expect(readPeriod(junk)).toBeNull();
  });
});

describe('the ready views', () => {
  it('an unknown id is the first view; «Όλη η Μονάδα» only with offices', () => {
    expect(viewOf('nope', false).id).toBe(readyViews(false)[0].id);
    expect(viewOf('unit-today', false).id).toBe(readyViews(false)[0].id);
    expect(viewOf('unit-today', true).id).toBe('unit-today');
  });
  it('«Όλη η Μονάδα σήμερα» reads the offices below also from the own office; every other view reads its scope', () => {
    expect(askScopeOf(viewOf('unit-today', true), 'own')).toBe('ALL');
    expect(askScopeOf(viewOf('unit-today', true), 'sub:o1')).toBe('sub:o1');
    for (const v of readyViews(true).filter((x) => x.id !== 'unit-today')) expect(askScopeOf(v, 'own')).toBe('own');
  });
  it('the route period wins; a table of days closes with mean and largest', () => {
    expect(defOf(viewOf('month-days', false), 'p3').period).toEqual({ k: 'months3' });
    expect(view('month-days').ends).toEqual(['mean', 'max']);
    expect(view('month-duty-people').ends).toBeUndefined();
    expect(viewShape(view('month-days'), 'month-days')).toBe('Μέρες · 9 στήλες');
    expect(viewShape(view('gaps'), 'gaps')).toBe('Όλο το γραφείο · 5 στήλες');
  });
});

describe('the grid', () => {
  it('a month: weekdays, today, the cut after today, two closing lines', () => {
    const def = view('month-days');
    const { a, cols } = answer(def);
    const g = gridOf(def, a, cols);
    expect(g.rows).toHaveLength(31);
    expect(g.rows.find((r) => r.tag === 'today')?.label).toBe('22/12');
    expect(g.rows.find((r) => r.cut)?.label).toBe('23/12');
    expect(g.ends.map((e) => e.key)).toEqual(['mean', 'max']);
    expect(countWords(def, a)).toBe('31 μέρες');
    expect(rowTitle(g, TODAY)).toBe('Τρί 22/12');
  });
  it('group headings: a number of today is never under a month, and two equal neighbours are one', () => {
    const def: TableDef = {
      v: 1,
      row: { by: 'person' },
      cols: ['pd.away', 'lv.kan', 'pd.leave'],
      period: { k: 'month' },
    };
    const { a, cols } = answer(def);
    expect(gridOf(def, a, cols, TODAY).sections).toEqual([
      { label: 'Άδειες · Δεκέμβριος', span: 1 },
      { label: 'Άδειες · Σήμερα', span: 1 },
      { label: 'Άδειες · Δεκέμβριος', span: 1 },
    ]);
    const two = { ...def, cols: ['pd.away', 'pd.leave', 'lv.kan', 'dt.disch'] };
    const b = answer(two);
    expect(gridOf(two, b.a, b.cols, TODAY).sections.map((x) => x.label)).toEqual([
      'Άδειες · Δεκέμβριος',
      'Άδειες · Σήμερα',
      'Στοιχεία · Σήμερα',
    ]);
  });
  it('who leaves and who will be away stand under «Δύναμη»', () => {
    expect(['look.disch', 'look.away'].map((id) => colById(state, id)?.section)).toEqual(['Δύναμη', 'Δύναμη']);
    expect(colById(state, 'look.out')?.section).toBe('Άδειες');
  });
  it('a column of words is empty in a group line and in «Σύνολο»; a missing number stays «—»', () => {
    const def = view('month-duty-people');
    const { a, cols } = answer(def);
    const g = gridOf(def, a, cols);
    const at = (id: string) => def.cols.indexOf(id);
    const lines = [g.rows.find((r) => r.group), g.ends.find((e) => e.key === 'total')];
    for (const line of lines) {
      expect(line?.cells[at('f.rank')].text).toBe('');
      expect(line?.cells[at('dt.last')].text).toBe('—');
    }
  });
  it('a number is pressable only when it is above zero and the engine has its list', () => {
    for (const v of readyViews(true)) {
      const def = defOf(v, undefined);
      const { a, cols } = answer(def);
      const g = gridOf(def, a, cols);
      const lines = [...g.rows, ...g.ends.filter((e) => e.key === 'total')];
      for (const line of lines)
        line.cells.forEach((c, i) => {
          if (!c.press) return;
          expect(c.value).toBeGreaterThan(0);
          const who = whoList(state, def, line.key, cols[i].id, WHEN);
          expect(who.ok, v.id + ' ' + line.key + ' ' + cols[i].id).toBe(true);
        });
    }
  });
});

describe('the words', () => {
  it('the moment of the answer', () => {
    expect(asOfText(WHEN)).toBe('Στοιχεία ως Τρί 22/12/2026 09:41');
  });
  it('only old or missing offices make a line', () => {
    expect(agesOf([{ id: 'a', name: 'Α', day: TODAY }], TODAY)).toBeNull();
    const ages = agesOf(
      [
        { id: 'a', name: 'Α', day: '2026-12-21' },
        { id: 'b', name: 'Β', day: '2026-12-19' },
        { id: 'c', name: 'Γ', day: null },
      ],
      TODAY,
    );
    expect(ages?.text).toContain('Παλαιότερα: Β');
    expect(ages?.text).toContain('Χωρίς στοιχεία: Γ');
    expect(ages?.tip).toContain('Α');
  });
  it('«Ελεύθεροι» has a worked example that adds up', () => {
    const def = view('month-days');
    const { a } = answer(def);
    const m = meaningOf(colById(state, 'str.free')!, {
      answer: a,
      ids: def.cols,
      byDay: true,
      moment: WHEN,
      hkTime: '08:00',
      report: 'ΗΚΑΙ',
    });
    expect(m.example?.before).toContain('20 − 0 = ');
    expect(m.example?.result).toBe('20');
    expect(m.parts[0].head).toBe('Πώς μετριέται');
  });
  it('chips only for more than one reason, and they cut the rows', () => {
    const who: WhoAnswer = {
      ok: true,
      title: '',
      heads: ['Όνομα', 'Αιτία'],
      rows: [
        { name: 'α', cells: ['Άδεια ως 24/12'] },
        { name: 'β', cells: ['Άδεια ως 30/12'] },
        { name: 'γ', cells: ['ΝΟΣ'] },
      ],
      n: 3,
      note: '',
    };
    expect(whoKinds(who, 'cat.abs')).toEqual([
      { kind: 'Άδεια', n: 2 },
      { kind: 'ΝΟΣ', n: 1 },
    ]);
    expect(whoRowsOf(who, 'ΝΟΣ')).toHaveLength(1);
    expect(whoKinds(who, 'duty.men')).toEqual([]);
    expect(whoKinds({ ...who, rows: who.rows.slice(0, 2) }, 'cat.abs')).toEqual([]);
  });
});

describe('the Excel sheet', () => {
  it('rows, then the other closing lines, the total apart; numbers stay numbers', () => {
    const def = view('month-duty-rooms');
    const { a, cols } = answer(def);
    const g = gridOf(def, a, cols);
    const sheet = sheetOf('Τ', g, false, 'x');
    expect(sheet.heads).toEqual([g.rowHead, ...cols.map((c) => c.name)]);
    expect(sheet.rows).toHaveLength(g.rows.length);
    expect(typeof sheet.rows[0][1]).toBe('number');
    expect(sheet.total).toHaveLength(sheet.heads.length);
  });
  it('a turned table has the columns as lines', () => {
    const def = view('gaps');
    const { a, cols } = answer(def);
    const sheet = sheetOf('Τ', gridOf(def, a, cols), true, 'x');
    expect(sheet.rows.map((r) => r[0])).toEqual(cols.map((c) => c.name));
  });
});

describe('the arrows', () => {
  const stops = [
    { x: 1, y: 0 },
    { x: 2, y: 0 },
    { x: 1, y: 2 },
    { x: 3, y: 2 },
  ];
  it.each([
    ['ArrowRight', { x: 1, y: 0 }, { x: 2, y: 0 }],
    ['ArrowDown', { x: 2, y: 0 }, { x: 1, y: 2 }],
    ['ArrowUp', { x: 3, y: 2 }, { x: 2, y: 0 }],
    ['Home', { x: 3, y: 2 }, { x: 1, y: 2 }],
    ['End', { x: 1, y: 0 }, { x: 2, y: 0 }],
    ['ArrowLeft', { x: 1, y: 0 }, undefined],
    ['a', { x: 1, y: 0 }, undefined],
  ])('%s', (key, from, to) => {
    expect(nextStop(stops, from, key)).toEqual(to);
  });
});
