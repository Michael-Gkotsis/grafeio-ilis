// L25.5b: «Όλη η Μονάδα» answers from the full copy of every office (`runQueryEach`).
//
// Purpose: for every source, the count over the offices = the sum of the counts of each office alone; a group by office
//   gives one row per office; the people keys of a cell are the ids of the joined state (`mergeStates`); a filter on a
//   person field works; the day sources give ONE row per day.
// Does NOT: read a file (test/analysis-ipc.test.ts does) or time anything.
import { beforeAll, describe, expect, it } from 'vitest';
import { runQuery } from '../src/core/analytics/query';
import { runQueryEach, type EachPart } from '../src/core/analytics/queryEach';
import { SOURCES } from '../src/core/analytics/sources';
import { SOURCE_IDS, type Query, type SourceId, type Table } from '../src/core/analytics/types';
import type { AppState } from '../src/core/model/state';
import { mergeStates } from '../src/core/org/merge';
import { benchState } from '../bench/state';

const END = '2026-12-10';
const RANGE = { from: '2026-11-20', to: END };
const NAMES = ['1ος Λόχος', '2ος Λόχος', '3ος Λόχος'];
let parts: EachPart[];

beforeAll(() => {
  parts = [30, 24, 18].map((n, i) => {
    const state = benchState({ n, days: 40, fut: 0, end: END, full: true });
    // the bench state has no caps, notes or printed papers: every office gets some, with its own ids
    state.caps = { [state.people[1].id]: { none: 'γιατί' }, [state.people[2].id]: { none: null } };
    state.notes = [
      { id: 'n1', text: 'x', at: '2026-12-01', pids: [state.people[3].id] },
      { id: 'n2', text: 'y', at: '2026-12-02', cids: [state.cadreList[0].id] },
      { id: 'n3', text: 'z', at: '2026-12-03' },
    ];
    state.printed = { '2026-12-01': '07:00', '2026-12-02': '07:05' };
    return { name: NAMES[i], officeId: 'off-' + i, index: i, state };
  });
}, 120_000);

/** A question that fits the source: a metric needs a filter, the ΗΚΑΙ days are summed by `total`. */
function questionOf(source: SourceId, by: Query['by'] = []): Query {
  const base: Query = { source, range: RANGE, by, measure: { kind: 'count' } };
  if (source === 'hkai') return { ...base, measure: { kind: 'sum', field: 'total' } };
  if (source === 'metrics')
    return {
      ...base,
      filters: [{ op: 'oneOf', field: 'metricId', values: ['str.total', 'str.away'] }],
      measure: { kind: 'sum', field: 'value' },
    };
  return base;
}
const table = (r: ReturnType<typeof runQuery>): Table => {
  if (!r.ok) throw new Error(r.error);
  return r;
};
/** The number of one office alone: the same question on its own state, as `runQuery` answers it. */
const alone = (q: Query): number[] => parts.map((p) => table(runQuery(p.state, q)).total);

