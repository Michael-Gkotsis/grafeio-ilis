// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// Ημερομηνία εισαγωγής στο μέλλον (έλεγχος δικαιοσύνης 4/12, πρόβλημα 1): πριν από αυτή τη μέρα ο στρατιώτης δεν μπαίνει σε υπηρεσία,
// στη μονάδα και στο κέντρο. Μόνο ψεύτικα ονόματα.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { addDays } from '../src/shared/dates';
import { fillDay, guardUnavailable, ruleBlock } from '../src/shared/rules';
import { leavingBlock } from '../src/shared/mode';
import { fakeState } from './fixtures';

const TODAY = '2026-12-01', ARR = '2026-12-15';
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: TODAY, newId: () => 'a' + ++n }).state;
const PID = 7;
const arriving = (unit: boolean): AppState => {
  let s = fakeState(12);
  if (unit) s = run(s, { t: 'setSettings', settings: { mode: 'unit' }, text: 'μονάδα' });
  return run(s, { t: 'setPersonMove', pid: PID, field: 'inOn', date: ARR });
};
// γεμίζει μέρα με τη μέρα από τη from ως την to (όπως η «Αυτόματη συμπλήρωση» κάθε μέρα) και λέει ποιες μέρες πήρε υπηρεσία ο pid
function daysOf(s: AppState, from: string, to: string, pid: number): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const r = fillDay(s, d); s = { ...s, guards: r.guards };
    if (Object.values(r.guards[d] || {}).includes(pid)) out.push(d);
  }
  return out;
}

describe('ημερομηνία εισαγωγής στο μέλλον', () => {
  for (const unit of [true, false]) {
    describe(unit ? 'μονάδα' : 'κέντρο', () => {
      it('λόγος στους κανόνες πριν από τη μέρα, όχι από τη μέρα και μετά', () => {
        const s = arriving(unit);
        expect(leavingBlock(s, '2026-12-14', PID)).toBe('Δεν έχει έρθει ακόμα (έρχεται 15/12)');
        expect(ruleBlock(s, '2026-12-02', PID)).toMatch(/^Δεν έχει έρθει ακόμα/);
        expect(guardUnavailable(s, '2026-12-14', PID, null)).toMatch(/^Δεν έχει έρθει ακόμα/);
        expect(leavingBlock(s, ARR, PID)).toBeNull();
        expect(ruleBlock(s, ARR, PID)).toBeNull();
        expect(leavingBlock(s, '2026-12-14', PID + 1)).toBeNull();
      });
      it('η συμπλήρωση κάθε μέρας δεν τον βάζει πριν έρθει', () => {
        const got = daysOf(arriving(unit), TODAY, '2026-12-20', PID);
        expect(got.filter(d => d < ARR)).toEqual([]);
        expect(got.some(d => d >= ARR)).toBe(true);
      });
    });
  }
  it('γύρισε από κίνηση: το inOn είναι η επιστροφή, οι μέρες πριν από τη διαγραφή δεν μπλοκάρονται', () => {
    let s = arriving(true);
    s = { ...s, people: s.people.map(p => (p.id === PID ? { ...p, moves: [{ id: 'm1', dir: 'out' as const, why: 'ΑΠΟΣΠΑΣΗ', on: '2026-11-01', done: true }] } : p)) };
    expect(leavingBlock(s, '2026-10-20', PID)).toBeNull();
  });
});
