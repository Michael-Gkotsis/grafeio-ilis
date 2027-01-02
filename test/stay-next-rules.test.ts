// «Πρότεινε για τις κενές» puts a man on a later day of the period only where every hard rule lets him.
import { describe, expect, it } from 'vitest';
import { apply } from '../src/core/commands';
import { ruleBreaks } from '../src/core/duty/ruleBreaks';
import { postsOf } from '../src/core/duty/posts';
import { addDays } from '../src/core/lib/dates';
import type { AppState } from '../src/core/model/state';
import { fakeState } from './fixtures';

const T = '2026-12-01';
let n = 0;
const ctx = { today: T, newId: () => 'n' + ++n };
const run = (s: AppState, c: Parameters<typeof apply>[1]) => apply(s, c, ctx);
const START = addDays(T, 1);

/** A 3-day «Ίδια άτομα» period of the duty `th`, and rest of one day after a duty. */
function world(people: number) {
  let s = fakeState(people);
  s = { ...s, rules: { ...s.rules, restDays: 1, noConsecHol: false } };
  s = run(s, { t: 'editBlock', phase: 'sven', id: 'th', name: '', hrs: {}, stay: { days: 3, from: START } }).state;
  return s;
}
const seats = (s: AppState) => postsOf(s.settings).filter((x) => x.block === 'th');

describe('stayNext follows the hard rules on every day', () => {
  it('leaves a day empty when the rest before his next duty stops him, and names it', () => {
    const base = world(40);
    const after = addDays(START, 3); // the first day after the period
    const other = postsOf(base.settings).find((x) => x.block !== 'th' && x.kind !== 'ly')!;
    // every man has a duty the day after the period, except nobody: the last day of the period is never allowed
    const first = run(base, { t: 'stayNext', date: START, block: 'th' }).state;
    const pid = first.guards[START][seats(first)[0].k];
    const s: AppState = { ...base, guards: { [after]: { [other.k]: pid } } };
    const only = { ...s, people: s.people.filter((p) => p.id === pid) };
    const res = run(only, { t: 'stayNext', date: START, block: 'th' });
    const k = seats(res.state)[0].k;
    expect(res.state.guards[START][k]).toBe(pid);
    expect(res.state.guards[addDays(START, 1)][k]).toBe(pid);
    expect(res.state.guards[addDays(START, 2)]?.[k]).toBeUndefined();
    expect(res.text).toContain('Δεν άλλαξαν 04/12 (Υπηρεσία 05/12 (ανάπαυση))');
    expect(ruleBreaks(res.state, [addDays(START, 2), after])).toEqual([]);
  });

  it('names the seats that got nobody on the first day', () => {
    const s = world(1);
    const res = run(s, { t: 'stayNext', date: START, block: 'th' });
    const empty = seats(s).filter((x) => !res.state.guards[START]?.[x.k]);
    expect(empty.length).toBeGreaterThan(0);
    expect(res.text).toContain('Έμειναν κενές: ' + empty.map((x) => x.label).join(', '));
  });
});
