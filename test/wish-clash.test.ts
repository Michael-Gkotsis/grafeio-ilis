// A man cannot have «Θέλει υπηρεσία» and «Όχι υπηρεσία» for the same days: `saveWish` refuses the second one.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/core/model/state';
import { fakeState } from './fixtures';

let n = 0;
const go = (s: AppState, cmd: Command) => apply(s, cmd, { today: '2027-01-02', newId: () => 'w' + ++n });
const wish = (pid: number, from: string, to: string, want: 'no' | 'yes') => ({ pid, from, to, want });

describe('saveWish: «Θέλει» against «Όχι» on the same days', () => {
  const has = go(fakeState(3), { t: 'saveWish', wish: wish(1, '2027-01-12', '2027-01-14', 'no') }).state;

  it('refuses the other kind on an overlapping day and names the wish that is there', () => {
    expect(() => go(has, { t: 'saveWish', wish: wish(1, '2027-01-14', '2027-01-20', 'yes') })).toThrow(
      'Έχει ήδη «Όχι υπηρεσία» 12–14/01. Σβήσε το πρώτα.',
    );
  });

  it('allows the same kind, other days and another man', () => {
    expect(go(has, { t: 'saveWish', wish: wish(1, '2027-01-13', '2027-01-16', 'no') }).state.wishes).toHaveLength(2);
    expect(go(has, { t: 'saveWish', wish: wish(1, '2027-01-15', '2027-01-16', 'yes') }).state.wishes).toHaveLength(2);
    expect(go(has, { t: 'saveWish', wish: wish(2, '2027-01-12', '2027-01-14', 'yes') }).state.wishes).toHaveLength(2);
  });

  it('a change of a wish does not clash with itself', () => {
    const id = has.wishes![0].id;
    const r = go(has, { t: 'saveWish', wish: { ...wish(1, '2027-01-12', '2027-01-14', 'yes'), id } });
    expect(r.state.wishes).toHaveLength(1);
    expect(r.state.wishes![0].want).toBe('yes');
  });

  it('old data with both stays as it is', () => {
    const both = { ...has, wishes: [...has.wishes!, { id: 'old', ...wish(1, '2027-01-12', '2027-01-14', 'yes') }] };
    const r = go(both, { t: 'saveWish', wish: wish(2, '2027-01-12', '2027-01-14', 'no') });
    expect(r.state.wishes).toHaveLength(3);
  });
});
