// biome-ignore-all format: dense test, as the other ported duty tests
// Duty simulation (duty-sim): N soldiers, months of autofill day by day, as the sergeant does it. Checks the invariants
// (nobody in two seats, no rule broken silently, no empty seat that could be filled) and that the sharing stays fair:
// in the quiet simulation (same soldiers, no leaves) the differences are small; in the busy one (leaves, medical, Σ.Ι., posts,
// newcomers, people leaving, seats set by hand) everyone gets about their share. Only made-up names.
// The shared part of the duty-fuzz*.test.ts files: the checks of every simulation and the cases of «φορτωμένη προσομοίωση»,
// whose files (duty-fuzz-busy-1/-2) each run some of them. Not a test file itself.
import { it, expect } from 'vitest';
import { BUSY, range, restViol, shareRatio, simulate, type Sim } from './duty-sim';
import { isHol, postBy } from '../src/shared/rules';
import type { Person } from '../src/shared/domain';

export type Opts = Parameters<typeof simulate>[0];
export const sim = (o: Opts) => simulate(o);
// shared checks of every simulation
export function invariants(m: Sim) {
  expect(m.viol).toEqual([]);          // double seat, a rule broken, unarmed on a sentry post, a post holder on Λ/Υ-Δ/Υ, an empty seat that could be filled
  expect(restViol(m)).toEqual([]);     // rest, and a holiday after a holiday (except the seats with a warning)
}
// counts per person: total, holidays, «νύχτα» (night: 3rd + 4th shift), Λ/Υ-Δ/Υ
export function spread(m: Sim, ids: number[]) {
  const per = new Map(ids.map(id => [id, { all: 0, hol: 0, night: 0, ly: 0 }]));
  for (const d of m.days) for (const [k, pid] of Object.entries(m.s.guards[d] || {})) {
    const x = per.get(pid); if (!x) continue; const post = postBy(m.s, k)!;
    x.all++; if (isHol(m.s.settings, d)) x.hol++; if (post.rot === 2 || post.rot === 3) x.night++; if (post.kind === 'ly') x.ly++;
  }
  const r = (f: 'all' | 'hol' | 'night' | 'ly') => range([...per.values()].map(x => x[f]));
  return { total: r('all'), hol: r('hol'), night: r('night'), ly: r('ly') };
}
export const empties = (m: Sim) => m.log.reduce((a, l) => a + l.empty.length, 0);
export const allIds = (m: Sim) => m.s.people.map(p => p.id);

/** The title of the describe «φορτωμένη προσομοίωση», the same in both of its files. */
export const BUSY_TITLE = 'φορτωμένη προσομοίωση: άδειες, ιατρικά, Σ.Ι., πόστα, νέοι, όσοι φεύγουν, χειροκίνητες θέσεις, μόνιμοι Λ/Υ-Δ/Υ';
const unarmed = (p: Person) => (p.si === 'Ι3 ΧΩΡΙΣ ΟΠΛΟ' || p.si === 'Ι4');
const plain = (m: Sim) => (p: Person) => !unarmed(p) && !m.joined.has(p.id) && !m.left.has(p.id) && !p.offDays && !p.skips && !m.s.caps[p.id] && !p.post;
// With «Αυστηρά Άοπλοι» (Michael, 3/11): every free unarmed soldier goes first into the seats of the rota, so Ι3 without a weapon
// and Ι4 do more duties (always with rest). The others get about their share, and no armed soldier gets kitchen duty or the
// 2nd-3rd/1st-4th shift while an unarmed one is free. Off: the unarmed also get about their share.
/** The cases of «φορτωμένη προσομοίωση» [name, options], in the order of the single file. */
export const BUSY_CASES: [string, Opts][] = [
  ['160 άτομα ΣΒΕΝ, Αυστηρά Άοπλοι, σπόρος 1', { seed: 1, n: 160, days: 91, phase: 'sven', rules: { strictUnarmed: true } }],
  ['160 άτομα ΣΒΕΝ, Αυστηρά Άοπλοι, σπόρος 2', { seed: 2, n: 160, days: 91, phase: 'sven', rules: { strictUnarmed: true } }],
  ['160 άτομα ΣΠΕΝ, Αυστηρά Άοπλοι', { seed: 1, n: 160, days: 91, phase: 'spen', rules: { strictUnarmed: true } }],
  ['100 άτομα ΣΒΕΝ με δικές σου υπηρεσίες, Αυστηρά Άοπλοι', { seed: 1, n: 100, days: 91, phase: 'sven', custom: true, rules: { strictUnarmed: true } }],
  ['60 άτομα ΣΒΕΝ, Αυστηρά Άοπλοι (λίγοι για τις θέσεις)', { seed: 1, n: 60, days: 91, phase: 'sven', rules: { strictUnarmed: true } }],
  ['80 άτομα ΣΠΕΝ, Αυστηρά Άοπλοι, 30 μέρες', { seed: 1, n: 80, days: 30, phase: 'spen', rules: { strictUnarmed: true } }],
  ['160 άτομα ΣΒΕΝ, χωρίς Αυστηρά Άοπλοι', { seed: 1, n: 160, days: 91, phase: 'sven' }],
  ['160 άτομα ΣΠΕΝ, χωρίς Αυστηρά Άοπλοι', { seed: 1, n: 160, days: 91, phase: 'spen' }]
];
/** One case of «φορτωμένη προσομοίωση»: the simulation and its checks. */
export function busyCase(name: string, o: Opts): void {
  it(name, () => {
    const m = sim({ noise: BUSY, ...o }); invariants(m);
    const strict = !!o.rules?.strictUnarmed;
    const u = shareRatio(m, p => unarmed(p) && !p.offDays && !p.skips && !m.s.caps[p.id] && !p.post), a = shareRatio(m, plain(m)), nw = shareRatio(m, p => m.joined.has(p.id));
    expect(u.n).toBeGreaterThanOrEqual(3);
    if (strict) {
      // the unarmed 1.6 to 4.2 times their share (the fewer they are, the more each does); the armed fewer because of that (0.64 to 0.95)
      expect(m.strictMiss).toEqual([]);
      expect(u.ratio).toBeGreaterThan(1.5);
      expect(a.ratio).toBeGreaterThanOrEqual(0.6); expect(a.ratio).toBeLessThanOrEqual(1.05);
      expect(nw.ratio).toBeGreaterThanOrEqual(0.85); expect(nw.ratio).toBeLessThanOrEqual(1.25);
    } else {
      for (const r of [u, a]) { expect(r.ratio).toBeGreaterThanOrEqual(0.8); expect(r.ratio).toBeLessThanOrEqual(1.25); }
      // newcomers start from the day they arrived and get about their share
      expect(nw.ratio).toBeGreaterThanOrEqual(0.85); expect(nw.ratio).toBeLessThanOrEqual(1.15);
    }
  });
}
