// L25.7: the own measures («Δικό μου μέγεθος»): a formula of two base measures, each with its own filters.
//
// Purpose: the four operations with exact numbers; a total is the formula of the totals; a division by 0 is 0; the
//   Greek refusals; `checkQuery`; the stored shape (`readSaved`); the metrics of a day source are built only for the
//   asked parts (and the cache key knows them); «Όλη η Μονάδα» (`runQueryEach`); the words (`formulaText`).
// Does NOT: the screen (analyses-formula.test.ts), the random loop (analytics-property.test.ts) or the time
//   (analytics-formula-perf.test.ts).
import { beforeAll, describe, expect, it } from 'vitest';
import { LABEL_MAX, MAX_PART_FILTERS } from '../src/core/analytics/formula';
import { formulaText, partText } from '../src/core/analytics/formulaText';
import { checkQuery, runQuery } from '../src/core/analytics/query';
import { runQueryEach, type EachPart } from '../src/core/analytics/queryEach';
import { readSaved } from '../src/core/analytics/saved';
import { SOURCES } from '../src/core/analytics/sources';
import { makeCtx } from '../src/core/analytics/srcCommon';
import type { FormulaMeasure, FormulaOp, Query, Table } from '../src/core/analytics/types';
import { emptyState, type AppState } from '../src/core/model/state';
import type { Person } from '../src/core/model/person';
import { rowsKey } from '../src/main/shared/db/analysisAll';
import { benchState } from '../bench/state';

const R = { from: '2026-12-01', to: '2026-12-03' };
const person = (id: number, room: number, si: string): Person => ({
  id,
  rank: 'ΣΤΡ',
  spec: '',
  last: 'ΕΠΩΝΥΜΟ' + id,
  first: 'ΟΝΟΜΑ',
  father: 'ΠΑΤΕΡΑΣ',
  asm: '10000' + id,
  phone: '',
  room,
  si,
  post: null,
  role: null,
  essos: '2026 Γ΄',
  attached: false,
  active: true,
  notes: '',
});
/** 5 soldiers: room 1 has Ι1, Ι1, Ι3; room 2 has Ι1, Ι4. */
function small(): AppState {
  const s = emptyState();
  s.people = [
    person(1, 1, 'Ι1'),
    person(2, 1, 'Ι1'),
    person(3, 1, 'Ι3 ΧΩΡΙΣ ΟΠΛΟ'),
    person(4, 2, 'Ι1'),
    person(5, 2, 'Ι4'),
  ];
  return s;
}
const isI1 = [{ op: 'is' as const, field: 'si', value: 'Ι1' }];
const make = (op: FormulaOp, extra: Partial<FormulaMeasure> = {}): FormulaMeasure => ({
  kind: 'formula',
  a: { m: { kind: 'count' }, only: isI1 },
  op,
  b: { m: { kind: 'count' } },
  ...extra,
});
const ask = (measure: Query['measure'], o: Partial<Query> = {}): Query => ({
  source: 'people',
  range: R,
  by: [{ field: 'room' }],
  measure,
  ...o,
});
const table = (r: ReturnType<typeof runQuery>): Table => {
  if (!r.ok) throw new Error(r.error);
  return r;
};
const err = (q: Query, s = small()): string => {
  const r = runQuery(s, q);
  expect(r.ok).toBe(false);
  return r.ok ? '' : r.error;
};

