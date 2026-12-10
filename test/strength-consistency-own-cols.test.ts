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
import { hkaiCounts, hkMin, strengthOf } from '../src/shared/rules';
import type { AppState } from '../src/shared/domain';
import type { UserLists } from '../src/shared/ranks';

beforeAll(() => idsFrom(43206));

// Δικές σου στήλες της ΗΚΑΙ (Michael, 17/11): «Απομόνωση» και «Εκτός ΕΣΣΟ» (απόντες), «Αποστολή» (κωλυόμενοι). Οι θαλαμοφύλακες του α΄ πίνακα στην «Εκτός ΕΣΣΟ»
// (υπηρεσία εκτός στρατοπέδου), του β΄ στην «Αποστολή» (κωλυόμενοι εντός), ένα δικό σου είδος άδειας σε καθεμία, και οι κωλυόμενοι με αφαίρεση σε μία από τις δύο.
// Σήμερα, Δύναμη και ΗΚΑΙ συμφωνούν: απόντες της ΗΚΑΙ (με τις δικές σου στήλες) = απόντες της Δύναμης, κωλυόμενοι στη «Αποστολή» = κωλυόμενοι της Δύναμης.
const OWNCOLS: UserLists = {
  hkCols: [{ key: 'u1', name: 'Απομόνωση', grp: 'abs' }, { key: 'u2', name: 'Αποστολή', grp: 'kol', short: 'Αποστ.' }, { key: 'u3', name: 'Εκτός ΕΣΣΟ', grp: 'abs' }],
  leaveKinds: { add: [{ name: 'Απομόνωση covid', col: 'u1' }, { name: 'Αποστολή υπηρεσίας', col: 'u2' }, { name: 'Φύλλο πορείας', col: 'fp' }, { name: 'Εκτός', col: '-' }] }
};
const LK = ['Απομόνωση covid', 'Αποστολή υπηρεσίας', 'Φύλλο πορείας', 'Εκτός'];
const withOwnCols = (s: AppState): AppState => {
  let i = 0, j = 0; const col: Record<string, string> = { th: 'u3', th2: 'u2' };
  const fix = (l: AppState['settings']['blocks']) => l.map(b => (col[b.id] ? { ...b, hkCol: col[b.id] } : b));
  return {
    ...s, settings: { ...s.settings, lists: OWNCOLS, blocks: fix(s.settings.blocks), blocksSpen: fix(s.settings.blocksSpen) },
    statuses: s.statuses.map(x => (x.type === 'LEAVE' && x.kind !== 'Ειδική' ? { ...x, kind: LK[i++ % LK.length] } : x.type === 'KOL' && x.minus ? { ...x, hkCol: j++ % 2 ? 'u2' : 'ey' } : x))
  };
};
describe('και με δικές σου στήλες της ΗΚΑΙ (απόντες και κωλυόμενοι)', () => {
  for (const realistic of [true, false]) it(realistic ? 'όπως τα αφήνει η οθόνη' : 'και παρά τους κανόνες', () => {
    const errs: string[] = []; let svc = 0, ownAbs = 0, ownKol = 0;
    for (let seed = 1; seed <= 25; seed++) {
      const s = withOwnCols(genState(seed * 7919 + (realistic ? 0 : 1), realistic, 30));
      for (const d of DAYS) {
        errs.push(...check(s, d, true).map(e => 's' + seed + ' ' + e)); svc += strengthOf(s, d, hkMin(s.rules)).awaySvc.length;
        const h = hkaiCounts(s, d); ownAbs += h.cols.u1.length + h.cols.u3.length; ownKol += h.cols.u2.length;
      }
    }
    expect(svc).toBeGreaterThan(30); expect(ownAbs).toBeGreaterThan(60); expect(ownKol).toBeGreaterThan(30);
    expect(errs.slice(0, 25)).toEqual([]);
  });
});
