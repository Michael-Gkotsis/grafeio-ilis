// A full day is always better than a kept wish: on many random units the fill puts the same number of seats with and
// without wishes and pairs; a month with wishes stays fair. Made-up names only.
import { describe, expect, it } from 'vitest';
import { fillDay } from '../src/core/duty/autofill';
import { dutyPool } from '../src/core/duty/indexes';
import { guardUnavailable } from '../src/core/duty/dutyCheck';
import { lastResort, statusWarn } from '../src/core/duty/leaveHours';
import { postBy } from '../src/core/duty/posts';
import { strictOnly } from '../src/core/duty/strictUnarmed';
import { wishPenalty } from '../src/core/duty/wishes';
import { addDays } from '../src/core/lib/dates';
import type { AppState } from '../src/shared/domain';
import { idsFrom, rng, simulate } from './duty-sim';

function withWishes(s: AppState, date: string, seed: number, share: number): AppState {
  const r = rng(seed);
  const men = dutyPool(s);
  const wishes = men
    .filter(() => r() < share)
    .map((p, i) => ({
      id: 'w' + i,
      pid: p.id,
      from: date,
      to: addDays(date, Math.floor(r() * 3)),
      want: r() < 0.7 ? ('no' as const) : ('yes' as const),
    }));
  const apart = Array.from({ length: Math.floor(men.length * share * 0.3) }, (_, i) => ({
    id: 'a' + i,
    a: men[Math.floor(r() * men.length)].id,
    b: men[Math.floor(r() * men.length)].id,
    how: r() < 0.5 ? ('svc' as const) : ('day' as const),
  })).filter((x) => x.a !== x.b);
  return { ...s, wishes, apart };
}

describe('γεμάτη μέρα πάνω από την επιθυμία', () => {
  it('200 τυχαίες μονάδες: ποτέ λιγότερες γεμάτες θέσεις', () => {
    const bad: string[] = [];
    const avoidable: string[] = [];
    let kept = 0;
    let all = 0;
    for (let seed = 1; seed <= 200; seed++) {
      idsFrom(0);
      const r = rng(seed * 7);
      const sim = simulate({
        seed,
        n: 20 + Math.floor(r() * 40),
        days: 16,
        custom: seed % 3 === 0,
        rules: { strictUnarmed: seed % 4 === 0, restDays: seed % 3 },
      });
      const date = addDays(sim.days[sim.days.length - 1], 1);
      const s = withWishes(sim.s, date, seed, 0.1 + r() * 0.8);
      const plain = fillDay(sim.s, date);
      const got = fillDay(s, date);
      const filled = (g: Record<string, number>) => Object.keys(g).length;
      if (got.n < plain.n || filled(got.guards[date]) < filled(plain.guards[date]))
        bad.push(seed + ': ' + got.n + ' / ' + plain.n);
      const no = new Set(s.wishes!.filter((w) => w.want === 'no' && w.from <= date).map((w) => w.pid));
      all += Object.values(plain.guards[date]).filter((p) => no.has(p)).length;
      const day = got.guards[date];
      const busy = new Set(Object.values(day));
      for (const [k, p] of Object.entries(day)) {
        if (!no.has(p) || sim.s.guards[date]?.[k] || s.settings.fixed?.[k] === p) continue; // permanent people always enter
        const rest = { ...day };
        delete rest[k];
        const w = { ...s, guards: { ...s.guards, [date]: rest } };
        const post = postBy(s, k)!;
        const free = dutyPool(s).filter(
          (m) =>
            !busy.has(m.id) &&
            !(post.kind === 'ly' && m.post) &&
            !wishPenalty(w, date, m.id, post, rest) &&
            !guardUnavailable(w, date, m.id, k) &&
            !lastResort(s.statuses, date, m.id, post, s.settings.lists) &&
            !statusWarn(s, date, m.id) &&
            !strictOnly(s, date, m.id, post),
        );
        if (free.length) avoidable.push(seed + ' ' + k + ': ' + p + ' αντί ' + free[0].id);
      }
      kept += Object.values(got.guards[date]).filter((p) => no.has(p)).length;
    }
    expect(bad).toEqual([]);
    expect(kept).toBeLessThan(all);
    expect(avoidable).toEqual([]);
  }, 120_000);

  it('μήνας με 20% επιθυμίες: το εύρος των συνόλων δεν χειροτερεύει πάνω από 1', () => {
    const spread = (wished: boolean, seed: number) => {
      idsFrom(0);
      const sim = simulate({
        seed,
        n: 30,
        days: 1,
        noise: {
          join: 0,
          leaveForever: 0,
          manual: 0,
          ahead: 0,
          skip: 0,
          off: 0,
          cap: 0,
          post: 0,
          leave: 0,
          med: 0,
          nos: 0,
          kol: 0,
          fixed: false,
        },
      });
      let s: AppState = { ...sim.s, guards: {} };
      const r = rng(seed);
      const days = Array.from({ length: 30 }, (_, i) => addDays('2026-11-01', i));
      if (wished)
        s.wishes = dutyPool(s)
          .filter(() => r() < 0.2)
          .map((p, i) => {
            const from = days[Math.floor(r() * 27)];
            return { id: 'w' + i, pid: p.id, from, to: addDays(from, 2), want: 'no' as const };
          });
      for (const d of days) s = { ...s, guards: fillDay(s, d).guards };
      const totals = new Map(dutyPool(s).map((p) => [p.id, 0]));
      for (const d of days) for (const p of Object.values(s.guards[d])) totals.set(p, totals.get(p)! + 1);
      return Math.max(...totals.values()) - Math.min(...totals.values());
    };
    for (const seed of [1, 2, 3, 4, 5, 6]) expect(spread(true, seed)).toBeLessThanOrEqual(spread(false, seed) + 1);
  }, 60_000);
});
