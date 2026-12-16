// «Αναλύσεις» L25.14a: the table as a matrix. The cell choices are measures of the question (so the engine keeps the totals right),
// the swap, the part period in grey, the colour steps and legend, the caps, and that the totals are the totals of the table.
import { describe, expect, it } from 'vitest';
import { checkQuery, runQuery } from '../src/core/analytics/query';
import type { Query, Table } from '../src/core/analytics/types';
import {
  HEAT_STEPS,
  MAX_COLS,
  MAX_ROWS,
  buildMatrix,
  heatRange,
  heatStep,
} from '../src/renderer/pages/analyses/model/matrix';
import {
  CELL_CHOICES,
  cellChoiceOf,
  cellChoiceOff,
  perPersonBase,
  swapGroups,
  withCellChoice,
} from '../src/renderer/pages/analyses/model/matrixChoice';
import { partOf } from '../src/renderer/pages/analyses/model/matrixPart';
import { MAX_SMALL, smallBars, smallScale } from '../src/renderer/pages/analyses/model/matrixSmall';
import { ALL_ROWS, WHOLE_ROW, cellTitle, whoKeysOf } from '../src/renderer/pages/analyses/model/view';
import { fakeState } from './fixtures';

const RANGE = { from: '2026-10-01', to: '2026-10-15' };
const roomRank: Query = {
  source: 'people',
  range: RANGE,
  by: [{ field: 'room' }, { field: 'rank' }],
  measure: { kind: 'count' },
};
const tableOf = (q: Query): Table => {
  const r = runQuery(fakeState(40), q);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);

describe('the choices of «Στα κελιά»', () => {
  it('each choice is a measure the engine accepts, and the bar reads it back', () => {
    for (const c of CELL_CHOICES) {
      expect(cellChoiceOff(roomRank, c.id)).toBeUndefined();
      const q = withCellChoice(roomRank, c.id);
      expect(checkQuery(q)).toBeNull();
      expect(cellChoiceOf(q)).toBe(c.id);
    }
    expect(withCellChoice(withCellChoice(roomRank, 'pctRow'), 'number').measure).toEqual({ kind: 'count' });
  });
  it('a share and a difference need a group; «ανά άτομο» does not; a mean or distinct has no «ανά άτομο»', () => {
    const none: Query = { ...roomRank, by: undefined };
    expect(cellChoiceOff(none, 'pctRow')).toContain('χώρισμα');
    expect(cellChoiceOff(none, 'diff')).toContain('χώρισμα');
    expect(cellChoiceOff(none, 'perPerson')).toBeUndefined();
    expect(withCellChoice(none, 'pctCol')).toBe(none);
    expect(cellChoiceOff({ ...roomRank, measure: { kind: 'distinct', field: '$who' } }, 'perPerson')).toContain(
      'άτομα',
    );
    const mean: Query = { source: 'duties', range: RANGE, measure: { kind: 'mean', field: 'hours' } };
    expect(cellChoiceOff(mean, 'perPerson')).toContain('πλήθος');
  });
  it('«ανά άτομο» is the formula count ÷ distinct people; the total row is the formula on the totals', () => {
    const q = withCellChoice(roomRank, 'perPerson');
    expect(perPersonBase(q.measure)).toEqual({ kind: 'count' });
    expect(q.measure.kind === 'formula' && q.measure.label).toBe('Πόσοι στρατιώτες ανά άτομο');
    const t = tableOf(q);
    // one soldier = one row of `people` and one person: each cell is 1 or empty, the total is count ÷ people of the whole
    expect(t.total).toBeCloseTo(1);
    expect(t.cells.flat().every((v) => v === 0 || Math.abs(v - 1) < 1e-9)).toBe(true);
    // back to «Αριθμός» from the formula
    expect(withCellChoice(q, 'number').measure).toEqual({ kind: 'count' });
  });
  it('an own formula that is not «ανά άτομο» cannot be changed here', () => {
    const own: Query = {
      ...roomRank,
      measure: { kind: 'formula', expr: { t: 'num', v: 1 } },
    };
    expect(cellChoiceOf(own)).toBeNull();
    expect(cellChoiceOff(own, 'number')).toContain('υπολογισμός');
    expect(withCellChoice(own, 'pctRow')).toBe(own);
  });
  it('swap exchanges the two groups and leaves one group alone', () => {
    expect(swapGroups(roomRank).by).toEqual([{ field: 'rank' }, { field: 'room' }]);
    const one = { ...roomRank, by: [{ field: 'room' }] };
    expect(swapGroups(one)).toBe(one);
    const t = tableOf(swapGroups(roomRank));
    expect(t.total).toBe(tableOf(roomRank).total);
  });
});

