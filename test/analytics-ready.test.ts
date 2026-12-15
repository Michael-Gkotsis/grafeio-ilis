// L25.5: the six ready analyses are sound: every part is a valid question in the own scope and in «Όλη η Μονάδα».
//
// Purpose: 6 sets with unique ids, every question part passes `checkQuery` and `runQuery` on a fake state (own and
//   all = true), the office group goes first only where marked and only for a source that has the field, spans give
//   the right ranges, `partsOf` hides «freshness» outside «Όλη η Μονάδα».
// Does NOT: check the numbers (analytics-query.test.ts) or the screen (analyses-ready.test.ts).
import { describe, expect, it } from 'vitest';
import { checkQuery, runQuery } from '../src/core/analytics/query';
import { isSpecial, partQuery, partsOf, READY_SETS, readySet } from '../src/core/analytics/ready';
import { spanRange } from '../src/core/analytics/questions';
import { fieldIn, SOURCES } from '../src/core/analytics/sources';
import { fakeState } from './fixtures';

const TODAY = '2026-10-15';
const state = fakeState(16);
const allParts = READY_SETS.flatMap((s) => s.parts);

describe('the ready analyses', () => {
  it('has 6 sets with unique ids, titles and lines', () => {
    expect(READY_SETS.map((s) => s.id)).toEqual(['strength', 'fair', 'load', 'pool', 'absent', 'quality']);
    const ids = allParts.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(READY_SETS.every((s) => s.title && s.line && s.parts.length >= 3)).toBe(true);
    expect(readySet('fair')?.title).toBe('Δικαιοσύνη υπηρεσιών');
    expect(readySet('nope')).toBeUndefined();
  });
  it.each([false, true])('every question part checks and runs (all = %s)', (all) => {
    for (const p of allParts) {
      const q = partQuery(p, TODAY, all);
      if (isSpecial(p)) {
        expect(q).toBeNull();
        continue;
      }
      expect([p.id, q && checkQuery(q)]).toEqual([p.id, null]);
      const r = q ? runQuery(state, q) : null;
      expect([p.id, r?.ok]).toEqual([p.id, true]);
    }
  });
  it('puts the office first only in «Όλη η Μονάδα», only where marked', () => {
    for (const p of allParts) {
      if (isSpecial(p)) continue;
      expect(partQuery(p, TODAY, false)?.by).toEqual(p.query.by);
      const by = partQuery(p, TODAY, true)?.by;
      if (p.byOffice) {
        expect(fieldIn(SOURCES[p.query.source], 'office')).toBeDefined();
        expect(by?.[0]).toEqual({ field: 'office' });
        expect(by?.[1]).toEqual(p.query.by?.[0]);
        expect(by?.length).toBeLessThanOrEqual(2);
      } else expect(by).toEqual(p.query.by);
    }
  });
  it('gives the days of the span and hides «freshness» outside «Όλη η Μονάδα»', () => {
    const month = allParts.find((p) => p.id === 'strength-avail');
    expect(month && partQuery(month, TODAY, false)?.range).toEqual(spanRange('month', TODAY));
    const quality = readySet('quality');
    expect(quality && partsOf(quality, false).map((p) => p.id)).not.toContain('quality-fresh');
    expect(quality && partsOf(quality, true).map((p) => p.id)).toContain('quality-fresh');
  });
});
