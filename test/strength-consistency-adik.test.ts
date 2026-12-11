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
import type { AppState, TypeKey } from '../src/shared/domain';

beforeAll(() => idsFrom(18090));

// Άγνοια / Λιποταξία / Αδικαιολόγητη απουσία (Michael, 17/11): absentees counted in the ΗΚΑΙ column «Αγνοούμενοι / Αδικαιολογήτως Απών».
// Every third leave or hospital stay of the random data becomes, in turn, one of the three; the screens' numbers agree with these too.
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
