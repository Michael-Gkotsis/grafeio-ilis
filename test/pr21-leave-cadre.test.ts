// PR 2.1 (Q8): «Εκτός δύναμης…» για στέλεχος: ημερομηνία και λόγος, οι θέσεις αδειάζουν, μεταγενέστερη μέρα = προγραμματισμένο.
import { describe, it, expect } from 'vitest';
import { apply, type Ctx } from '../src/shared/commands';
import { fakeState } from './fixtures';

const TODAY = '2027-01-25';
const ctx: Ctx = { today: TODAY, newId: () => 'c1' };
const state = () => {
  const s = fakeState(3);
  s.cadreList = [{ id: 's1', rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΔΟΚΙΜΗ', first: 'ΑΛΦΑ', active: true, pid: -1 }];
  s.guards = { [TODAY]: { x: -1 }, '2027-01-26': { x: -1 } };
  return s;
};

describe('leaveCadre', () => {
  it('σήμερα: ανενεργός, με λόγο και μονάδα, χωρίς θέσεις από σήμερα', () => {
    const r = apply(state(), { t: 'leaveCadre', cid: 's1', on: TODAY, why: 'Μετάθεση', where: 'ΑΛΛΗ ΜΟΝΑΔΑ' }, ctx);
    const c = r.state.cadreList[0];
    expect(c).toMatchObject({ active: false, outOn: TODAY, outWhy: 'ΜΕΤΑΘΕΣΗ', outTo: 'ΑΛΛΗ ΜΟΝΑΔΑ' });
    expect(r.state.guards[TODAY].x).toBeUndefined();
    expect(r.text).toContain('βγήκε από 2 υπηρεσίες');
  });
  it('μεταγενέστερη μέρα: μένει σε δύναμη ως τότε και βγαίνει με το applyMoves', () => {
    const r = apply(state(), { t: 'leaveCadre', cid: 's1', on: '2027-01-26', why: 'Απόλυση' }, ctx);
    expect(r.state.cadreList[0].active).toBe(true);
    expect(r.state.guards[TODAY].x).toBe(-1);
    expect(r.state.guards['2027-01-26'].x).toBeUndefined();
    const later = apply(r.state, { t: 'applyMoves' }, { today: '2027-01-26', newId: () => 'z' }).state;
    expect(later.cadreList[0].active).toBe(false);
  });
  it('χωρίς λόγο: σφάλμα', () => {
    expect(() => apply(state(), { t: 'leaveCadre', cid: 's1', on: TODAY, why: '' }, ctx)).toThrow('Διάλεξε τον λόγο');
  });
});
