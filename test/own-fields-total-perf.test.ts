// The own fields of a total stay fast on the target PC (own fields stage 5b).
//
// Purpose: time of the join of the fields of 30 offices of 150 soldiers with 10 fields each, and of the views of
//   «Αναλύσεις». The limit is generous: it catches work that grows with offices x fields x men more than once.
import { describe, expect, it } from 'vitest';
import { performance } from 'perf_hooks';
import { joinOwnFields, officeOwnViews, type OfficeFields } from '../src/core/org/joinOwn';
import type { OwnField } from '../src/core/model/ownField';

const ITEMS = ['Α', 'Β', 'Γ', 'Δ'];
const fields = (office: number): OwnField[] =>
  Array.from({ length: 10 }, (_, f) => ({
    id: `o${office}f${f}`,
    name: 'Πεδίο ' + f,
    kind: 'list',
    who: 'p',
    desk: 'main',
    items: ITEMS,
    vals: Object.fromEntries(Array.from({ length: 150 }, (_, m) => ['p:' + (m + 1), ITEMS[(m + f) % 4]])),
  }));

describe('own fields of a total', () => {
  it('30 offices x 150 men x 10 fields: join and views under 1,5 s', () => {
    const offices: OfficeFields[] = Array.from({ length: 30 }, (_, i) => ({
      fields: fields(i),
      pid: (id) => (i + 1) * 1_000_000 + id,
      prefix: `off-${i}:`,
    }));
    const a = performance.now();
    const joined = joinOwnFields(undefined, offices)!;
    const b = performance.now();
    officeOwnViews(
      undefined,
      offices.map((o) => o.fields),
    );
    const c = performance.now();
    console.log(`join ${(b - a).toFixed(0)} ms, views ${(c - b).toFixed(0)} ms`);
    expect(joined).toHaveLength(10);
    expect(Object.keys(joined[0].vals)).toHaveLength(4500);
    expect(b - a).toBeLessThanOrEqual(1500);
    expect(c - b).toBeLessThanOrEqual(1500);
  });
});
