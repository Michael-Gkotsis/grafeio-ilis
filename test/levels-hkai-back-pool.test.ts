// L4.3b left-over: the screen pictures of the ΗΚΑΙ back page name a company soldier on Λ/Υ or Δ/Υ, like the paper.
//
// Purpose: `backPicture` / `hkaiBack` on `withBelowNames(state, pools, day)` show the company soldier instead of «?»;
//   with no pools the state is the SAME object.
// Does NOT: draw the screen or test the paper (levels-hkai-names.test.ts).
// Covering: src/renderer/shared/lib/sheets/hkai.ts, src/renderer/pages/hkai/model/useBackToday.ts, src/core/hkai/backPicture.ts.
import { describe, expect, it } from 'vitest';
import { backPicture } from '../src/core/hkai/backPicture';
import { withBelowNames, type PoolOffice } from '../src/core/org';
import type { Person } from '../src/core/model/person';
import type { AppState } from '../src/core/model/state';
import { hkaiBack } from '../src/renderer/shared/lib/sheets/hkai';
import { fakeState } from './fixtures';

const D = '2026-11-17';
const company: Person = {
  ...fakeState(1).people[0],
  id: 1_000_007,
  last: 'ΛΟΧΙΤΗΣ',
  first: 'ΝΙΚΟΣ',
  rank: 'ΣΤΡ',
  sub: 'Λόχος 1',
};
const pools: PoolOffice[] = [
  { id: 'k0', name: 'Λόχος 1', index: 0, people: [company], gone: [], statuses: [], none: [], duties: {} },
];
const unit = (): AppState => {
  const s = fakeState(8);
  return { ...s, guards: { [D]: { ly: company.id, dy: s.people[0].id } } };
};
const text = (s: AppState) => JSON.stringify(backPicture(s, D));

describe('back picture with a pool', () => {
  it('names the company soldier on Λ/Υ only through the pool', () => {
    expect(text(unit())).not.toContain('ΛΟΧΙΤΗΣ');
    expect(text(withBelowNames(unit(), pools, D))).toContain('ΛΟΧΙΤΗΣ');
  });
  it('the sheet picture gets the name instead of «?»', () => {
    expect(JSON.stringify(hkaiBack(unit(), D))).toContain('?');
    const named = JSON.stringify(hkaiBack(unit(), D, pools));
    expect(named).toContain('ΛΟΧΙΤΗΣ');
  });
  it('with no pools nothing changes', () => {
    const s = unit();
    expect(withBelowNames(s, [], D)).toBe(s);
    expect(JSON.stringify(hkaiBack(s, D, []))).toBe(JSON.stringify(hkaiBack(s, D)));
  });
});
