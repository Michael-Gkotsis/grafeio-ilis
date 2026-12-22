// «Αναλύσεις», own columns: the formulas, the closing lines, sorting, the reader, saved views and «Όλη η Μονάδα».
import { beforeAll, describe, expect, it } from 'vitest';
import {
  MAX_DEPTH,
  checkedPlan,
  colTexts,
  fmtCell,
  formulaWords,
  mergeAnswers,
  officeDef,
  ownError,
  ownPlan,
  ownText,
  readDef,
  runTable,
  termCols,
  whoList,
  workWords,
  type OwnCol,
  type RowSpec,
  type TableAnswer,
  type TableDef,
  type Term,
} from '../src/core/tableview';
import { goneViewCols, readViews, viewColIds, viewDef } from '../src/core/tableview/savedView';
import type { AppState } from '../src/shared/domain';
import { TODAY, WHEN, world } from './support/tableview-world';

let s: AppState;
beforeAll(() => {
  s = world();
});

const c = (id: string): Term => ({ t: 'col', id });
const n = (v: number): Term => ({ t: 'num', v });
const op = (o: 'plus' | 'minus' | 'times' | 'div', a: Term, b: Term): Term => ({ t: 'op', op: o, a, b });
const own = (f: Term, x: Partial<OwnCol> = {}): OwnCol => ({
  id: 'own:aaaaaa',
  name: 'Δική',
  kind: 'free',
  f,
  show: 'num',
  dec: 1,
  end: 'same',
  ...x,
});
const id = 'own:aaaaaa';

const answer = (def: TableDef, state = s): TableAnswer => {
  const r = runTable(state, def, WHEN);
  if (!r.ok) throw new Error(r.error);
  return r;
};

/** A made answer of the base table, so the numbers are chosen by hand. */
function finish(
  def: TableDef,
  rows: (number | null)[][],
  ends: TableAnswer['ends'] = [],
  x: Partial<TableAnswer> = {},
) {
  const plan = ownPlan(def);
  const r = plan.finish({
    ok: true,
    from: '2026-12-01',
    to: '2026-12-31',
    ref: TODAY,
    rows: rows.map((cells, i) => ({ key: 'r' + i, label: 'r' + i, kind: 'row', cells })),
    ends,
    ages: [],
    ...x,
  });
  if (!r.ok) throw new Error(r.error);
  return r;
}
/** A table of groups with the columns `a` and `b` and the own column. */
const ab = (f: Term, x: Partial<OwnCol> = {}, extra: Partial<TableDef> = {}): TableDef => ({
  v: 1,
  row: { by: 'group', key: 'room' },
  cols: ['a', 'b', id],
  period: { k: 'month' },
  own: [own(f, x)],
  ...extra,
});
const column = (r: TableAnswer, at = 2) => r.rows.map((x) => x.cells[at]);
const data = [
  [1, 2],
  [3, 0],
  [null, 4],
  [6, 3],
];
const total = [{ key: 'total' as const, label: 'Σύνολο', cells: [10, 9] }];

describe('the arithmetic', () => {
  it('sums, divides, and gives no value for a missing number or ÷ 0', () => {
    expect(column(finish(ab(op('plus', c('a'), c('b'))), data))).toEqual([3, 3, null, 9]);
    expect(column(finish(ab(op('div', c('a'), c('b'))), data))).toEqual([0.5, null, null, 2]);
    expect(column(finish(ab(op('minus', c('a'), n(1))), data))).toEqual([0, 2, null, 5]);
  });
  it('the mean skips missing numbers; all missing = no value', () => {
    const f: Term = { t: 'mean', l: [c('a'), c('b')] };
    expect(column(finish(ab(f), [...data, [null, null]]))).toEqual([1.5, 1.5, 4, 4.5, null]);
  });
  it('«Αν» with a missing side gives no value', () => {
    const f: Term = { t: 'if', op: 'ge', a: c('a'), b: n(3), yes: n(1), no: c('b') };
    expect(column(finish(ab(f), data))).toEqual([2, 1, null, 1]);
  });
  it('a percentage is multiplied by 100 and written with «%»', () => {
    const r = finish(ab(op('div', c('a'), c('b')), { show: 'pct' }), data);
    expect(column(r)).toEqual([50, null, null, 200]);
    expect(fmtCell(25, 1, false, true)).toBe('25,0%');
    expect(fmtCell(0.333, 2)).toBe('0,33');
  });
});

