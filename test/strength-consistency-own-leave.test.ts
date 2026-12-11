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
import type { AppState } from '../src/shared/domain';
import type { UserLists } from '../src/shared/ranks';

beforeAll(() => idsFrom(5532));

// The user's own leave types (Michael, 3/11): absent with a column (Φ.Πορ.), κωλυόμενος with a column (Κίν.), present «Πουθενά» without and with duties/out.
// The Κανονικές and the ΑΜΔ of the random data become, in turn, the own types; the screens' numbers agree with these too.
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