describe('the part period', () => {
  const duties = (by: Query['by'], from = '2026-09-10', to = '2026-12-15'): Query => ({
    source: 'duties',
    range: { from, to },
    by,
    measure: { kind: 'count' },
  });
  it('the first and the last month of a range are partial; a whole month and a non-date group are not', () => {
    const q = duties([{ field: 'room' }, { field: 'day', by: 'month' }]);
    expect(partOf(q, 1, '2026-09')).toBe('μέρος του μήνα (10/09–30/09)');
    expect(partOf(q, 1, '2026-10')).toBeNull();
    expect(partOf(q, 1, '2026-12')).toBe('μέρος του μήνα (01/12–15/12)');
    expect(partOf(q, 0, '2026-12')).toBeNull(); // the rows are not a date
    expect(partOf(q, 1, '')).toBeNull();
  });
  it('a week that starts before the range says so', () => {
    const q = duties([{ field: 'day', by: 'week' }], '2026-10-14', '2026-10-25');
    expect(partOf(q, 0, '2026-10-12')).toBe('μέρος της εβδομάδας (14/10–18/10)');
    expect(partOf(q, 0, '2026-10-19')).toBeNull();
  });
  it('a part column is grey and outside the colour range', () => {
    const q = duties([{ field: 'room' }, { field: 'day', by: 'month' }]);
    const t: Table = {
      rows: [{ key: '1', label: 'Θ1' }],
      cols: [
        { key: '2026-09', label: 'Σεπ' },
        { key: '2026-10', label: 'Οκτ' },
        { key: '2026-11', label: 'Νοε' },
        { key: '2026-12', label: 'Δεκ' },
      ],
      cells: [[1000, 10, 20, 0]],
      ids: [[[], [], [], []]],
      who: [[[], [], [], []]],
      rowTotals: [1030],
      colTotals: [1000, 10, 20, 0],
      total: 1030,
      missing: [],
    };
    const m = buildMatrix(q, t, true);
    expect(m.body[0].map((c) => c.part)).toEqual([true, false, false, true]);
    expect(m.legend).toMatchObject({ lo: 10, hi: 20, text: 'χρώμα: από 10 ως 20' });
    expect(m.body[0].map((c) => c.heat)).toEqual([null, 1, 5, null]);
    expect(m.notes.join(' ')).toContain('Δεκ: μέρος του μήνα (01/12–15/12)');
  });
});

describe('the colour', () => {
  it('five steps over the range; one value or no cells = no colour', () => {
    expect(heatStep(0, 0, 10)).toBe(1);
    expect(heatStep(10, 0, 10)).toBe(HEAT_STEPS);
    expect(heatStep(5, 0, 10)).toBe(3);
    expect(heatStep(3, 3, 3)).toBeNull();
    expect(heatRange([])).toBeNull();
    expect(heatRange([4, 9, 2])).toEqual({ lo: 2, hi: 9 });
  });
  it('the colour can be off, and a difference from the mean has none', () => {
    const t = tableOf(roomRank);
    expect(buildMatrix(roomRank, t, false).legend).toBeNull();
    const dq = withCellChoice(roomRank, 'diff');
    const m = buildMatrix(dq, tableOf(dq), true);
    expect(m.body.flat().every((c) => c.heat === null)).toBe(true);
    expect(m.legend).toBeNull();
  });
  it('the numbers say their unit: % for a share, a sign for a difference', () => {
    const pq = withCellChoice(roomRank, 'pctRow');
    expect(buildMatrix(pq, tableOf(pq), false).total?.text).toMatch(/%$/);
    const dq = withCellChoice(roomRank, 'diff');
    const texts = buildMatrix(dq, tableOf(dq), false)
      .body.flat()
      .map((c) => c.text);
    expect(texts.some((x) => x.startsWith('+') || x.startsWith('−'))).toBe(true);
  });
});