describe('the special parts', () => {
  it('«% του συνόλου» divides by the total line, or the sum of the rows when there is none', () => {
    const f: Term = { t: 'share', of: c('a') };
    expect(column(finish(ab(f), data, total))).toEqual([0.1, 0.3, null, 0.6]);
    expect(column(finish(ab(f), data))).toEqual([0.1, 0.3, null, 0.6]);
    const noValue = [{ key: 'total' as const, label: 'Σύνολο', cells: [null, 9] }];
    expect(column(finish(ab(f), data, noValue))).toEqual([0.1, 0.3, null, 0.6]);
  });
  it('the mean of all rows, the running sum and the place in the order', () => {
    expect(column(finish(ab({ t: 'avgAll', of: c('b') }), data))).toEqual([2.25, 2.25, 2.25, 2.25]);
    expect(column(finish(ab({ t: 'run', of: c('a') }), data))).toEqual([1, 4, null, 10]);
    expect(column(finish(ab({ t: 'rank', of: c('b'), dir: 'down' }), data))).toEqual([3, 4, 1, 2]);
    expect(
      column(
        finish(ab({ t: 'rank', of: c('a'), dir: 'up' }), [
          [5, 0],
          [2, 0],
          [5, 0],
          [null, 0],
        ]),
      ),
    ).toEqual([2, 1, 2, null]);
  });
  it('the running sum follows the order shown, and a column with it cannot be sorted', () => {
    const def = ab({ t: 'run', of: c('a') }, {}, { sort: { col: 'b', dir: 'down' } });
    // the base table sorts by a normal column; here the rows come already sorted
    expect(
      column(
        finish(def, [
          [6, 3],
          [1, 2],
        ]),
      ),
    ).toEqual([6, 7]);
    const read = readDef({ ...ab({ t: 'run', of: c('a') }), sort: { col: id, dir: 'up' } });
    expect(read.ok && read.def.sort).toBeUndefined();
  });
  it('group lines get the formula on their own numbers, and no running sum or place', () => {
    const def: TableDef = {
      v: 1,
      row: { by: 'person', under: 'room' },
      cols: ['a', 'b', id, 'own:bbbbbb'],
      period: { k: 'month' },
      own: [own({ t: 'share', of: c('a') }), own({ t: 'rank', of: c('a'), dir: 'down' }, { id: 'own:bbbbbb' })],
    };
    const plan = ownPlan(def);
    const r = plan.finish({
      ok: true,
      from: TODAY,
      to: TODAY,
      ref: TODAY,
      rows: [
        { key: 'g:1', label: 'Θ1', kind: 'group', cells: [4, 0] },
        { key: 'p1', label: '1', kind: 'row', cells: [3, 0] },
        { key: 'p2', label: '2', kind: 'row', cells: [1, 0] },
      ],
      ends: [{ key: 'total', label: 'Σύνολο', cells: [8, 0] }],
      ages: [],
    });
    if (!r.ok) throw new Error(r.error);
    expect(r.rows.map((x) => x.cells.slice(2))).toEqual([
      [0.5, null],
      [0.375, 1],
      [0.125, 2],
    ]);
    expect(r.ends[0].cells.slice(2)).toEqual([1, null]);
  });
});

