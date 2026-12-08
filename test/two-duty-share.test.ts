// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// Μονάδα με λίγα άτομα (έλεγχος δικαιοσύνης 4/12, πρόβλημα 3): όταν κάποιος πρέπει να πάρει 2 υπηρεσίες την ίδια μέρα, η διπλή μέρα πάει
// σε όποιον έχει τις λιγότερες και ταιριάζει, όχι πάντα σε όποιον έχει τη μία θέση που ταιριάζει στις ώρες. Μόνο ψεύτικα ονόματα.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import { emptyState, blocksOf, type AppState, type Person } from '../src/shared/domain';
import { addDays } from '../src/shared/dates';
import { fillDay, postsOn } from '../src/shared/rules';

const D = '2026-11-24';
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: '2026-10-01', newId: () => 't' + ++n }).state;
const person = (i: number): Person => ({ id: i, rank: 'ΣΤΡ', spec: 'ΠΖ', last: 'ΔΟΚΙΜΙΟΣ ' + i, first: 'Α', father: 'Π', asm: String(i), phone: '', room: 1, si: 'Ι1', post: null, role: null, essos: '', attached: false, active: true, notes: '' });
// μόνιμοι Λ/Υ-Δ/Υ (7, 8)· ΠΥΛΗ Α 14-02, ΠΥΛΗ Β 02-14, 3 ΘΑΛ, ΚΕΠΙΚ 07-15 (τελευταία) = 6 θέσεις για 5 ελεύθερους (ο 6 σε άδεια):
// μία διπλή, και στις ώρες ταιριάζουν μόνο ΚΕΠΙΚ (το επόμενο πρωί) με ΠΥΛΗ Α. Ο 1 έχει πολλές υπηρεσίες αλλά παλιές: μπαίνει πρώτος, στην ΠΥΛΗ Α
function unit(): { s: AppState; key: (label: string) => string } {
  let s: AppState = { ...emptyState(), people: [1, 2, 3, 4, 5, 6, 7, 8].map(person) };
  s = { ...s, rules: { ...s.rules, restDays: 0, noConsecHol: false }, settings: { ...s.settings, phase: 'spen' } };
  s = run(s, { t: 'setSettings', settings: { mode: 'unit' }, text: 'μονάδα' });
  for (const b of blocksOf(s.settings, 'spen')) if (b.kind !== 'ly') s = run(s, { t: 'setBlock', phase: 'spen', id: b.id, patch: { hidden: true } });
  s = run(s, { t: 'addBlock', phase: 'spen', name: 'ΠΥΛΗ Α', kind: 'other', armed: false, n: 1, per: 1, hrs: '14:00 → 02:00' });
  s = run(s, { t: 'addBlock', phase: 'spen', name: 'ΠΥΛΗ Β', kind: 'other', armed: false, n: 1, per: 1, hrs: '02:00 → 14:00' });
  s = run(s, { t: 'addBlock', phase: 'spen', name: 'ΘΑΛ', kind: 'other', armed: false, n: 1, per: 3, hrs: '14:00 → 14:00' });
  s = run(s, { t: 'addBlock', phase: 'spen', name: 'ΚΕΠΙΚ', kind: 'other', armed: false, n: 1, per: 1, hrs: '07:00 → 15:00' });
  s = { ...s, settings: { ...s.settings, fixed: { ly: 7, dy: 8 } } };
  const key = (label: string) => postsOn(s.settings, D).find(x => x.label.startsWith(label))!.k;
  const th = key('ΘΑΛ'); const guards: AppState['guards'] = {};
  for (let i = 40; i > 20; i--) guards[addDays(D, -i)] = { [th]: 1 };                              // ο 1: 20 υπηρεσίες, η τελευταία πριν από 21 μέρες
  for (let i = 11; i > 1; i--) guards[addDays(D, -i)] = { ...(guards[addDays(D, -i)] || {}), [th]: 2 + (i % 4) };   // οι 2-5: λιγότερες, πρόσφατες
  s = { ...s, guards, statuses: [{ id: 'L', pid: 6, type: 'LEAVE', kind: 'Κανονική', from: D, to: D } as never] };
  return { s, key };
}

describe('διπλές μέρες σε μονάδα με λίγα άτομα', () => {
  it('η διπλή μέρα πάει σε όποιον έχει λιγότερες, με ανταλλαγή θέσης', () => {
    const { s, key } = unit();
    const g = fillDay(s, D).guards[D];
    const a = g[key('ΠΥΛΗ Α')], k = g[key('ΚΕΠΙΚ')];
    expect(k).toBe(a);                       // η διπλή: ΠΥΛΗ Α + ΚΕΠΙΚ στον ίδιο
    expect(a).not.toBe(1);                   // όχι ο 1, που έχει τις περισσότερες
    expect(Object.values(g)).toContain(1);   // ο 1 έχει μία θέση
  });
});
