// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// Ανάπαυση «Καμία» και ΣΚ (έλεγχος δικαιοσύνης 4/12, πρόβλημα 5): ο κανόνας «Όχι ΣΚ ή αργία δύο συνεχόμενες εβδομάδες» μετρά και την
// επόμενη μέρα, άρα όχι Σάββατο και Κυριακή του ίδιου ΣΚ, εκτός αν δεν φτάνουν οι υπόλοιποι (με ειδοποίηση). Μόνο ψεύτικα ονόματα.
import { describe, expect, it } from 'vitest';
import type { AppState } from '../src/shared/domain';
import { addDays } from '../src/shared/dates';
import { fillDay, ruleBlock } from '../src/shared/rules';
import { fakeState } from './fixtures';

const SAT = '2026-12-05', SUN = '2026-12-06', MON = '2026-12-07';
const withRules = (rest: number, hol = true, n = 40): AppState => { const s = fakeState(n); return { ...s, rules: { ...s.rules, restDays: rest, noConsecHol: hol } }; };
const sat = (s: AppState, pid: number): AppState => ({ ...s, guards: { [SAT]: { x: pid } } });

describe('ανάπαυση «Καμία»: όχι Σάββατο και Κυριακή μαζί', () => {
  it('ο κανόνας: Σάββατο → Κυριακή όχι· Δευτέρα (καθημερινή) ναι', () => {
    const s = sat(withRules(0), 3);
    expect(ruleBlock(s, SUN, 3)).toBe('Έκανε αργία ΣΚ 05/12');
    expect(ruleBlock(s, MON, 3)).toBeNull();
  });
  it('με τον κανόνα κλειστό ή με ανάπαυση 1 μέρα: όπως πριν', () => {
    expect(ruleBlock(sat(withRules(0, false), 3), SUN, 3)).toBeNull();
    expect(ruleBlock(sat(withRules(1), 3), SUN, 3)).toMatch(/ανάπαυση/);
  });
  it('8 εβδομάδες, 40 στρατιώτες: κανείς Σάββατο και Κυριακή του ίδιου ΣΚ', () => {
    let s = withRules(0); const pairs: string[] = [];
    for (let d = '2026-11-02'; d <= '2026-12-27'; d = addDays(d, 1)) {
      const r = fillDay(s, d); s = { ...s, guards: r.guards };
      if (new Date(d + 'T12:00:00').getDay() === 0) {
        const a = new Set(Object.values(s.guards[addDays(d, -1)] || {})); const b = Object.values(r.guards[d] || {});
        if (!r.warn.some(w => /αργία πρόσφατα/.test(w))) for (const pid of b) if (pid > 0 && a.has(pid)) pairs.push(d + ' ' + pid);
      }
    }
    expect(pairs).toEqual([]);
  });
  it('λίγοι στρατιώτες: η Κυριακή γεμίζει με ειδοποίηση', () => {
    let s = withRules(0, true, 14);
    for (const d of ['2026-12-04', SAT]) { const r = fillDay(s, d); s = { ...s, guards: r.guards }; }
    const r = fillDay(s, SUN);
    expect(r.warn.join(' | ')).toMatch(/κάνει αργία πρόσφατα/);
  });
});