describe('runQueryEach', () => {
  it.each(SOURCE_IDS)('%s: the total over the offices is the sum of each office alone', (source) => {
    const q = questionOf(source);
    const all = table(runQueryEach(parts, q));
    const sum = alone(q).reduce((a, b) => a + b, 0);
    expect(all.total).toBe(sum);
  });

  it('the sources that read duties, caps, registers and notes have rows (they had none in the joined state)', () => {
    const joined = mergeStates(
      parts.map((p) => ({ office: { id: p.officeId, level: 'company' as const, name: p.name }, state: p.state })),
      parts[0].state.settings,
    );
    const rich = ['duties', 'caps', 'assets', 'notes', 'assetEvents', 'weaponMoves', 'papers'] as const;
    for (const source of rich) {
      const q = questionOf(source);
      const one = table(runQuery(joined, q)).total;
      const all = table(runQueryEach(parts, q)).total;
      expect(all, source).toBeGreaterThan(one);
    }
    expect(table(runQueryEach(parts, questionOf('caps'))).total).toBe(6);
    expect(table(runQueryEach(parts, questionOf('notes'))).total).toBe(9);
    const filled: Query = { ...questionOf('duties'), filters: [{ op: 'is', field: 'filled', value: true }] };
    expect(table(runQueryEach(parts, filled)).total).toBeGreaterThan(0);
    expect(table(runQuery(joined, filled)).total).toBe(0);
  });

  it.each(SOURCE_IDS.filter((s) => SOURCES[s].fields.some((f) => f.key === 'office')))(
    '%s: grouped by office gives one row per office with its own count',
    (source) => {
      const q = questionOf(source, [{ field: 'office' }]);
      const each = alone(questionOf(source));
      const t = table(runQueryEach(parts, q));
      NAMES.forEach((name, i) => {
        const at = t.rows.findIndex((r) => r.label === name);
        if (each[i] === 0) expect(at, name).toBe(-1);
        else expect(t.cells[at][0], name).toBe(each[i]);
      });
      expect(t.rows.length).toBeLessThanOrEqual(NAMES.length);
    },
  );

  it('a who key of a cell is the same person in mergeStates', () => {
    const offices = parts.map((p) => ({
      office: { id: p.officeId, level: 'company' as const, name: p.name },
      state: p.state as AppState,
    }));
    const joined = mergeStates(offices, parts[0].state.settings);
    const peopleById = new Map(joined.people.map((p) => ['p:' + p.id, p]));
    const cadreById = new Set(joined.cadreList.map((c) => 'c:' + c.id));
    let checked = 0;
    for (const source of SOURCE_IDS.filter((s) => SOURCES[s].fields.some((f) => f.key === 'office'))) {
      const t = table(runQueryEach(parts, questionOf(source, [{ field: 'office' }])));
      t.rows.forEach((row, i) => {
        for (const key of t.who[i][0]) {
          if (key.startsWith('p:')) {
            const p = peopleById.get(key);
            const gone = joined.gone?.some((g) => 'p:' + g.id === key);
            expect(p || gone, source + ' ' + key).toBeTruthy();
            if (p) expect(p.sub, source + ' ' + key).toBe(row.label);
          } else expect(cadreById.has(key), source + ' ' + key).toBe(true);
          checked += 1;
        }
      });
    }
    expect(checked).toBeGreaterThan(100);
  });

  it('a filter on a person field (room) works across the offices', () => {
    const q: Query = { ...questionOf('people'), filters: [{ op: 'is', field: 'room', value: 3 }] };
    const sum = alone(q).reduce((a, b) => a + b, 0);
    expect(sum).toBeGreaterThan(0);
    expect(table(runQueryEach(parts, q)).total).toBe(sum);
  });

  it('the day sources give ONE row per day: the numbers of the offices add up, a mean stays a mean over days', () => {
    const days = 21;
    const q = { ...questionOf('hkai'), measure: { kind: 'count' } as const };
    expect(table(runQueryEach(parts, q)).total).toBe(days);
    const mean: Query = { ...questionOf('hkai'), measure: { kind: 'mean', field: 'total' } };
    const sumOfMeans = alone(mean).reduce((a, b) => a + b, 0);
    expect(table(runQueryEach(parts, mean)).total).toBeCloseTo(sumOfMeans, 0);
  });

  it('does not change the states it is given', () => {
    const before = JSON.stringify(parts[0].state.people.slice(0, 3));
    runQueryEach(parts, questionOf('duties', [{ field: 'office' }]));
    expect(JSON.stringify(parts[0].state.people.slice(0, 3))).toBe(before);
    expect(parts[0].state.people[0].sub).toBeUndefined();
  });

  it('a bad question is an error sentence', () => {
    expect(runQueryEach(parts, { ...questionOf('people'), range: { from: '2026-12-10', to: '2026-12-01' } }).ok).toBe(
      false,
    );
    expect(runQueryEach(parts, { ...questionOf('people'), source: 'nope' as never }).ok).toBe(false);
  });
});
