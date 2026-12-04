// «Κίνηση δύναμης…»: ποιες θέσεις αδειάζει η κίνηση (Michael, 4/12). Μόνο ψεύτικα ονόματα.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import { moveSeats } from '../src/shared/moveSeats';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';

const T = '2026-12-04';
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: T, newId: () => 'm' + ++n }).state;
const mk = (): AppState => {
  const s = run(fakeState(4), { t: 'setSettings', settings: { mode: 'unit' }, text: 'μονάδα' });
  s.guards = { '2026-12-02': { a: 1 }, '2026-12-05': { a: 1, b: 2 }, '2026-12-20': { b: 1 } };
  return s;
};

describe('moveSeats', () => {
  it('σημερινή φυγή: όλες οι θέσεις του από σήμερα, όχι οι περασμένες ή των άλλων', () => {
    const s = mk();
    const l = moveSeats(s, { t: 'addMove', pid: 1, dir: 'out', why: 'Μετάθεση', on: T }, T);
    expect(l.map(x => x.date + x.k)).toEqual(['2026-12-05a', '2026-12-20b']);
  });
  it('μελλοντική φυγή: οι θέσεις από την ημέρα της', () => {
    const l = moveSeats(mk(), { t: 'addMove', pid: 1, dir: 'out', why: 'Μετάθεση', on: '2026-12-10' }, T);
    expect(l.map(x => x.date)).toEqual(['2026-12-20']);
  });
  it('με ημερομηνία επιστροφής: μόνο οι μέρες που λείπει (Michael, 4/12)· οι υπηρεσίες από την επιστροφή μένουν', () => {
    const s = mk();
    const c: Command = { t: 'addMove', pid: 1, dir: 'out', why: 'Μετάθεση', on: T, back: '2026-12-16' };
    expect(moveSeats(s, c, T).map(x => x.date + x.k)).toEqual(['2026-12-05a']);
    const g = run(s, c).guards;
    expect(g['2026-12-05']?.a ?? null).toBe(null); expect(g['2026-12-20'].b).toBe(1);
    // μελλοντική, με επιστροφή: όταν έρθει η μέρα της, ίδιο αποτέλεσμα
    const f: Command = { t: 'addMove', pid: 1, dir: 'out', why: 'Μετάθεση', on: '2026-12-05', back: '2026-12-16' };
    expect(moveSeats(s, f, T).map(x => x.date + x.k)).toEqual(['2026-12-05a']);
  });
  it('επιστροφή ή λάθος κίνηση: τίποτα· το state δεν αλλάζει', () => {
    const s = mk(); const g = JSON.stringify(s.guards);
    expect(moveSeats(s, { t: 'addMove', pid: 1, dir: 'in', on: T }, T)).toEqual([]);
    expect(moveSeats(s, { t: 'addMove', pid: 1, dir: 'out', why: '', on: T }, T)).toEqual([]);
    expect(JSON.stringify(s.guards)).toBe(g);
  });
});
