// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// Κενή θέση (έλεγχος δικαιοσύνης 4/12, ερώτηση: Michael διάλεξε «κράτα τη σειρά, πες γιατί έμεινε κενή»): όταν μόνο 1-2 μπορούσαν να μπουν
// και έχουν ήδη άλλη θέση, η συμπλήρωση το λέει με το όνομα. Μόνο ψεύτικα ονόματα.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import { emptyState, blocksOf, type AppState, type Person } from '../src/shared/domain';
import { fillDay } from '../src/shared/rules';
import { fakeState } from './fixtures';

const T = '2026-12-07';
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: T, newId: () => 'e' + ++n }).state;
const person = (i: number, si: string): Person => ({ id: i, rank: 'ΣΤΡ', spec: 'ΠΖ', last: 'ΔΟΚΙΜΙΟΣ ' + i, first: 'Α', father: 'Π', asm: String(i), phone: '', room: 1, si, post: null, role: null, essos: '', attached: false, active: true, notes: '' });

describe('κενή θέση: γιατί', () => {
  it('ένας ένοπλος και ένας άοπλος για Λ/Υ, Δ/Υ, ΠΥΛΗ (ένοπλη) και ΘΑΛ', () => {
    let s: AppState = { ...emptyState(), people: [person(1, 'Ι1'), person(2, 'Ι4')] };
    s = { ...s, settings: { ...s.settings, phase: 'spen' } };
    s = run(s, { t: 'setSettings', settings: { mode: 'unit' }, text: 'μονάδα' });
    for (const b of blocksOf(s.settings, 'spen')) if (b.kind !== 'ly') s = run(s, { t: 'setBlock', phase: 'spen', id: b.id, patch: { hidden: true } });
    s = run(s, { t: 'addBlock', phase: 'spen', name: 'ΠΥΛΗ', kind: 'other', armed: true, n: 1, per: 1, hrs: '14:00 → 14:00' });
    s = run(s, { t: 'addBlock', phase: 'spen', name: 'ΘΑΛ', kind: 'other', armed: false, n: 1, per: 1, hrs: '14:00 → 14:00' });
    const r = fillDay(s, T); const w = r.warn.join(' | ');
    expect(r.empty.length).toBe(2);
    expect(w).toMatch(/ΠΥΛΗ: κενή· μόνο ο ΔΟΚΙΜΙΟΣ 1 Α\. μπορούσε να μπει και είναι ήδη (Λ\/Υ|Δ\/Υ)/);
    expect(w).toMatch(/ΘΑΛ: κενή· μόνο οι ΔΟΚΙΜΙΟΣ \d Α\., ΔΟΚΙΜΙΟΣ \d Α\. μπορούσαν να μπουν και είναι ήδη (Λ\/Υ|Δ\/Υ), (Λ\/Υ|Δ\/Υ)/);
  });
  it('μεγάλη δύναμη χωρίς κενές: καμία τέτοια γραμμή', () => {
    const r = fillDay(fakeState(40), T);
    expect(r.warn.join(' | ')).not.toMatch(/κενή·/);
  });
});
