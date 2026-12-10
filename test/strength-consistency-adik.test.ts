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
import type { AppState, TypeKey } from '../src/shared/domain';

beforeAll(() => idsFrom(18090));

// Άγνοια / Λιποταξία / Αδικαιολόγητη απουσία (Michael, 17/11): απόντες που μετρούν στη στήλη «Αγνοούμενοι / Αδικαιολογήτως Απών» της ΗΚΑΙ.
// Κάθε τρίτη άδεια ή νοσοκομείο των τυχαίων δεδομένων γίνεται, με τη σειρά, μία από τις τρεις· οι αριθμοί των οθονών συμφωνούν και με αυτές.
const ADIK: TypeKey[] = ['AGN', 'LIP', 'ADK'];
const withAdik = (s: AppState): AppState => {
  let i = 0, n = 0;
  return { ...s, statuses: s.statuses.map(x => ((x.type === 'LEAVE' || x.type === 'NOS') && n++ % 3 === 0 ? { ...x, type: ADIK[i++ % 3], kind: undefined } : x)) };
};
describe('και με Άγνοια, Λιποταξία, Αδικαιολόγητη απουσία', () => {
  for (const realistic of [true, false]) it(realistic ? 'όπως τα αφήνει η οθόνη' : 'και παρά τους κανόνες', () => {
    const errs: string[] = []; let n = 0;
    for (let seed = 1; seed <= 25; seed++) {
      const s = withAdik(genState(seed * 7919 + (realistic ? 0 : 1), realistic, 30)); n += s.statuses.filter(x => ADIK.includes(x.type)).length;
      for (const d of DAYS) errs.push(...check(s, d).map(e => 's' + seed + ' ' + e));
    }
    expect(n).toBeGreaterThan(40);
    expect(errs.slice(0, 25)).toEqual([]);
  });
});