describe('the totals are the totals of the table', () => {
  it('rows, columns and the grand total are the numbers of the table, and press cells reach all the people', () => {
    const t = tableOf(roomRank);
    expect(t.cols.length).toBeGreaterThan(1);
    const m = buildMatrix(roomRank, t, true);
    const text = (v: number): string => buildMatrix(roomRank, { ...t, total: v }, true).total?.text ?? '';
    expect(m.total?.text).toBe(text(t.total));
    expect(sum(t.rowTotals)).toBe(t.total);
    expect(m.rowSums?.map((c) => c.at)).toEqual(t.rows.map((_, i) => ({ i, j: WHOLE_ROW })));
    expect(m.colSums?.map((c) => c.at)).toEqual(t.cols.map((_, j) => ({ i: ALL_ROWS, j })));
    expect(m.total?.at).toEqual({ i: ALL_ROWS, j: WHOLE_ROW });
    // the grand total's people are every person of the table, each once
    const everyone = new Set(t.who.flat(2));
    expect(new Set(whoKeysOf(t, { i: ALL_ROWS, j: WHOLE_ROW }))).toEqual(everyone);
    expect(whoKeysOf(t, { i: ALL_ROWS, j: 0 })).toEqual([...new Set(t.who.flatMap((r) => r[0] ?? []))]);
    expect(cellTitle(roomRank, t, { i: ALL_ROWS, j: WHOLE_ROW })).toBe('Σύνολο');
    expect(cellTitle(roomRank, t, { i: ALL_ROWS, j: 0 })).toContain('Σύνολο · ');
  });
  it('one group: a column «Τιμή» and a «Σύνολο» row; no group: one row and no total row', () => {
    const one: Query = { ...roomRank, by: [{ field: 'room' }] };
    const t = tableOf(one);
    const m = buildMatrix(one, t, false);
    expect(m.cols.map((c) => c.label)).toEqual(['Τιμή']);
    expect(m.rowSums).toBeNull();
    expect(m.colSums?.[0].at).toEqual({ i: ALL_ROWS, j: 0 });
    expect(m.colSums?.[0].text).toBe(m.body.length ? String(t.colTotals[0]) : '');
    const zero = tableOf({ ...roomRank, by: undefined });
    expect(buildMatrix({ ...roomRank, by: undefined }, zero, false).colSums).toBeNull();
  });
  it('a «—» cell comes from the formula (÷ 0)', () => {
    const q = withCellChoice(
      { ...roomRank, source: 'hkai', by: [{ field: 'day', by: 'month' }] } as Query,
      'perPerson',
    );
    const t = tableOf(q);
    const m = buildMatrix(q, t, false);
    // the ΗΚΑΙ rows have no people: the only cell is a division by 0
    expect(m.body[0][0]).toMatchObject({ text: '—', none: true, heat: null });
  });
});

describe('big tables', () => {
  it('draw at most MAX_COLS columns and MAX_ROWS rows and say so, the totals still count all', () => {
    const n = MAX_ROWS + 5;
    const w = MAX_COLS + 3;
    const t: Table = {
      rows: Array.from({ length: n }, (_, i) => ({ key: 'r' + i, label: 'Γ' + i })),
      cols: Array.from({ length: w }, (_, j) => ({ key: 'c' + j, label: 'Σ' + j })),
      cells: Array.from({ length: n }, () => Array.from({ length: w }, () => 1)),
      ids: [],
      who: [],
      rowTotals: Array.from({ length: n }, () => w),
      colTotals: Array.from({ length: w }, () => n),
      total: n * w,
      missing: [],
    };
    const m = buildMatrix({ ...roomRank, by: [{ field: 'room' }, { field: 'rank' }] }, t, true);
    expect(m.rows).toHaveLength(MAX_ROWS);
    expect(m.cols).toHaveLength(MAX_COLS);
    expect(m.notes[0]).toContain(`τις πρώτες ${MAX_COLS} στήλες από ${w}`);
    expect(m.notes[0]).toContain(`τις πρώτες ${MAX_ROWS} γραμμές από ${n}`);
    expect(m.total?.text).toBe('8.815');
    expect(m.total?.at).toEqual({ i: ALL_ROWS, j: WHOLE_ROW });
  });
});

describe('the small charts', () => {
  it('one scale for all cards, from 0; the bars of a card sit on the same baseline', () => {
    const t = tableOf(roomRank);
    const { lo, hi } = smallScale(t, t.rows.length, t.cols.length);
    expect(lo).toBe(0);
    expect(hi).toBe(Math.max(...t.cells.flat()));
    const a = smallBars(t.cells[0], lo, hi);
    const b = smallBars(t.cells[1], lo, hi);
    expect(a.zero).toBe(b.zero);
    expect(a.bars).toHaveLength(t.cols.length);
    expect(Math.max(...a.bars.map((x) => x.h))).toBeLessThanOrEqual(90);
    expect(MAX_SMALL).toBeGreaterThan(8);
  });
});
