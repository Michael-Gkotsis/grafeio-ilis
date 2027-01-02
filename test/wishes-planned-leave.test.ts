// A planned «Εκτός δύναμης…» that is cancelled leaves wishes and «Όχι μαζί» as they were.
import { describe, expect, it } from 'vitest';
import { apply, type Command, type Ctx } from '../src/core/commands';
import type { AppState } from '../src/core/model/state';
import { fakeState } from './fixtures';

let n = 0;
const ctx: Ctx = { today: '2027-01-01', newId: () => 'x' + ++n };
const go = (s: AppState, c: Command) => apply(s, c, ctx).state;

describe('cancelled departure', () => {
  it('keeps the pair and the wish, and an end the user wrote', () => {
    const s: AppState = {
      ...fakeState(5),
      wishes: [{ id: 'w', pid: 1, from: '2027-01-10', to: '2027-02-10', want: 'no' }],
      apart: [
        { id: 'a', a: 1, b: 2, how: 'svc' },
        { id: 'b', a: 1, b: 3, how: 'day', to: '2027-03-01' },
      ],
    };
    const left = go(s, { t: 'leaveStrength', pids: [1], on: '2027-01-20', at: '09:00', why: 'ΜΕΤΑΘΕΣΗ' });
    const back = go(left, { t: 'cancelMove', pid: 1, id: left.people[0].moves!.at(-1)!.id });
    expect(back.wishes).toEqual(s.wishes);
    expect(back.apart).toEqual(s.apart);
  });
});