describe('closing lines and sorting', () => {
  const rows = [
    [1, 2],
    [3, 6],
  ];
  const ends: TableAnswer['ends'] = [
    { key: 'total', label: 'Σύνολο', cells: [4, 8] },
    { key: 'mean', label: 'Μέσος όρος', cells: [2, 4] },
    { key: 'max', label: 'Μεγαλύτερο', cells: [3, 6] },
  ];
  const f = op('div', c('a'), c('b'));
  it('«Σύνολο»: the formula on the totals, the sum of the rows, or nothing; mean, max as every column', () => {
    const lines = (x: Partial<OwnCol>) => finish(ab(f, x, { ends: ['total', 'mean', 'max'] }), rows, ends).ends;
    expect(lines({}).map((e) => e.cells[2])).toEqual([0.5, 0.5, 0.5]);
    expect(lines({ end: 'sum' })[0].cells[2]).toBe(1);
    expect(lines({ end: 'none' })[0].cells[2]).toBeNull();
  });
  it('a mean of a column with 2 decimals keeps 2', () => {
    const def = ab(c('a'), { dec: 2 }, { ends: ['mean'] });
    const r = finish(
      def,
      [
        [1, 0],
        [1, 0],
        [2, 0],
      ],
      [{ key: 'mean', label: 'Μ', cells: [1.3, 0] }],
    );
    expect(r.ends[0].cells[2]).toBe(1.33);
  });
  it('sorts by the own column, then by another, inside each group; no value last, ties keep order', () => {
    // biome-ignore lint/suspicious/noThenProperty: `then` is the second sort column of a `TableDef`
    const def = ab(c('a'), {}, { sort: { col: id, dir: 'down' }, then: { col: 'b', dir: 'up' } });
    expect(ownPlan(def).base.sort).toBeUndefined();
    const r = finish(def, [
      [1, 9],
      [null, 0],
      [3, 2],
      [3, 1],
      [1, 9],
    ]);
    expect(r.rows.map((x) => x.key)).toEqual(['r3', 'r2', 'r0', 'r4', 'r1']);
  });
  it('days with later days: the closing lines and «Μέσος όρος όλων» fold the days up to today', () => {
    const def: TableDef = {
      v: 1,
      row: { by: 'day' },
      cols: [id],
      period: { k: 'month' },
      own: [own({ t: 'avgAll', of: c('str.present') }), own(c('str.present'), { id: 'own:bbbbbb' })],
    };
    const r = answer(def);
    const present = answer({ ...def, cols: ['str.present'], own: undefined });
    const upTo = present.rows.filter((x) => !x.future).map((x) => x.cells[0] as number);
    expect(upTo.length).toBeLessThan(present.rows.length);
    expect(r.rows[0].cells[0]).toBeCloseTo(upTo.reduce((a, b) => a + b) / upTo.length, 8);
    expect(r.endDays).toBe(upTo.length);
    expect(r.ends.map((e) => e.key)).toEqual(['mean', 'max', 'min']);
  });
});

