// L25.4b: the catalogue of ready questions is sound and every one answers on a (fake) state.
//
// Purpose: every question passes `checkQuery`, ids are unique, every group has 2+ questions, the span gives the right
//   days, and `runQuery` on a small bench state answers `ok: true` for all and with rows for most.
// Does NOT: check the numbers (analytics-query.test.ts) or the cards (analyses-gallery.test.ts).
import { beforeAll, describe, expect, it } from 'vitest';
import { checkQuery, runQuery } from '../src/core/analytics/query';
import { QGROUPS, READY, questionQuery, spanRange } from '../src/core/analytics/questions';
import type { AppState } from '../src/core/model/state';
import { benchState } from '../bench/state';

const TODAY = '2026-12-15';
let state: AppState;
beforeAll(() => {
  state = benchState({ n: 40, days: 60, fut: 0, end: TODAY });
}, 120_000);

/** Questions whose answer may have no rows on the fake data, with the reason. */
const MAY_BE_EMPTY: Record<string, string> = {
  'exit-dn-room': 'the fake exits are all plain exits, none with ΔΝ',
  'arms-state': 'the fake state has no register of assets',
  'arms-cat': 'the fake state has no register of assets',
  'arms-km': 'the fake state has no vehicles',
  'cadre-duty': 'the fake state has no cadre duties',
  'hkai-papers': 'the fake state has no papers made',
};

describe('the ready questions', () => {
  it('has unique ids and 2+ questions in every group', () => {
    const ids = READY.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(READY.length).toBeGreaterThanOrEqual(30);
    for (const g of QGROUPS) expect(READY.filter((q) => q.group === g.id).length).toBeGreaterThanOrEqual(2);
    expect(READY.every((q) => QGROUPS.some((g) => g.id === q.group) && q.title.endsWith(';'))).toBe(true);
  });
  it('every question passes checkQuery with the days of its span', () => {
    for (const q of READY) expect([q.id, checkQuery(questionQuery(q, TODAY))]).toEqual([q.id, null]);
  });
  it('the span gives the days that end today', () => {
    expect(spanRange('today', TODAY)).toEqual({ from: TODAY, to: TODAY });
    expect(spanRange('week', TODAY)).toEqual({ from: '2026-12-09', to: TODAY });
    expect(spanRange('month', TODAY).from).toBe('2026-12-01');
    expect(spanRange('quarter', TODAY).from).toBe('2026-10-01');
    expect(spanRange('quarter', '2026-02-10').from).toBe('2025-12-01');
    expect(spanRange('year', TODAY).from).toBe('2026-01-01');
  });
  it('every question answers ok on a bench state, and most have rows', () => {
    const empty: string[] = [];
    for (const q of READY) {
      const r = runQuery(state, questionQuery(q, TODAY));
      expect([q.id, r.ok]).toEqual([q.id, true]);
      if (r.ok && r.rows.length === 0 && !(q.id in MAY_BE_EMPTY)) empty.push(q.id);
    }
    expect(empty).toEqual([]);
  });
  it('the list of questions that may be empty names real questions', () => {
    const ids = new Set(READY.map((q) => q.id));
    expect(Object.keys(MAY_BE_EMPTY).filter((k) => !ids.has(k))).toEqual([]);
  });
});