describe('the four operations', () => {
  it.each([
    ['pct', [66.7, 50], 60],
    ['div', [0.67, 0.5], 0.6],
    ['minus', [-1, -1], -2],
    ['plus', [5, 3], 8],
  ] as [FormulaOp, number[], number][])('%s: cells and total', (op, cells, total) => {
    const t = table(runQuery(small(), ask(make(op))));
    expect(t.rows.map((r) => r.key)).toEqual(['1', '2']);
    expect(t.cells.map((c) => c[0])).toEqual(cells);
    expect(t.rowTotals).toEqual(cells);
    expect(t.total).toBe(total);
  });
  it('a total is the operation of the totals, not the sum of the cells (two groups)', () => {
    const t = table(runQuery(small(), ask(make('pct'), { by: [{ field: 'room' }, { field: 'si' }] })));
    expect(t.total).toBe(60);
    // the total of the column «Ι1» is 3 of 3 = 100 %, the total of room 1 is 2 of 3
    const j = t.cols.findIndex((c) => c.label === 'Ι1');
    expect(t.colTotals[j]).toBe(100);
    expect(t.rowTotals[0]).toBe(66.7);
    // the cells of the column «Ι1» are 100 and 100: their sum is not the total of the column
    expect(t.cells.map((row) => row[j])).toEqual([100, 100]);
  });
  it('a part measures the rows that pass ITS filters only, and may be a sum or a mean', () => {
    const m: FormulaMeasure = {
      kind: 'formula',
      a: { m: { kind: 'count' }, only: [{ op: 'is', field: 'room', value: 1 }] },
      op: 'minus',
      b: { m: { kind: 'count' }, only: [{ op: 'is', field: 'room', value: 2 }] },
    };
    const t = table(runQuery(small(), ask(m, { by: undefined })));
    expect(t.total).toBe(1);
    expect(t.cells).toEqual([[1]]);
  });
  it('a division by 0 is 0 (cell and total)', () => {
    const none = { m: { kind: 'count' as const }, only: [{ op: 'is' as const, field: 'si', value: 'Ι9' }] };
    for (const op of ['pct', 'div'] as const) {
      const t = table(runQuery(small(), ask({ ...make(op), a: { m: { kind: 'count' } }, b: none })));
      expect(t.cells).toEqual([[0], [0]]);
      expect(t.total).toBe(0);
    }
  });
  it('the ids and the people of a cell are the rows of the cell (not only of the parts)', () => {
    const t = table(runQuery(small(), ask(make('pct'))));
    expect(t.ids[0][0]).toHaveLength(3);
    expect(t.ids[1][0]).toHaveLength(2);
  });
});

describe('refusals and checkQuery', () => {
  it('an unknown operation, a bad field in `only`, a field that is not a number, a long name', () => {
    expect(err(ask({ ...make('pct'), op: 'times' as never }))).toMatch(/Άγνωστη πράξη/);
    expect(
      err(ask({ ...make('pct'), a: { m: { kind: 'count' }, only: [{ op: 'is', field: 'asm', value: 1 }] } })),
    ).toMatch(/Άγνωστο πεδίο/);
    expect(err(ask({ ...make('pct'), b: { m: { kind: 'sum', field: 'room' } } }))).toMatch(/αριθμητικό/);
    expect(err(ask(make('pct', { label: 'Α'.repeat(LABEL_MAX + 1) })))).toMatch(/πολύ μεγάλο/);
    expect(table(runQuery(small(), ask(make('pct', { label: 'Α'.repeat(LABEL_MAX) })))).total).toBe(60);
  });
  it('a filter of the wrong type, too many filters, a part with no measure', () => {
    const bad = { m: { kind: 'count' as const }, only: [{ op: 'atLeast' as const, field: 'si', value: 3 }] };
    expect(err(ask({ ...make('pct'), a: bad }))).toMatch(/δεν είναι αριθμός/);
    const many = Array.from({ length: MAX_PART_FILTERS + 1 }, () => isI1[0]);
    expect(err(ask({ ...make('pct'), b: { m: { kind: 'count' }, only: many } }))).toMatch(/πολλά φίλτρα/);
    expect(err(ask({ ...make('pct'), b: {} as never }))).toMatch(/θέλει πράξη/);
    expect(err(ask({ ...make('pct'), a: { m: { kind: 'shareRow' } as never } }))).toMatch(/θέλει πράξη/);
  });
  it('checkQuery accepts an own measure, also with a ΗΚΑΙ cell key in a part, and refuses a bad one', () => {
    expect(checkQuery(ask(make('pct')))).toBeNull();
    const cell = {
      m: { kind: 'sum' as const, field: 'cell:1|2' },
      only: [{ op: 'atLeast' as const, field: 'cell:1|2', value: 1 }],
    };
    const hk: Query = { source: 'hkai', range: R, measure: { ...make('div'), a: cell, b: cell } };
    expect(checkQuery(hk)).toBeNull();
    expect(checkQuery(ask({ ...make('pct'), op: 'nope' as never }))).toMatch(/Άγνωστη πράξη/);
    expect(checkQuery({ ...hk, measure: { ...make('div'), a: { m: { kind: 'sum', field: 'nope' } } } })).toMatch(
      /Άγνωστο πεδίο/,
    );
  });
});

