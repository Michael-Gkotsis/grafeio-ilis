// The words of the question before «Ως το τέλος της περιόδου» (P-196): who goes out on which days, which days stay and why.
// Only invented names.
import { describe, it, expect } from 'vitest';
import { addDays } from '../src/shared/dates';
import { postsOf } from '../src/shared/rules';
import { apply } from '../src/shared/commands';
import { stayEndText, stayPutLines, stayPutNeedsAsk } from '../src/renderer/features/stay-put';
import { fakeState } from './fixtures';
import type { AppState, Status } from '../src/shared/domain';

const T = '2026-12-01';
const ctx = { today: T, newId: () => 'n1' };
const s0 = apply(
  fakeState(60),
  { t: 'editBlock', phase: 'sven', id: 'th', name: '', hrs: {}, stay: { days: 5, from: T } },
  ctx,
).state;
const x = postsOf(s0.settings).filter((p) => p.block === 'th')[0];
const withOthers = (): AppState => {
  let s = s0;
  for (let i = 0; i < 5; i++) s = { ...s, guards: { ...s.guards, [addDays(T, i)]: { [x.k]: i < 3 ? 11 : 12 } } };
  return s;
};
const leave = { id: 'L1', pid: 3, type: 'LEAVE', kind: 'Κανονική', from: addDays(T, 4), to: addDays(T, 4) } as Status;

describe('stayPutLines', () => {
  it('ομαδοποιεί τις μέρες ανά άνθρωπο που βγαίνει και λέει ποια μέρα μένει και γιατί', () => {
    const s = { ...withOthers(), statuses: [leave] };
    const l = stayPutLines(s, x, addDays(T, 1), 3);
    expect(l.groups.map((g) => g.days)).toEqual(['02, 03/12', '04/12']);
    expect(l.groups[0].who).toMatch(/^αντί για /);
    expect(l.stays).toHaveLength(1);
    expect(l.stays[0]).toMatch(/^05\/12: μένει .* \(/);
    expect(l.n).toBe(3);
    expect(stayPutNeedsAsk(s, x, addDays(T, 1), 3)).toBe(true);
  });
  it('χωρίς άλλους στη θέση δεν ρωτά', () => {
    expect(stayPutNeedsAsk(s0, x, T, 3)).toBe(false);
  });
  it('το κείμενο του toast έχει τις μέρες που άλλαξαν και αυτές που όχι', () => {
    const s = { ...withOthers(), statuses: [leave] };
    expect(stayEndText(s, x, addDays(T, 1), 3)).toMatch(/ως το τέλος της περιόδου: 03, 04\/12 · δεν άλλαξαν 05\/12/);
  });
});
