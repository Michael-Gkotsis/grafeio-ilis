// Προσομοίωση υπηρεσιών (duty-sim): Ν στρατιώτες, μήνες αυτόματης συμπλήρωσης μέρα με τη μέρα, όπως ο λοχίας. Ελέγχει τις αναλλοίωτες
// (κανένας σε δύο θέσεις, κανένας κανόνας δεν παραβαίνεται σιωπηλά, καμία κενή θέση που γέμιζε) και ότι το μοίρασμα μένει δίκαιο:
// στην ήσυχη προσομοίωση (ίδιοι στρατιώτες, χωρίς άδειες) οι διαφορές είναι μικρές· στη φορτωμένη (άδειες, ιατρικά, Σ.Ι., πόστα, νέοι,
// όσοι φεύγουν, θέσεις με το χέρι) όλοι παίρνουν περίπου όσα τους αναλογούν. Μόνο φανταστικά ονόματα.
// One part of the duty-fuzz*.test.ts files (split so the parts run in parallel; same simulations and checks; the
// shared checks are in duty-fuzz-shared.ts). duty-sim numbers new services with one counter per module: this part
// comes first, so it starts as the single file did.
import { describe, it, expect } from 'vitest';
import { QUIET } from './duty-sim';
import { allIds, empties, invariants, sim, spread, type Opts } from './duty-fuzz-shared';
import { isHol } from '../src/shared/rules';
import type { Rules } from '../src/shared/domain';

describe('ήσυχη προσομοίωση: ίδιοι στρατιώτες, χωρίς άδειες', () => {
  // μέγιστη διαφορά ανάμεσα στον πρώτο και τον τελευταίο: σύνολο ≤ 2, αργίες ≤ 1, νύχτα και Λ/Υ-Δ/Υ λίγες (main: 3-17 και 2-27)
  const CASES: [string, Opts, { night: number; ly: number }][] = [
    ['60 άτομα ΣΒΕΝ, 6 μήνες', { seed: 1, n: 60, days: 182, phase: 'sven', noise: QUIET }, { night: 6, ly: 3 }],
    ['80 άτομα ΣΠΕΝ, 6 μήνες', { seed: 1, n: 80, days: 182, phase: 'spen', noise: QUIET }, { night: 6, ly: 3 }],
    ['160 άτομα ΣΒΕΝ, 3 μήνες', { seed: 1, n: 160, days: 91, phase: 'sven', noise: QUIET }, { night: 5, ly: 3 }],
    ['60 άτομα ΣΒΕΝ με δικές σου υπηρεσίες και Αυστηρά Άοπλοι', { seed: 1, n: 60, days: 91, phase: 'sven', noise: QUIET, custom: true, rules: { strictUnarmed: true } }, { night: 5, ly: 3 }],
    ['100 άτομα ΣΠΕΝ με δικές σου υπηρεσίες', { seed: 1, n: 100, days: 91, phase: 'spen', noise: QUIET, custom: true }, { night: 6, ly: 3 }]
  ];
  for (const [name, o, lim] of CASES) it(name, () => {
    const m = sim(o); invariants(m);
    const sp = spread(m, allIds(m));
    expect(sp.total).toBeLessThanOrEqual(2);
    expect(sp.hol).toBeLessThanOrEqual(1);
    expect(sp.night).toBeLessThanOrEqual(lim.night);
    expect(sp.ly).toBeLessThanOrEqual(lim.ly);
    expect(empties(m)).toBe(0);
  });

  it('20 άτομα (λιγότεροι από τις θέσεις): ισχύουν οι κανόνες, οι θέσεις που περισσεύουν μένουν κενές, και οι αργίες γεμίζουν με ειδοποίηση', () => {
    const m = sim({ seed: 1, n: 20, days: 91, phase: 'sven', noise: QUIET }); invariants(m);
    expect(empties(m)).toBeGreaterThan(0);
    expect(m.soft.size).toBeGreaterThan(0);
    for (const k of m.soft) expect(isHol(m.s.settings, k.slice(0, 10))).toBe(true);
    expect(m.log.flatMap(l => l.warn).some(t => /^\d\d\/\d\d: μπήκ(αν \d+ που είχαν|ε 1 που είχε) κάνει αργία πρόσφατα \(δεν έφταναν οι υπόλοιποι\)$/.test(t))).toBe(true);
  });

  it('χωρίς τον κανόνα «όχι αργία δύο συνεχόμενες εβδομάδες» δεν υπάρχει ειδοποίηση ούτε εξαίρεση', () => {
    const rules: Partial<Rules> = { noConsecHol: false };
    const m = sim({ seed: 1, n: 60, days: 91, phase: 'sven', noise: QUIET, rules }); invariants(m);
    expect(m.soft.size).toBe(0);
    expect(m.log.flatMap(l => l.warn).filter(t => /αργία πρόσφατα/.test(t))).toEqual([]);
  });
});
