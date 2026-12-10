// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// Οι «δυνάμεις» να συμφωνούν μεταξύ τους (Michael, 2/11: «δεν χρειάζεται να δείχνουν τα ίδια… αλλά να είναι consistent μεταξύ τους»).
// Κάθε οθόνη μετρά στη δική της στιγμή (Σήμερα/Δύναμη: τώρα· ΗΚΑΙ: 08:00· ΔΥΝΑΜΗ του Excel: η ώρα εξόδου), αλλά στην ίδια στιγμή
// λένε το ίδιο, κάθε άτομο μία φορά. Τυχαίες επαναλήψιμες δύο εβδομάδες (outs-gen), πολλές ώρες της μέρας. Μόνο ψεύτικα ονόματα.
// One case of the strength-consistency*.test.ts files (one file per case, so the cases run in parallel; same seeds,
// days and checks). outs-gen numbers what it generates with one counter per module: idsFrom starts it where the single
// file had it before this case, so every generated state is the same as before the split.
import { beforeAll, describe, it, expect } from 'vitest';
import { genState, DAYS, idsFrom } from './outs-gen';
import { check } from './strength-check';
import type { AppState } from '../src/shared/domain';
import type { UserLists } from '../src/shared/ranks';

beforeAll(() => idsFrom(5532));

// Δικά σου είδη άδειας (Michael, 3/11): απών με στήλη (Φ.Πορ.), κωλυόμενος με στήλη (Κίν.), παρών «Πουθενά» χωρίς και με υπηρεσίες/έξοδο.
// Οι Κανονικές και οι ΑΜΔ των τυχαίων δεδομένων γίνονται, με τη σειρά, τα δικά σου είδη· οι αριθμοί των οθονών συμφωνούν και με αυτά.
const OWN: UserLists = { leaveKinds: { add: [{ name: 'Φύλλο πορείας', col: 'fp' }, { name: 'Υπηρεσιακό', col: 'kin' }, { name: 'Εκτός', col: '-' }, { name: 'Εκτός2', col: '-', duty: true, out: true }, { name: 'Απών-εφαρμογή', col: '-a' }] } };
const KINDS = ['Φύλλο πορείας', 'Υπηρεσιακό', 'Εκτός', 'Εκτός2', 'Απών-εφαρμογή'];
const withOwn = (s: AppState): AppState => {
  let i = 0;
  return { ...s, settings: { ...s.settings, lists: OWN }, statuses: s.statuses.map(x => (x.type === 'LEAVE' && x.kind !== 'Ειδική' ? { ...x, kind: KINDS[i++ % KINDS.length] } : x)) };
};
describe('και με δικά σου είδη άδειας (απών, κωλυόμενος, παρών)', () => {
  for (const realistic of [true, false]) it(realistic ? 'όπως τα αφήνει η οθόνη' : 'και παρά τους κανόνες', () => {
    const errs: string[] = []; let own = 0;
    for (let seed = 1; seed <= 25; seed++) {
      const s = withOwn(genState(seed * 7919 + (realistic ? 0 : 1), realistic, 30)); own += s.statuses.filter(x => KINDS.includes(x.kind || '')).length;
      for (const d of DAYS) errs.push(...check(s, d).map(e => 's' + seed + ' ' + e));
    }
    expect(own).toBeGreaterThan(60);
    expect(errs.slice(0, 25)).toEqual([]);
  });
});
