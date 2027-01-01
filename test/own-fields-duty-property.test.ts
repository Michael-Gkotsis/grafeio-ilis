// Property over 30 seeded units: a service that asks for a value of an own field. «Αυστηρά»: the fill never puts a man
// without it; «Χαλαρά»: no seat stays empty that is filled when the service asks for nothing. Only fake names.
import { describe, it, expect } from 'vitest';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import { blocksOf, type AppState } from '../src/shared/domain';
import { fillDay, postsOf } from '../src/shared/rules';
import { needMiss } from '../src/core/duty/needRule';
import type { BlockNeed } from '../src/core/model/duty';
import { addDays } from '../src/core/lib/dates';
import { fakeState } from './fixtures';

const D = '2026-10-14';
const NEED: BlockNeed = { list: [{ k: 'of:f1', rule: { op: 'yes' } }] };

// a small seeded generator (mulberry32)
function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function unit(seed: number) {
  const rand = rng(seed);
  let seq = 0;
  const ctx: Ctx = { today: D, newId: () => 'p' + ++seq };
  const s0 = fakeState(20 + Math.floor(rand() * 30));
  const share = rand() * 0.6;
  const vals = Object.fromEntries(s0.people.filter(() => rand() < share).map((p) => ['p:' + p.id, '1']));
  let s: AppState = {
    ...s0,
    people: s0.people.map((p) => ({ ...p, post: null })),
    rules: { ...s0.rules, restDays: Math.floor(rand() * 3) },
    ownFields: [{ id: 'f1', desk: 'main', name: 'Δίπλωμα', kind: 'yes', who: 'p', vals }],
    statuses: s0.people
      .filter(() => rand() < 0.15)
      .map(
        (p) => ({ id: 'l' + p.id, pid: p.id, type: 'LEAVE', kind: 'Κανονική', from: D, to: addDays(D, 3) }) as never,
      ),
  };
  s = apply(
    s,
    {
      t: 'addBlock',
      phase: 'sven',
      name: 'Οδηγός',
      kind: 'other',
      armed: rand() < 0.5,
      n: 1,
      per: 1 + Math.floor(rand() * 3),
      hrs: '',
    } as Command,
    ctx,
  ).state;
  const b = blocksOf(s.settings, 'sven').find((x) => x.name === 'Οδηγός')!;
  const withNeedOf = (st: AppState, need: BlockNeed): AppState => ({
    ...st,
    settings: { ...st.settings, blocks: st.settings.blocks.map((x) => (x.id === b.id ? { ...x, need } : x)) },
  });
  return { s, ks: b.posts.map((p) => p.k), withNeedOf };
}

const DAYS = Array.from({ length: 6 }, (_, i) => addDays(D, i));

describe('need: property over 30 units', () => {
  it('strict: nobody without the value; loose: no new empty seat', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const u = unit(seed);
      let strict = u.withNeedOf(u.s, NEED);
      let loose = u.withNeedOf(u.s, { ...NEED, loose: true });
      for (const d of DAYS) {
        const a = fillDay(strict, d);
        for (const k of u.ks) {
          const pid = a.guards[d]?.[k];
          if (pid) expect(needMiss(strict, NEED, 'p:' + pid, d), `seed ${seed} ${d} ${k}`).toBeNull();
        }
        strict = { ...strict, guards: a.guards };
        const plain = { ...u.s, guards: loose.guards };
        const p = fillDay(plain, d);
        const l = fillDay(loose, d);
        const seats = postsOf(loose.settings).length;
        expect(l.empty.length, `seed ${seed} ${d} of ${seats}`).toBeLessThanOrEqual(p.empty.length);
        loose = { ...loose, guards: l.guards };
      }
    }
  });
});
