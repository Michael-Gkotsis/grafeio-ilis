// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// «Ίδια άτομα» και αργία μέσα στην περίοδο (έλεγχος δικαιοσύνης 4/12, πρόβλημα 4): την 1η μέρα όποιος έκανε αργία πρόσφατα πάει πίσω
// (όπως όποιος μένει μόνο μέρος της περιόδου) και, αν μπει, η συμπλήρωση το λέει. Η ομάδα μένει ίδια μέσα στην περίοδο. Μόνο ψεύτικα ονόματα.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import { emptyState, blocksOf, type AppState, type Person } from '../src/shared/domain';
import { fillDay, isHol, postsOn } from '../src/shared/rules';
import { stayPick } from '../src/core/duty/stayPick';

const MON = '2027-01-04', WED = '2027-01-06', NY = '2027-01-01';
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: '2026-12-20', newId: () => 'h' + ++n }).state;
const person = (i: number): Person => ({ id: i, rank: 'ΣΤΡ', spec: 'ΠΖ', last: 'ΔΟΚΙΜΙΟΣ ' + i, first: 'Α', father: 'Π', asm: String(i), phone: '', room: 1, si: 'Ι1', post: null, role: null, essos: '', attached: false, active: true, notes: '' });
// Λ/Υ-Δ/Υ μόνιμοι (1, 2), μία θέση «ΘΑΛ» με ίδια άτομα 3 μέρες από Δευ 04/01· ο 3 έκανε την Παρ 01/01 (αργία)
function unit(nPeople: number): { s: AppState; k: string } {
  let s: AppState = { ...emptyState(), people: Array.from({ length: nPeople }, (_, i) => person(i + 1)) };
  s = { ...s, settings: { ...s.settings, phase: 'spen' } };
  s = run(s, { t: 'setSettings', settings: { mode: 'unit' }, text: 'μονάδα' });
  for (const b of blocksOf(s.settings, 'spen')) if (b.kind !== 'ly') s = run(s, { t: 'setBlock', phase: 'spen', id: b.id, patch: { hidden: true } });
  s = run(s, { t: 'addBlock', phase: 'spen', name: 'ΘΑΛ', kind: 'other', armed: false, n: 1, per: 1, hrs: '08:00 → 12:00' });
  const th = blocksOf(s.settings, 'spen').find(b => b.name === 'ΘΑΛ')!.id;
  s = run(s, { t: 'editBlock', phase: 'spen', id: th, name: '', hrs: {}, stay: { days: 3, from: MON } });
  s = { ...s, settings: { ...s.settings, fixed: { ly: 1, dy: 2 } } };
  const k = postsOn(s.settings, MON).find(x => x.block === th)!.k;
  return { s: { ...s, guards: { [NY]: { [k]: 3 } } }, k };
}

describe('«Ίδια άτομα»: αργία μέσα στην περίοδο', () => {
  it('οι μέρες είναι αργίες', () => { const { s } = unit(5); expect(isHol(s.settings, NY)).toBe(true); expect(isHol(s.settings, WED)).toBe(true); expect(isHol(s.settings, MON)).toBe(false); });
  it('την 1η μέρα πάει πίσω από όσους είναι ελεύθεροι χωρίς αργία πρόσφατα, με τον λόγο', () => {
    const { s, k } = unit(6);
    const { ord } = stayPick(s, MON, k);
    const i3 = ord.findIndex(o => o.pid === 3);
    expect(ord[i3].f.hol).toBe('έκανε αργία Παρ 01/01 · Τετ 06/01 είναι αργία');
    for (const o of ord.slice(i3 + 1)) expect(o.f.n === o.f.days.length && !o.f.hol, 'ο ' + o.pid + ' έπρεπε να είναι πριν από τον 3').toBe(false);
    expect(fillDay(s, MON).guards[MON][k]).not.toBe(3);
  });
  it('μόνο αυτός ελεύθερος: μπαίνει, με ειδοποίηση· την αργία κρατά τη θέση', () => {
    const { s, k } = unit(3);
    const r = fillDay(s, MON); expect(r.guards[MON][k]).toBe(3);
    expect(r.warn.join(' | ')).toMatch(/ΔΟΚΙΜΙΟΣ 3 Α\. έκανε αργία Παρ 01\/01 · Τετ 06\/01 είναι αργία/);
    let t = { ...s, guards: r.guards };
    for (const d of ['2027-01-05', WED]) { const q = fillDay(t, d); t = { ...t, guards: q.guards }; expect(q.guards[d][k], d).toBe(3); }
  });
});
