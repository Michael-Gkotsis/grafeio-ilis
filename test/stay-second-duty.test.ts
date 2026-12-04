// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// «Ίδια άτομα» και 2η υπηρεσία την ίδια μέρα (μονάδα, έλεγχος δικαιοσύνης 4/12, πρόβλημα 2): όποιος κρατά θέση ομάδας που συνεχίζει
// την επόμενη μέρα δεν παίρνει 2η υπηρεσία όσο υπάρχει άλλος· αν δεν υπάρχει, την παίρνει με ειδοποίηση. Μόνο ψεύτικα ονόματα.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import { emptyState, blocksOf, type AppState, type Person } from '../src/shared/domain';
import { addDays } from '../src/shared/dates';
import { fillDay, postsOn } from '../src/shared/rules';

const T = '2026-12-07';
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: T, newId: () => 'q' + ++n }).state;
const person = (i: number): Person => ({ id: i, rank: 'ΣΤΡ', spec: 'ΠΖ', last: 'ΔΟΚΙΜΙΟΣ ' + i, first: 'Α', father: 'Π', asm: String(i), phone: '', room: 1, si: 'Ι1', post: null, role: null, essos: '', attached: false, active: true, notes: '' });
// Λ/Υ-Δ/Υ μόνιμοι (4, 5), «ΘΑΛ» με ίδια άτομα 3 μέρες, άλλες υπηρεσίες όπως δίνονται· ο 3 σε άδεια την 1η μέρα
function unit(start: string, others: { name: string; hrs: string }[], thLast = false): { s: AppState; th: string } {
  let s: AppState = { ...emptyState(), people: [1, 2, 3, 4, 5].map(person) };
  s = { ...s, rules: { ...s.rules, restDays: 1 }, settings: { ...s.settings, phase: 'spen' } };
  s = run(s, { t: 'setSettings', settings: { mode: 'unit' }, text: 'μονάδα' });
  for (const b of blocksOf(s.settings, 'spen')) if (b.kind !== 'ly') s = run(s, { t: 'setBlock', phase: 'spen', id: b.id, patch: { hidden: true } });
  if (!thLast) s = run(s, { t: 'addBlock', phase: 'spen', name: 'ΘΑΛ', kind: 'other', armed: false, n: 1, per: 1, hrs: '08:00 → 12:00' });
  for (const o of others) s = run(s, { t: 'addBlock', phase: 'spen', name: o.name, kind: 'other', armed: false, n: 1, per: 1, hrs: o.hrs });
  if (thLast) s = run(s, { t: 'addBlock', phase: 'spen', name: 'ΘΑΛ', kind: 'other', armed: false, n: 1, per: 1, hrs: '08:00 → 12:00' });
  const th = blocksOf(s.settings, 'spen').find(b => b.name === 'ΘΑΛ')!.id;
  s = run(s, { t: 'editBlock', phase: 'spen', id: th, name: '', hrs: {}, stay: { days: 3, from: start } });
  s = { ...s, settings: { ...s.settings, fixed: { ly: 4, dy: 5 } } };
  s = { ...s, statuses: [{ id: 'L', pid: 3, type: 'LEAVE', kind: 'Κανονική', from: start, to: start } as never] };
  return { s, th };
}
const holders = (s: AppState, d: string, th: string) => {
  const ps = postsOn(s.settings, d); const g = s.guards[d] || {};
  return { team: g[ps.find(x => x.block === th)!.k], rest: ps.filter(x => x.block !== th && x.kind !== 'ly').map(x => g[x.k]) };
};

describe('«Ίδια άτομα»: 2η υπηρεσία την 1η μέρα', () => {
  it('υπάρχει άλλος: η ομάδα δεν παίρνει 2η υπηρεσία (σε κάθε σειρά δικαιοσύνης)', () => {
    for (let i = 0; i < 12; i++) {
      const d = addDays(T, i * 3);
      const { s, th } = unit(d, [{ name: 'ΚΕΠΙΚ', hrs: '08:00 → 12:00' }, { name: 'ΠΥΛΗ', hrs: '18:00 → 22:00' }]);
      const r = fillDay(s, d); const h = holders({ ...s, guards: r.guards }, d, th);
      expect(h.team, d).toBeTruthy();
      expect(h.rest.filter(Boolean).length, d).toBe(2);
      expect(h.rest.includes(h.team), d + ': η ομάδα πήρε και 2η υπηρεσία').toBe(false);
    }
  });
  it('δεν υπάρχει άλλος: την παίρνει, με ειδοποίηση', () => {
    // δύο θέσεις ΠΥΛΗ με τις ίδιες ώρες: μόνο ο ΘΑΛ (08-12) χωρά στη 2η
    const { s, th } = unit(T, [{ name: 'ΠΥΛΗ', hrs: '18:00 → 22:00' }, { name: 'ΠΥΛΗ Β', hrs: '18:00 → 22:00' }]);
    const r = fillDay(s, T); const h = holders({ ...s, guards: r.guards }, T, th);
    expect(h.rest.includes(h.team)).toBe(true);
    expect(r.warn.join(' | ')).toMatch(/\(ΠΥΛΗ Β\): είναι στην ομάδα «Ίδια άτομα» .+ και αύριο \(δεν υπήρχε άλλος\)/);
  });
  it('δεν υπάρχει άλλος και η 2η υπηρεσία είναι η ίδια η θέση της ομάδας: ειδοποίηση', () => {
    // η ΘΑΛ γεμίζει τελευταία: οι δύο ελεύθεροι έχουν ήδη τις ΠΥΛΗ και ένας τους παίρνει και τη ΘΑΛ (ομάδα 3 ημερών)
    const { s, th } = unit(T, [{ name: 'ΠΥΛΗ', hrs: '18:00 → 22:00' }, { name: 'ΠΥΛΗ Β', hrs: '18:00 → 22:00' }], true);
    const r = fillDay(s, T); const h = holders({ ...s, guards: r.guards }, T, th);
    expect(h.team).toBeTruthy();
    expect(h.rest.includes(h.team)).toBe(true);
    expect(r.warn.join(' | ')).toMatch(/\(ΘΑΛ\): είναι στην ομάδα «Ίδια άτομα» .+ και αύριο \(δεν υπήρχε άλλος\)/);
  });
  it('η τελευταία μέρα της περιόδου: η 2η υπηρεσία επιτρέπεται χωρίς ειδοποίηση', () => {
    const { s, th } = unit(addDays(T, -2), [{ name: 'ΠΥΛΗ', hrs: '18:00 → 22:00' }, { name: 'ΠΥΛΗ Β', hrs: '18:00 → 22:00' }]);
    const t = { ...s, statuses: [{ id: 'L', pid: 3, type: 'LEAVE', kind: 'Κανονική', from: T, to: T } as never] };
    const r = fillDay(t, T); void th;
    expect(r.warn.join(' | ')).not.toMatch(/ομάδα «Ίδια άτομα»/);
  });
});
