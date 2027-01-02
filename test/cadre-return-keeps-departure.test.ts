// A cadre member who comes back to the strength keeps the record of his departure. Made-up people only.
import { describe, expect, it } from 'vitest';
import { hkaiCadreDiaLines } from '../src/core/hkai/hkaiCadreChanges';
import { cadreOn } from '../src/core/people/strengthDay';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';

let n = 0;
const run = (s: AppState, c: unknown, today: string) => apply(s, c as Command, { today, newId: () => 'o' + ++n }).state;
const card = { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΔΟΚΙΜΟΣ', first: 'Α' };

function leftAndBack(backOn: string): AppState {
  let s = run(fakeState(4), { t: 'saveCadre', cadre: card }, '2027-01-02');
  const id = s.cadreList.at(-1)!.id;
  s = run(s, { t: 'leaveCadre', cid: id, on: '2027-01-05', why: 'ΜΕΤΑΘΕΣΗ' }, '2027-01-05');
  s = run(s, { t: 'saveCadre', cadre: { ...card, id, active: true } }, backOn);
  // a later edit of the card keeps the record
  return run(s, { t: 'saveCadre', cadre: { ...card, id, active: true, first: 'ΒΗΤΑΣ' } }, backOn);
}

describe('return of a cadre member', () => {
  it('keeps the «ΔΙΑΓΡΑΦΕΣ» line and the days out', () => {
    const s = leftAndBack('2027-01-20');
    const c = s.cadreList.at(-1)!;
    expect(JSON.stringify(hkaiCadreDiaLines(s, '2027-01-05'))).toContain('ΜΕΤΑΘΕΣΗ');
    expect(['2027-01-04', '2027-01-05', '2027-01-19', '2027-01-20'].map((d) => cadreOn(c, d))).toEqual([
      true,
      false,
      false,
      true,
    ]);
  });

  it('keeps nothing for a departure undone on the same day', () => {
    const s = leftAndBack('2027-01-05');
    expect(s.cadreList.at(-1)!.outs).toBeUndefined();
    expect(hkaiCadreDiaLines(s, '2027-01-05')).toEqual([]);
  });
});
