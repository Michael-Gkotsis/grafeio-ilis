// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// Μονάδα με λίγα άτομα (έλεγχος δικαιοσύνης 4/12, πρόβλημα 3, Michael: «Μία υπηρεσία χωρίς ανάπαυση»): όποιος έχει 3+ υπηρεσίες λιγότερες
// από τον κάτοχο μιας θέσης και τον κρατά έξω μόνο η ανάπαυση, παίρνει τη θέση με ειδοποίηση· ο κάτοχος πάει σε κενή θέση. Μόνο ψεύτικα ονόματα.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import { emptyState, blocksOf, type AppState, type Person } from '../src/shared/domain';
import { addDays } from '../src/shared/dates';
import { fillDay, postsOn } from '../src/shared/rules';

const D = '2026-11-25';
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: '2026-10-01', newId: () => 'r' + ++n }).state;
const person = (i: number): Person => ({ id: i, rank: 'ΣΤΡ', spec: 'ΠΖ', last: 'ΔΟΚΙΜΙΟΣ ' + i, first: 'Α', father: 'Π', asm: String(i), phone: '', room: 1, si: 'Ι1', post: null, role: null, essos: '', attached: false, active: true, notes: '' });
// μόνιμοι Λ/Υ-Δ/Υ (4, 5)· ΠΥΛΗ Α και Β 08-12, ΚΕΠΙΚ 16-20· οι 2 και 3 είχαν υπηρεσία χθες: σήμερα μόνο ο 1 χωρίς ανάπαυση, με 2 υπηρεσίες
function unit(oneHas: number): { s: AppState; keys: string[] } {
  let s: AppState = { ...emptyState(), people: [1, 2, 3, 4, 5].map(person) };
  s = { ...s, rules: { ...s.rules, restDays: 1, noConsecHol: false }, settings: { ...s.settings, phase: 'spen' } };
  s = run(s, { t: 'setSettings', settings: { mode: 'unit' }, text: 'μονάδα' });
  for (const b of blocksOf(s.settings, 'spen')) if (b.kind !== 'ly') s = run(s, { t: 'setBlock', phase: 'spen', id: b.id, patch: { hidden: true } });
  for (const [name, hrs] of [['ΠΥΛΗ Α', '08:00 → 12:00'], ['ΠΥΛΗ Β', '08:00 → 12:00'], ['ΚΕΠΙΚ', '16:00 → 20:00']]) s = run(s, { t: 'addBlock', phase: 'spen', name, kind: 'other', armed: false, n: 1, per: 1, hrs });
  s = { ...s, settings: { ...s.settings, fixed: { ly: 4, dy: 5 } } };
  const keys = ['ΠΥΛΗ Α', 'ΠΥΛΗ Β', 'ΚΕΠΙΚ'].map(l => postsOn(s.settings, D).find(x => x.label.startsWith(l))!.k);
  const guards: AppState['guards'] = {};
  for (let i = 0; i < oneHas; i++) guards[addDays(D, -40 + 2 * i)] = { [keys[2]]: 1 };
  guards[addDays(D, -1)] = { [keys[0]]: 2, [keys[1]]: 3 };
  return { s: { ...s, guards }, keys };
}

describe('μονάδα με λίγα άτομα: μία υπηρεσία χωρίς ανάπαυση για ισορροπία', () => {
  it('όποιος έχει πολύ λιγότερες παίρνει θέση χωρίς ανάπαυση, με ειδοποίηση· ο κάτοχος πάει σε κενή θέση', () => {
    const { s, keys } = unit(15);
    const r = fillDay(s, D); const g = r.guards[D];
    const who = keys.map(k => g[k]).filter(Boolean);
    expect(who).toContain(1);
    expect(who.some(p => p === 2 || p === 3)).toBe(true);
    expect(r.warn.join(' | ')).toMatch(/ΔΟΚΙΜΙΟΣ [23].*: χωρίς ανάπαυση \(υπηρεσία και 24\/11\), γιατί είχε \d+ λιγότερες υπηρεσίες από ΔΟΚΙΜΙΟΣ 1/);
  });
  it('διαφορά κάτω από 3: η ανάπαυση μένει, χωρίς ειδοποίηση', () => {
    const { s, keys } = unit(2);
    const r = fillDay(s, D); const g = r.guards[D];
    expect(keys.map(k => g[k]).filter(Boolean)).toEqual([1, 1]);
    expect(r.warn.join(' | ')).not.toMatch(/χωρίς ανάπαυση/);
  });
});