describe('on the engine', () => {
  const month = { k: 'month' } as const;
  it('person rows: asked columns leave no trace; the total is from the totals', () => {
    const def: TableDef = {
      v: 1,
      row: { by: 'person' },
      cols: ['pd.duty', id],
      period: month,
      own: [own({ t: 'share', of: c('pd.duty') }, { show: 'pct' })],
    };
    const r = answer(def);
    const plain = answer({ ...def, cols: ['pd.duty'], own: undefined });
    expect(r.rows.length).toBe(plain.rows.length);
    expect(r.rows.map((x) => x.cells[0])).toEqual(plain.rows.map((x) => x.cells[0]));
    const all = plain.ends[0].cells[0] as number;
    expect(r.rows[0].cells[1]).toBeCloseTo(((r.rows[0].cells[0] as number) / all) * 100, 8);
    expect(r.ends[0].cells).toEqual([all, 100]);
    expect(r.mean).toBe(plain.mean);
  });
  it('a column asked only for the formula leaves no mean, ratio or total line behind', () => {
    const def: TableDef = {
      v: 1,
      row: { by: 'group', key: 'room' },
      cols: [id],
      period: month,
      ends: [],
      own: [own({ t: 'share', of: c('pd.duty') })],
    };
    const r = answer(def);
    expect(r.ends).toEqual([]);
    expect([r.mean, r.ratios, r.rows[0].cells.length]).toEqual([undefined, undefined, 1]);
  });
  it('a definition with no shown own column gives the same answer', () => {
    const def: TableDef = { v: 1, row: { by: 'person', under: 'room' }, cols: ['pd.duty'], period: month };
    expect(answer({ ...def, own: [own(c('pd.duty'))] })).toEqual(answer(def));
    expect(ownPlan(def).base).toBe(def);
  });
  it('the list of an own number is refused; the list of another number still works', () => {
    const def: TableDef = {
      v: 1,
      row: { by: 'office' },
      cols: ['str.total', id],
      period: { k: 'today' },
      own: [own(c('str.total'))],
    };
    expect(whoList(s, def, 'office', id, WHEN)).toEqual({
      ok: false,
      error: 'Αυτός ο αριθμός δεν έχει λίστα ανθρώπων',
    });
    const who = whoList(s, def, 'office', 'str.total', WHEN);
    expect(who.ok && who.n).toBeGreaterThan(0);
  });
  it('`uncut` names an own column of an uncut number', () => {
    const def: TableDef = {
      v: 1,
      row: { by: 'day' },
      cols: [id],
      period: month,
      who: [[{ f: 'str.present', op: 'yes' }]],
      own: [own(c('hk.total'))],
    };
    expect(answer(def).uncut).toEqual([id]);
  });
  it('refuses a column that is gone, not a number, of other rows, or of one office in «Όλη η Μονάδα»', () => {
    const texts = colTexts(s);
    expect(ownError(own(c('nope')), texts, { by: 'person' })).toContain('δεν υπάρχει πια');
    expect(ownError(own(c('str.total')), texts, { by: 'person' })).toContain('δεν μπαίνει σε αυτές τις γραμμές');
    expect(ownError(own(c('pd.duty')), texts, { by: 'person' })).toBeNull();
    const local = texts.find((t) => t.local && (t.val === 'num' || t.val === 'set') && !t.date)!;
    expect(
      ownError(
        own(c(local.id)),
        texts,
        local.rows[0] === 'group' ? { by: 'group', key: 'room' } : ({ by: local.rows[0] } as RowSpec),
        true,
      ),
    ).toContain('μόνο σε ένα γραφείο');
    const r = runTable(s, { v: 1, row: { by: 'day' }, cols: [id], period: month, own: [own(c('nope'))] }, WHEN);
    expect(r).toEqual({ ok: false, error: 'Η στήλη «Δική» δεν βγαίνει: μια στήλη που χρειάζεται δεν υπάρχει πια' });
    for (const t of termCols(texts, { by: 'person' })) expect(t.date).toBeUndefined();
  });
  it('every column offered as a term gives only numbers or nothing', () => {
    for (const row of ['person', 'group'] as const) {
      const spec: RowSpec = row === 'person' ? { by: 'person' } : { by: 'group', key: 'room' };
      const cols = termCols(colTexts(s), spec).map((t) => t.id);
      const def: TableDef = {
        v: 1,
        row: spec,
        cols,
        period: month,
      };
      for (const r of answer(def).rows) for (const v of r.cells) expect(v === null || typeof v === 'number').toBe(true);
    }
  });
});

describe('«Όλη η Μονάδα»', () => {
  it('the total percentage comes from the totals, never the mean of the offices', () => {
    const def: TableDef = {
      v: 1,
      row: { by: 'office' },
      cols: [id],
      period: { k: 'today' },
      own: [own(op('div', c('str.present'), c('str.total')), { show: 'pct' })],
    };
    const plan = checkedPlan(def, () => colTexts(s), true);
    if (!plan.ok) throw new Error(plan.error);
    const offices = [s, world(20)];
    const parts = offices.map((st, i) => ({
      id: 'o' + i,
      name: 'o' + i,
      day: TODAY,
      answer: answer(officeDef(plan.base, 'o' + i), st),
    }));
    const r = plan.finish(mergeAnswers(plan.base, colTexts(s), parts, { from: TODAY, to: TODAY, ref: TODAY }));
    if (!r.ok) throw new Error(r.error);
    const sum = (k: number) => parts.reduce((t, p) => t + (p.answer.ends[0].cells[k] as number), 0);
    const [present, all] = [plan.base.cols.indexOf('str.present'), plan.base.cols.indexOf('str.total')];
    expect(r.ends[0].cells[0]).toBeCloseTo((sum(present) / sum(all)) * 100, 8);
    const each = r.rows.map((x) => x.cells[0] as number);
    expect(r.ends[0].cells[0]).not.toBeCloseTo((each[0] + each[1]) / 2, 8);
  });
});

