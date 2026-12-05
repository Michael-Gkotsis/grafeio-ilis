// biome-ignore-all format: dense test code, one line per check
// UX v2 step 2 (plan 4/12, mockup 04): the picker «Ποιος μπαίνει στη θέση;». The order of «Μπορούν» is the order of
// «Επόμενος» (`orderFor`), the first has the turn, and `nextFor` still answers the same as before.
import { describe, expect, it } from 'vitest';
import { nextFor, orderFor } from '../src/shared/rules';
import { seatPickRows } from '../src/renderer/pages/guard/model/seatPick';
import type { Person } from '../src/shared/domain';
import { fakeState } from './fixtures';

const D = '2026-10-14';
const person = (id: number, last: string): Person => ({ id, last, first: 'Α', active: true } as Person);

describe('σειρά της θέσης', () => {
  it('ο πρώτος της σειράς είναι ο «Επόμενος», και ο «Επόμενος» προσπερνά όσους έχουν προταθεί', () => {
    const s = fakeState(20);
    const order = orderFor(s, D, 'mg1');
    expect(order.length).toBeGreaterThan(2);
    expect(new Set(order).size).toBe(order.length);
    expect(nextFor(s, D, 'mg1', [])).toBe(order[0]);
    expect(nextFor(s, D, 'mg1', [order[0]])).toBe(order[1]);
    expect(orderFor(s, D, 'δεν-υπάρχει')).toEqual([]);
  });
});

describe('Μπορούν / Δεν μπορούν', () => {
  const people = [person(1, 'ΑΛΦΑΣ'), person(2, 'ΒΗΤΑΣ'), person(3, 'ΓΑΜΜΑΣ'), person(4, 'ΔΕΛΤΑΣ'), { ...person(5, 'ΕΨΙΛΟΝ'), active: false } as Person];
  const no = (p: Person) => (p.id === 2 ? 'Έχει άδεια' : null);
  it('όσοι μπορούν μπαίνουν με τη σειρά της εφαρμογής, οι υπόλοιποι έχουν αιτία, ο ανενεργός λείπει', () => {
    const r = seatPickRows({ people, order: [3, 1], unavailable: no, q: '' });
    expect(r.can.map(p => p.id)).toEqual([3, 1, 4]);
    expect(r.cannot.map(x => [x.p.id, x.why])).toEqual([[2, 'Έχει άδεια']]);
  });
  it('όποιος κρατά τη θέση δεν μπαίνει στη λίστα, και η αναζήτηση φιλτράρει και τις δύο ομάδες', () => {
    expect(seatPickRows({ people, order: [3, 1], holder: 3, unavailable: no, q: '' }).can.map(p => p.id)).toEqual([1, 4]);
    const r = seatPickRows({ people, order: [], unavailable: no, q: 'βητ' });
    expect(r.can).toEqual([]);
    expect(r.cannot.map(x => x.p.id)).toEqual([2]);
  });
});
