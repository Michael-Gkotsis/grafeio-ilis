// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// The «δυνάμεις» (strength counts) agree with each other (Michael, 2/11: "they don't need to show the same… but they must be
// consistent with each other"). Each screen counts at its own moment (Σήμερα/Δύναμη: now; ΗΚΑΙ: 08:00; the Excel ΔΥΝΑΜΗ: the
// out time), but at the same moment they say the same, each person once. Random repeatable two weeks (outs-gen), many hours of
// the day. Only fake names.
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

// The user's own ΗΚΑΙ columns (Michael, 17/11): «Απομόνωση» and «Εκτός ΕΣΣΟ» (absent), «Αποστολή» (κωλυόμενοι). The room guards of table α΄ in «Εκτός ΕΣΣΟ»
// (duty outside the camp), of β΄ in «Αποστολή» (κωλυόμενοι inside), one own leave type in each, and the κωλυόμενοι with a deduction in one of the two.
// Σήμερα, Δύναμη and ΗΚΑΙ agree: absent in the ΗΚΑΙ (with the own columns) = absent in Δύναμη, κωλυόμενοι in «Αποστολή» = κωλυόμενοι in Δύναμη.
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