describe('the reader', () => {
  const base = { v: 1, row: { by: 'person' }, cols: [id], period: { k: 'month' } };
  const read = (f: unknown, x: object = {}, top: object = {}) =>
    readDef({ ...base, ...top, own: [{ ...own(n(1)), f, ...x }] });
  const error = (r: ReturnType<typeof readDef>) => (r.ok ? '' : r.error);
  const share: Term = { t: 'share', of: c('a') };
  it('keeps a good column and refuses what it does not know', () => {
    const good = read(op('plus', c('a'), n(2)));
    expect(good.ok && good.def.own![0].f).toEqual(op('plus', c('a'), n(2)));
    const unknown = 'νεότερη έκδοση';
    expect(error(read({ t: 'median', l: [] }))).toContain(unknown);
    expect(error(read({ t: 'op', op: 'mod', a: n(1), b: n(1) }))).toContain(unknown);
    expect(error(read({ t: 'run', of: n(1), reset: true }))).toContain(unknown);
    expect(error(read(n(1), { show: 'money' }))).toContain(unknown);
    expect(error(read(n(1), { scale: 3 }))).toContain(unknown);
    expect(error(read({ t: 'constructor' }))).toContain(unknown);
  });
  it('refuses nesting, own in own, filters on own columns and the limits', () => {
    expect(error(read({ t: 'run', of: share }))).toContain('το ένα μέσα στο άλλο');
    expect(error(read({ t: 'avgAll', of: { t: 'if', op: 'eq', a: share, b: n(1), yes: n(1), no: n(1) } }))).toContain(
      'το ένα μέσα στο άλλο',
    );
    expect(error(read(c('own:bbbbbb')))).toContain('άλλη δική σου στήλη');
    expect(error(read(n(2e9)))).toContain('πάρα πολύ μεγάλος');
    let deep: Term = n(1);
    for (let i = 0; i < MAX_DEPTH; i++) deep = op('plus', deep, n(1));
    expect(error(read(deep))).toContain('πολύ μεγάλος');
    expect(error(read({ t: 'mean', l: [n(1)] }))).toContain('νεότερη');
    expect(error(read(n(1), { name: ' ' }))).toContain('όνομα');
    expect(error(read(n(1), { say: 'α'.repeat(201) }))).toContain('200');
    expect(error(read(n(1), {}, { who: [[{ f: id, op: 'min', v: 1 }]] }))).toBe(
      'Μια δική σου στήλη δεν μπαίνει σε φίλτρο',
    );
    expect(error(readDef({ ...base, own: [own(n(1)), own(n(1))] }))).toContain('δεν διαβάζονται');
    const many = Array.from({ length: 13 }, (_, i) => own(n(1), { id: 'own:aaaaaa' + i }));
    expect(error(readDef({ ...base, own: many }))).toContain('πάνω από 12');
    expect(error(readDef({ ...base, own: 'x' }))).toContain('δεν διαβάζονται');
  });
  it('a saved view keeps the column, names the columns of its formula and knows when one is gone', () => {
    const def: TableDef = {
      v: 1,
      row: { by: 'person' },
      cols: ['pd.duty', id],
      period: { k: 'month' },
      own: [own(op('plus', c('pd.duty'), c('gone.col')))],
    };
    const view = readViews(JSON.parse('[' + JSON.stringify({ id: 'v1', name: 'Α', def, at: '' }) + ']'))[0];
    expect(viewDef(view)).toEqual(def);
    expect(viewColIds(def)).toEqual(['pd.duty', 'gone.col']);
    expect(goneViewCols(def, (x) => x === 'pd.duty')).toEqual([id]);
    expect(goneViewCols(def, () => true)).toEqual([]);
  });
});

