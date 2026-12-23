// The stored question of the engine (`readQuery`, kept inside a form of Έντυπα) and `checkQuery`.
//
// Purpose: junk in / clean out, never throws; a key that is not a field is refused.
// Does NOT: run a question (analytics-query.test.ts) or fill a form (analytics-paper.test.ts).
import { describe, expect, it } from 'vitest';
import { checkQuery } from '../src/core/analytics/query';
import { readQuery } from '../src/core/analytics/readQuery';
import type { Query } from '../src/core/analytics/types';

const R = { from: '2026-12-01', to: '2026-12-31' };
const Q: Query = { source: 'people', range: R, measure: { kind: 'count' } };

describe('readQuery', () => {
  it('junk in, nothing out, never throws', () => {
    for (const x of [null, undefined, 5, 'x', {}, [], { id: 1 }]) expect(readQuery(x)).toBeNull();
    expect(readQuery({ ...Q, source: 'nope' })).toBeNull();
    expect(readQuery({ ...Q, measure: { kind: 'zzz' } })).toBeNull();
    expect(readQuery({ ...Q, range: { from: 'x', to: R.to } })).toBeNull();
    expect(readQuery({ ...Q, extra: 1 })).toEqual(Q);
  });
});

describe('checkQuery', () => {
  it('refuses a key that is not a field', () => {
    expect(checkQuery(Q)).toBeNull();
    expect(checkQuery({ ...Q, by: [{ field: 'zzz' }] })).toMatch(/Άγνωστο πεδίο/);
  });
});
