// The weight on the screens: the rules part and the reason lines say «βάρος» after the true count. Made-up names.
import { describe, expect, it } from 'vitest';
import { orderWhy } from '../src/core/duty/orderWhy';
import { savedText } from '../src/renderer/pages/guard/model/savedText';
import { changedWeights, readWeight, weightRows } from '../src/renderer/pages/guard/model/weightDraft';
import { dutyPool, fillDay, whyText } from '../src/shared/rules';
import { addDays } from '../src/core/lib/dates';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';
import { apply } from './support/duty-weight-run';

const DAYS = Array.from({ length: 10 }, (_, i) => addDays('2026-10-01', i));
const filled = (s: AppState) => DAYS.reduce((st, d) => Object.assign({}, st, { guards: fillDay(st, d).guards }), s);
const AFTER = '2026-10-14'; // a weekday

describe('the rules part', () => {
  it('one row for each service, decimal comma, only good changed values are sent', () => {
    const rows = weightRows(fakeState(5).settings);
    expect(rows.length).toBeGreaterThan(2);
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
    expect(rows.every((r) => r.saved === '1')).toBe(true);
    expect([readWeight('1,5'), readWeight('2.0'), readWeight('0'), readWeight('1,3'), readWeight('')]).toEqual([
      1.5,
      2,
      null,
      null,
      null,
    ]);
    expect(changedWeights(rows, { [rows[0].id]: '1' })).toBeUndefined();
    expect(changedWeights(rows, { [rows[0].id]: '1,5', [rows[1].id]: '9' })).toEqual({ [rows[0].id]: 1.5 });
  });
  it('the toast names a change of the weights', () => {
    const p = { r: {} as never, ds: '14:00', wk: {} as never };
    expect(savedText(p, p, 'x', true)).toBe('Άλλαξε: άλλαξαν οι βαριές υπηρεσίες');
  });
});

describe('the reason lines', () => {
  const base = fakeState(30);
  const on = filled(apply(base, { mg: 3 }, true));
  const ids = dutyPool(on).map((p) => p.id);
  it('rule on: the count, then «βάρος»; never «η λιγότερη» or «αναλογούν»', () => {
    const lines = [...orderWhy(on, AFTER, ids).values()];
    expect(lines.every((l) => /υπηρεσί/.test(l) && /βάρος \d/.test(l))).toBe(true);
    expect(lines.some((l) => /η λιγότερη|αναλογούν/.test(l))).toBe(false);
    const k = Object.keys(on.guards[DAYS[9]])[0];
    expect(whyText(on, DAYS[9], k)).toContain('βάρος');
  });
  it('rule off: no «βάρος» anywhere', () => {
    const off = filled(base);
    expect([...orderWhy(off, AFTER, ids).values()].some((l) => l.includes('βάρος'))).toBe(false);
    expect(whyText(off, DAYS[9], Object.keys(off.guards[DAYS[9]])[0])).not.toContain('βάρος');
  });
});