describe('words', () => {
  const texts = [
    { id: 'a', name: 'ΣΚ και αργίες', dec: 0 },
    { id: 'b', name: 'Καθημερινές', dec: 0 },
    { id: 'd', name: 'Μέρες που μπορούσε', dec: 0 },
  ] as never;
  const f = op('times', op('div', op('plus', op('times', c('a'), n(2)), c('b')), c('d')), n(30));
  it('brackets only where needed', () => {
    expect(formulaWords(f, texts)).toBe('(ΣΚ και αργίες × 2 + Καθημερινές) ÷ Μέρες που μπορούσε × 30');
    expect(formulaWords(op('minus', c('a'), op('minus', c('b'), c('d'))), texts)).toBe(
      'ΣΚ και αργίες − (Καθημερινές − Μέρες που μπορούσε)',
    );
    expect(formulaWords(op('plus', c('a'), op('plus', c('b'), c('d'))), texts)).not.toContain('(');
    expect(formulaWords(op('times', { t: 'share', of: c('a') }, n(-2)), texts)).toBe(
      '(% του συνόλου: ΣΚ και αργίες) × (−2)',
    );
    expect(formulaWords({ t: 'if', op: 'ge', a: c('a'), b: n(1), yes: n(1), no: n(0) }, texts)).toBe(
      'Αν ΣΚ και αργίες τουλάχιστον 1 τότε 1 αλλιώς 0',
    );
    expect(formulaWords({ t: 'rank', of: c('a'), dir: 'up' }, texts)).toContain('από το μικρότερο');
  });
  it('the numbers of a row in place of the names', () => {
    expect(workWords(f, texts, { a: 1, b: 3, d: 22 })).toBe('(1 × 2 + 3) ÷ 22 × 30');
    expect(workWords(f, texts, { a: 1, b: null, d: 22 })).toBe('(1 × 2 + —) ÷ 22 × 30');
  });
  it('what the column says about itself', () => {
    const all = colTexts(s);
    const t = ownText(own(op('div', c('pd.duty'), c('str.total')), { show: 'pct', say: 'Η πρόταση' }), all);
    expect([t.section, t.means, t.pct, t.total, t.rows]).toEqual([
      'Δικές μου στήλες',
      'Η πρόταση',
      true,
      'none',
      ['group', 'office'],
    ]);
    expect(t.how).toContain('÷');
    expect('opens' in t).toBe(false);
  });
});

describe('speed', () => {
  it('3000 rows × 12 own columns', () => {
    const ids = Array.from({ length: 12 }, (_, i) => 'own:aaaaaa' + i);
    const forms: Term[] = [
      op('div', c('a'), c('b')),
      { t: 'share', of: c('a') },
      { t: 'avgAll', of: c('b') },
      { t: 'run', of: c('a') },
      { t: 'rank', of: c('a'), dir: 'down' },
      { t: 'if', op: 'ge', a: c('a'), b: n(3), yes: c('a'), no: c('b') },
    ];
    const def: TableDef = {
      v: 1,
      row: { by: 'person' },
      cols: ['a', 'b', ...ids],
      period: { k: 'month' },
      sort: { col: ids[0], dir: 'down' },
      own: ids.map((x, i) => own(forms[i % forms.length], { id: x })),
    };
    const rows = Array.from({ length: 3000 }, (_, i) => [i % 17, (i % 5) + 1]);
    const at = performance.now();
    const r = finish(def, rows, [{ key: 'total', label: 'Σύνολο', cells: [24000, 9000] }]);
    const ms = performance.now() - at;
    console.log('finish 3000 × 12: ' + ms.toFixed(1) + ' ms');
    expect(r.rows.length).toBe(3000);
  });
});
