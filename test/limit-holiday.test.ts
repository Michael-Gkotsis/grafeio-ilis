// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// Όριο υπηρεσιών και «Όχι ΣΚ ή αργία δύο συνεχόμενες εβδομάδες» μαζί (έλεγχος δικαιοσύνης 4/12): όταν όλοι έχουν φτάσει το όριο ΚΑΙ έκαναν
// αργία πρόσφατα, η θέση δεν μένει κενή χωρίς ειδοποίηση· μπαίνει όποιος είναι λιγότερο πάνω από το όριο, με τις δύο ειδοποιήσεις. Μόνο ψεύτικα ονόματα.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import { emptyState, blocksOf, type AppState, type Person } from '../src/shared/domain';
import { fillDay, postsOn } from '../src/shared/rules';

const SUN = '2026-11-29';
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: '2026-11-01', newId: () => 'l' + ++n }).state;
const person = (i: number): Person => ({ id: i, rank: 'ΣΤΡ', spec: 'ΠΖ', last: 'ΔΟΚΙΜΙΟΣ ' + i, first: 'Α', father: 'Π', asm: String(i), phone: '', room: 1, si: 'Ι1', post: null, role: null, essos: '', attached: false, active: true, notes: '' });
function unit(): { s: AppState; k: string } {
  let s: AppState = { ...emptyState(), people: [1, 2, 3, 4, 5].map(person) };
  s = { ...s, rules: { ...s.rules, restDays: 0, noConsecHol: true, dutyMax: 1, dutyMaxPer: 'month' }, settings: { ...s.settings, phase: 'spen' } };
  s = run(s, { t: 'setSettings', settings: { mode: 'unit' }, text: 'μονάδα' });
  for (const b of blocksOf(s.settings, 'spen')) if (b.kind !== 'ly') s = run(s, { t: 'setBlock', phase: 'spen', id: b.id, patch: { hidden: true } });
  s = run(s, { t: 'addBlock', phase: 'spen', name: 'ΠΥΛΗ', kind: 'other', armed: false, n: 1, per: 1, hrs: '08:00 → 20:00' });
  s = { ...s, settings: { ...s.settings, fixed: { ly: 4, dy: 5 } } };
  const k = postsOn(s.settings, SUN).find(x => x.label.startsWith('ΠΥΛΗ'))!.k;
  // Λ/Υ-Δ/Υ μόνιμοι (4, 5)· οι 1-3 έχουν 1 υπηρεσία τον Νοέμβριο (όριο 1) και αργία κοντά στην Κυριακή 29/11
  s = { ...s, guards: { '2026-11-21': { [k]: 2 }, '2026-11-22': { [k]: 3 }, '2026-11-28': { [k]: 1 } } };
  return { s, k };
}

describe('όριο και αργία πρόσφατα μαζί', () => {
  it('η θέση γεμίζει με τις δύο ειδοποιήσεις', () => {
    const { s, k } = unit();
    const r = fillDay(s, SUN);
    expect(r.guards[SUN]?.[k]).toBeTruthy();
    const w = r.warn.join(' | ');
    expect(w).toMatch(/πάνω από το όριο υπηρεσιών/);
    expect(w).toMatch(/κάνει αργία πρόσφατα/);
  });
});
