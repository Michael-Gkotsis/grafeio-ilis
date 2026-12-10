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
import { hkMin, strengthOf } from '../src/shared/rules';
import { dayBook } from '../src/shared/outsDay';
import type { AppState } from '../src/shared/domain';

beforeAll(() => idsFrom(30648));

// Υπηρεσίες εκτός στρατοπέδου (BlockDef.hkCol, 17/11): οι θαλαμοφύλακες του α΄ πίνακα στα Φυλάκια, του β΄ στη Φύλλα πορείας, τα μαγειρεία στην Άλλη μονάδα,
// και ο Λ/Υ-Δ/Υ στην Υπηρεσία όπως πάντα. Σήμερα, Δύναμη και ΗΚΑΙ συμφωνούν και για όσους είναι απόντες λόγω υπηρεσίας.
const withOutside = (s: AppState): AppState => {
  const col: Record<string, string> = { th: 'fyl', th2: 'fp', mg: 'allh' };
  const fix = (l: AppState['settings']['blocks']) => l.map(b => (col[b.id] ? { ...b, hkCol: col[b.id] } : b));
  return { ...s, settings: { ...s.settings, blocks: fix(s.settings.blocks), blocksSpen: fix(s.settings.blocksSpen) } };
};
describe('και με υπηρεσίες εκτός στρατοπέδου (στήλη απόντων)', () => {
  for (const realistic of [true, false]) it(realistic ? 'όπως τα αφήνει η οθόνη' : 'και παρά τους κανόνες', () => {
    const errs: string[] = []; let svc = 0, b4 = 0;
    for (let seed = 1; seed <= 25; seed++) {
      const s = withOutside(genState(seed * 7919 + (realistic ? 0 : 1), realistic, 30));
      for (const d of DAYS) { errs.push(...check(s, d, true).map(e => 's' + seed + ' ' + e)); svc += strengthOf(s, d, hkMin(s.rules)).awaySvc.length; b4 += dayBook(s, d).filter(r => r.g === 'B4').length; }
    }
    expect(svc).toBeGreaterThan(40); expect(b4).toBeGreaterThan(20);   // το ΔΥΝΑΜΗ του Excel τους βάζει στο Β4
    expect(errs.slice(0, 25)).toEqual([]);
  });
});