describe('the stored shape', () => {
  const entry = (measure: unknown) => [
    { id: 'a1', name: 'Δικό μου', chart: 'auto', made: '2026-12-15', query: { source: 'people', range: R, measure } },
  ];
  it('keeps a good formula and its name; keeps `only` only when it is a list', () => {
    const m = { ...make('pct', { label: 'Ποσοστό Ι1' }), a: { m: { kind: 'count' }, only: isI1, junk: 1 } };
    const [a] = readSaved(entry(m));
    expect(a.query.measure).toEqual({ ...m, a: { m: { kind: 'count' }, only: isI1 } });
    const noList = readSaved(entry({ ...m, label: 5, b: { m: { kind: 'count' }, only: 'x' } }))[0];
    expect(noList.query.measure).toEqual({
      kind: 'formula',
      a: { m: { kind: 'count' }, only: isI1 },
      op: 'pct',
      b: { m: { kind: 'count' } },
    });
  });
  it('drops an analysis whose formula has no known operation or a part with no base measure', () => {
    expect(readSaved(entry({ ...make('pct'), op: 'x' }))).toEqual([]);
    expect(readSaved(entry({ ...make('pct'), a: { m: { kind: 'shareRow' } } }))).toEqual([]);
    expect(readSaved(entry({ ...make('pct'), b: 5 }))).toEqual([]);
    expect(readSaved(entry({ kind: 'sum', field: 'x' }))).toHaveLength(1);
  });
});

describe('the metrics of a day', () => {
  const part = (id: string) => ({
    m: { kind: 'sum' as const, field: 'value' },
    only: [{ op: 'is' as const, field: 'metricId', value: id }],
  });
  const armed: Query = {
    source: 'metrics',
    range: { from: '2026-12-01', to: '2026-12-05' },
    by: [{ field: 'day' }],
    measure: { kind: 'formula', a: part('str.armed'), op: 'pct', b: part('str.total') },
  };
  let state: AppState;
  beforeAll(() => {
    state = benchState({ n: 30, days: 20, fut: 0, end: '2026-12-10' });
  }, 120_000);
  it('builds only the metrics of the two parts, and the answer is the plain one', () => {
    expect(checkQuery(armed)).toBeNull();
    const built = SOURCES.metrics.build(makeCtx(state, armed.range), armed);
    expect([...new Set(built.rows.map((r) => r.v.metricId))].sort()).toEqual(['str.armed', 'str.total']);
    expect(built.rows).toHaveLength(10);
    const t = table(runQuery(state, armed));
    const plain = (id: string) =>
      table(
        runQuery(state, {
          ...armed,
          filters: [{ op: 'is', field: 'metricId', value: id }],
          measure: { kind: 'sum', field: 'value' },
        }),
      );
    const a = plain('str.armed');
    const b = plain('str.total');
    expect(t.rows.map((r) => r.key)).toEqual(b.rows.map((r) => r.key));
    expect(t.cells.map((c) => c[0])).toEqual(b.cells.map((c, i) => Math.round((a.cells[i][0] / c[0]) * 1000) / 10));
    expect(t.total).toBe(Math.round((a.total / b.total) * 1000) / 10);
  });
  it('asks nothing of the metrics when only ONE part does, and the check says so', () => {
    const one: Query = { ...armed, measure: { ...(armed.measure as FormulaMeasure), b: { m: { kind: 'count' } } } };
    expect(checkQuery(one)).toMatch(/Διάλεξε/);
    expect(runQuery(state, one)).toMatchObject({ ok: false, error: expect.stringMatching(/Διάλεξε/) });
  });
  it('the key of the cached rows holds the filters of the parts (metrics only)', () => {
    const other: Query = { ...armed, measure: { ...(armed.measure as FormulaMeasure), b: part('str.away') } };
    expect(rowsKey(armed, 's')).not.toBe(rowsKey(other, 's'));
    const people: Query = { source: 'people', range: R, measure: armed.measure };
    expect(rowsKey(people, 's')).toBe(rowsKey({ ...people, measure: other.measure }, 's'));
  });
});

