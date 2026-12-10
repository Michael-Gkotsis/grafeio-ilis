// biome-ignore-all format: dense test, as the other ported duty tests
// Προσομοίωση υπηρεσιών (duty-sim): Ν στρατιώτες, μήνες αυτόματης συμπλήρωσης μέρα με τη μέρα, όπως ο λοχίας. Ελέγχει τις αναλλοίωτες
// (κανένας σε δύο θέσεις, κανένας κανόνας δεν παραβαίνεται σιωπηλά, καμία κενή θέση που γέμιζε) και ότι το μοίρασμα μένει δίκαιο:
// στην ήσυχη προσομοίωση (ίδιοι στρατιώτες, χωρίς άδειες) οι διαφορές είναι μικρές· στη φορτωμένη (άδειες, ιατρικά, Σ.Ι., πόστα, νέοι,
// όσοι φεύγουν, θέσεις με το χέρι) όλοι παίρνουν περίπου όσα τους αναλογούν. Μόνο φανταστικά ονόματα.
// One part of the duty-fuzz*.test.ts files (split so the parts run in parallel; same simulations and checks; the
// shared checks are in duty-fuzz-shared.ts). duty-sim numbers new services with one counter per module: idsFrom starts
// it where the single file had it before this part, so every simulation is the same as before the split.
import { beforeAll, describe, it, expect } from 'vitest';
import { BUSY, QUIET, cleanIds, idsFrom, range, shareRatio, stats } from './duty-sim';
import { BUSY_CASES, BUSY_TITLE, busyCase, invariants, sim, type Opts } from './duty-fuzz-shared';

beforeAll(() => idsFrom(12));

describe(BUSY_TITLE, () => {
  for (const [name, o] of BUSY_CASES.slice(7)) busyCase(name, o);

  it('ήσυχη, 80 άτομα, 5 άοπλοι: ανοιχτό = κανένας ένοπλος στα μαγειρεία με ελεύθερο άοπλο· κλειστό = συμβαίνει (ο διακόπτης κάνει διαφορά)', () => {
    const on = sim({ seed: 1, n: 80, days: 30, phase: 'sven', noise: { ...QUIET, si: 0.12 }, rules: { strictUnarmed: true } }); invariants(on);
    const off = sim({ seed: 1, n: 80, days: 30, phase: 'sven', noise: { ...QUIET, si: 0.12 } }); invariants(off);
    expect(on.strictMiss).toEqual([]);
    expect(off.strictMiss.length).toBeGreaterThan(30);
  });

  it('οι νέοι από τον μέσο όρο (newAvg) παίρνουν επίσης περίπου όσα τους αναλογούν', () => {
    const m = sim({ seed: 3, n: 160, days: 91, phase: 'sven', noise: BUSY, rules: { strictUnarmed: true, newAvg: true } }); invariants(m);
    const nw = shareRatio(m, p => m.joined.has(p.id));
    expect(nw.n).toBeGreaterThanOrEqual(5);
    expect(nw.ratio).toBeGreaterThanOrEqual(0.85); expect(nw.ratio).toBeLessThanOrEqual(1.15);
  });

  it('χωρίς Αυστηρά Άοπλοι, με αλλαγή εντύπου στη μέση, αργίες και πολλά ιατρικά: οι κανόνες ισχύουν', () => {
    const m = sim({ seed: 4, n: 100, days: 91, phase: 'sven', noise: BUSY, switchAt: 40, hols: ['2026-11-13', '2026-12-04'], custom: true }); invariants(m);
  });

  it('κανένας με πόστο δεν μπαίνει μόνος του σε Λ/Υ-Δ/Υ ούτε αλλού', () => {
    const m = sim({ seed: 5, n: 80, days: 91, phase: 'sven', noise: { ...BUSY, post: 0.1, manual: 0 } }); invariants(m);
    const posted = new Set(m.s.people.filter(p => p.post).map(p => p.id));
    expect(posted.size).toBeGreaterThan(3);
    const fixed = new Set(Object.values(m.s.settings.fixed || {}));
    for (const d of m.days) for (const [k, pid] of Object.entries(m.s.guards[d] || {})) if (posted.has(pid) && !m.manual.has(d + '|' + k)) expect(fixed.has(pid) && (k === 'ly' || k === 'dy')).toBe(true);
  });

  it('ίδιο αποτέλεσμα με τον ίδιο σπόρο (επαναλήψιμο)', () => {
    const o: Opts = { seed: 6, n: 40, days: 30, phase: 'spen', noise: BUSY, rules: { strictUnarmed: true } };
    expect(sim(o).s.guards).toEqual(sim(o).s.guards);
  });

  it('ήσυχη με λίγα πόστα και Σ.Ι.: όσοι δεν έχουν τίποτα απ\' αυτά παίρνουν κοντά (160 άτομα, 3 μήνες)', () => {
    const m = sim({ seed: 7, n: 160, days: 91, phase: 'sven', noise: { ...QUIET, post: 0.03, si: 0.1 }, rules: { strictUnarmed: true } }); invariants(m);
    const ids = cleanIds(m); expect(ids.length).toBeGreaterThan(100);
    const st = stats(m); const tot = ids.map(id => st.get(id)?.total || 0);
    expect(range(tot)).toBeLessThanOrEqual(4);
  });
});
