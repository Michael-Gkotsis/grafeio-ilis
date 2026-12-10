// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// Π1 fuzz: the undo, the edge cases (few people, more seats than people) and the repeat test (the simulation:
// elegxos-2611-p1-fuzz-sim.ts; the seeds 1-16 are in elegxos-2611-p1-fuzz-a/b.test.ts, split so the parts run in parallel).
import { describe, expect, it } from 'vitest';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { apply, type Command } from '../src/shared/commands';
import { blocksOf, type AppState } from '../src/shared/domain';
import { addDays, type ISODate } from '../src/shared/dates';
import { postsOf } from '../src/shared/rules';
import { Store } from '../src/main/db';
import { D0, WASM, ctx, day, setup, simulate, type Ext } from './elegxos-2611-p1-fuzz-sim';

describe('Π1: η αναίρεση γυρίζει πίσω και τις δύο καρτέλες', () => {
  const norm = (s: AppState) => JSON.stringify({ g: s.guards, d: [...(s.cadreDuties || [])].sort((a, b) => a.id.localeCompare(b.id)), c: s.cadreList, b: blocksOf(s.settings) });
  for (const seed of [3, 8]) it('σπόρος ' + seed + ': κάθε εντολή, μετά αναίρεση, μετά ξανά', async () => {
    const { s: s0, cfg, r } = setup(seed);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'p1-')); const st = new Store(dir, WASM); await st.open(); st.commit(s0);
    let undos = 0; const bad: string[] = [];
    const run = (cur: AppState, c: Command, d: ISODate): AppState | null => {
      let res; try { res = apply(cur, c, ctx(d)); } catch { return null; }
      const before = norm(st.state); const p = st.commit(res.state);
      if (r() < 0.35) { st.revert(p); undos++; if (norm(st.state) !== before) bad.push(d + ' ' + c.t); st.commit(res.state); }
      return st.state;
    };
    let s = st.state;
    for (let i = 0; i < 30; i++) s = day(s, addDays(D0, i), r, cfg, run);
    st.close(); fs.rmSync(dir, { recursive: true, force: true });
    expect(undos).toBeGreaterThan(10); expect(bad).toEqual([]);
  });
});

// Michael 25/11: «με ελάχιστα άτομα και υπηρεσίες περισσότερες από άτομα»: κανένας ή ελάχιστοι στρατιώτες, κανένα ή ένα στέλεχος, όλοι σε άδεια.
// Η αυτόματη δεν σκάει, δεν βάζει κανέναν δύο φορές (εκτός από 2 υπηρεσίες/μέρα της μονάδας), αφήνει κενές θέσεις και το λέει
describe('Π1: ακραίες περιπτώσεις (λίγα άτομα, περισσότερες θέσεις από άτομα)', () => {
  const cases: [string, Ext][] = [['0 στρατιώτες, 0 στελέχη', { n: 0, nc: 0 }], ['1 στρατιώτης, 1 στέλεχος', { n: 1, nc: 1 }], ['2 στρατιώτες, 2 στελέχη', { n: 2, nc: 2 }],
    ['3 στρατιώτες', { n: 3 }], ['5 στρατιώτες', { n: 5 }], ['8 στρατιώτες, 1 στέλεχος', { n: 8, nc: 1 }], ['12 στρατιώτες (λίγο κάτω από τις θέσεις)', { n: 12 }],
    ['όλοι σε άδεια κάποια στιγμή, 3 στελέχη', { n: 10, nc: 3, leaveAll: true }]];
  for (const [name, x] of cases) for (const seed of [2, 7, 11]) it(name + ', σπόρος ' + seed, () => {
    const { s, errs, empty, text } = simulate(seed, true, x);
    expect(errs.slice(0, 15)).toEqual([]);
    const seats = postsOf(s.settings).length;
    if ((x.n || 0) < seats) expect(empty).toBeGreaterThan(0);                       // δεν φτάνουν: μένουν κενές και το λέει
    expect(text.every(t => !/undefined|NaN|\?\?/.test(t))).toBe(true);
  });
});

// ίδιος σπόρος, ίδιο αποτέλεσμα (για να ξανατρέχει ένα σφάλμα)
it('Π1: επαναλήψιμο από τον σπόρο', () => { expect(norm2(simulate(5, false).s)).toBe(norm2(simulate(5, false).s)); });
const norm2 = (s: AppState) => JSON.stringify([s.guards, (s.cadreDuties || []).map(x => [x.date, x.svc, x.cid, x.via])]);