describe('«Όλη η Μονάδα»', () => {
  it('equals the operation of the sums over the offices', () => {
    const parts: EachPart[] = [30, 24, 18].map((n, i) => ({
      name: 'Λόχος ' + i,
      officeId: 'off-' + i,
      index: i,
      state: benchState({ n, days: 10, fut: 0, end: '2026-12-10' }),
    }));
    const m = make('pct');
    const q = ask(m, { by: undefined });
    const all = table(runQueryEach(parts, q));
    const count = (p: EachPart, filters: Query['filters']) =>
      table(runQuery(p.state, { source: 'people', range: R, measure: { kind: 'count' }, filters })).total;
    const a = parts.reduce((x, p) => x + count(p, isI1), 0);
    const b = parts.reduce((x, p) => x + count(p, undefined), 0);
    expect(all.total).toBe(Math.round((a / b) * 1000) / 10);
    const byOffice = table(runQueryEach(parts, ask(m, { by: [{ field: 'office' }] })));
    expect(byOffice.cells.map((c) => c[0])).toEqual(
      parts.map((p) => Math.round((count(p, isI1) / count(p, undefined)) * 1000) / 10),
    );
  }, 120_000);
});

describe('the words', () => {
  const f = (k: string): string => ({ si: 'Σ.Ι.', avail: 'Διαθέσιμοι', value: 'Τιμή' })[k] ?? k;
  const names: Record<string, string> = {
    'str.armed': 'Ένοπλοι (Σ.Ι. όχι άοπλος)',
    'str.total': 'Σε δύναμη (στρατιώτες)',
  };
  it('a name wins; else the two parts with the sign; a part with filters says «μόνο»', () => {
    expect(formulaText(make('pct', { label: ' Δικό μου ' }), f)).toBe('Δικό μου');
    expect(formulaText(make('pct'), f)).toBe('Πλήθος (μόνο Σ.Ι.: Ι1) ÷ Πλήθος (%)');
    expect(formulaText(make('div'), f)).toBe('Πλήθος (μόνο Σ.Ι.: Ι1) ÷ Πλήθος');
    expect(formulaText(make('minus'), f)).toBe('Πλήθος (μόνο Σ.Ι.: Ι1) − Πλήθος');
    expect(formulaText(make('plus'), f)).toBe('Πλήθος (μόνο Σ.Ι.: Ι1) + Πλήθος');
    expect(partText({ m: { kind: 'sum', field: 'avail' } }, f)).toBe('Άθροισμα Διαθέσιμοι');
    expect(partText({ m: { kind: 'distinct', field: '$who' } }, f)).toBe('Διαφορετικά άτομα');
    expect(partText({ m: { kind: 'count' }, only: [{ op: 'isNot', field: 'si', value: 'Ι1' }] }, f)).toBe(
      'Πλήθος (μόνο Σ.Ι.: όχι Ι1)',
    );
  });
  it('a sum of the value of one metric reads as the metric', () => {
    const m: FormulaMeasure = {
      kind: 'formula',
      a: { m: { kind: 'sum', field: 'value' }, only: [{ op: 'is', field: 'metricId', value: 'str.armed' }] },
      op: 'pct',
      b: { m: { kind: 'sum', field: 'value' }, only: [{ op: 'is', field: 'metricId', value: 'str.total' }] },
    };
    expect(formulaText(m, f, (id) => names[id])).toBe('Ένοπλοι (Σ.Ι. όχι άοπλος) ÷ Σε δύναμη (στρατιώτες) (%)');
    expect(formulaText(m, f)).toContain('Άθροισμα Τιμή (μόνο metricId: str.armed)');
  });
});
