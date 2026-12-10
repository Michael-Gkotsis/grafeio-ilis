// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// Οι «δυνάμεις» να συμφωνούν μεταξύ τους (Michael, 2/11: «δεν χρειάζεται να δείχνουν τα ίδια… αλλά να είναι consistent μεταξύ τους»).
// Κάθε οθόνη μετρά στη δική της στιγμή (Σήμερα/Δύναμη: τώρα· ΗΚΑΙ: 08:00· ΔΥΝΑΜΗ του Excel: η ώρα εξόδου), αλλά στην ίδια στιγμή
// λένε το ίδιο, κάθε άτομο μία φορά. Τυχαίες επαναλήψιμες δύο εβδομάδες (outs-gen), πολλές ώρες της μέρας. Μόνο ψεύτικα ονόματα.
// The first case of the strength-consistency*.test.ts files (one file per case, so the cases run in parallel; same
// seeds, days and checks): -own-leave, -adik, -outside, -own-cols hold the others.
import { describe, it, expect } from 'vitest';
import { genState, DAYS } from './outs-gen';
import { check } from './strength-check';


describe('Σήμερα, Δύναμη, ΗΚΑΙ και ΔΥΝΑΜΗ συμφωνούν μεταξύ τους', () => {
  for (const realistic of [true, false]) it(realistic ? 'όπως τα αφήνει η οθόνη' : 'και παρά τους κανόνες', () => {
    const errs: string[] = [];
    for (let seed = 1; seed <= 25; seed++) { const s = genState(seed * 7919 + (realistic ? 0 : 1), realistic); for (const d of DAYS) errs.push(...check(s, d).map(e => 's' + seed + ' ' + e)); }
    expect(errs.slice(0, 25)).toEqual([]);
  });
});
