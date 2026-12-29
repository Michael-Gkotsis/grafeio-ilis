// «Δύναμη» and the ΗΚΑΙ table of a total («Όλη η Μονάδα», step 3b): every group, name and number is the sum of the offices
// counted alone, each with its own lists, ΗΚΑΙ time, exit hours, automatic exit holders, cadre numbers and ΕΣΣΟ guests.
import { describe, expect, it } from 'vitest';
import { cadreDay, cadreMembersOn, countOf, unnamedOf } from '../src/core/cadre/cadreDay';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import { partStates } from '../src/core/duty/hkaiJoined';
import { strengthAt } from '../src/core/duty/presence';
import type { AppState } from '../src/core/model/state';
import type { Status } from '../src/core/model/status';
import { mergeStates, remapPid } from '../src/core/org';
import { withAutoOuts } from '../src/core/outs/autoOut';
import { strengthView, type StrengthView } from '../src/core/outs/strengthView';
import { cadreSeries, groupRows, sameAsHkai } from '../src/renderer/pages/strength/model/cadreStrength';
import { DAYS, SELF, world } from './support/joined-world';

type Office = ReturnType<typeof world>['all'][number];

/** What only an office can tell, on top of the seeded world: exit hours, exits, corrections, automatic exit holders. */
function presence(s: AppState, n: number): void {
  const out = ['15:00', '17:00', '19:00', '14:00'][n];
  s.rules = { ...s.rules, week: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((w) => [w, { out, backOut: '22:00' }])) };
  const st = (id: string, pid: number, type: Status['type'], from: string, to: string, more?: Partial<Status>) => ({
    ...{ id, pid, type, from, to },
    ...more,
  });
  s.statuses.push(
    st('x1', 1, 'DN', DAYS[5], DAYS[5]),
    st('x2', 2, 'OUT', DAYS[5], DAYS[5]),
    st('x3', 3, 'LEAVE', DAYS[1], DAYS[5], { kind: 'Κανονική', toTime: '18:00' }),
    st('x4', 4, 'LEAVE', DAYS[1], DAYS[5], { kind: 'Κανονική', toTime: '06:00' }),
  );
  s.dayPlan = { [DAYS[6]]: { out: '12:00' } };
  s.backFix = [{ id: 'f', pid: 2, day: DAYS[5], stay: true, why: 'δοκιμή' }];
  if (n % 2) s.settings = { ...s.settings, autoOut: { from: DAYS[0] } };
  if (n === 1) s.outStay = { [DAYS[5]]: [7, 8] };
  if (n === 2) {
    s.settings = { ...s.settings, centreToo: true, guests: [{ s: 'Δ', y: 2026, from: DAYS[0] }] };
    s.people = s.people.map((p) => (p.id % 3 ? p : { ...p, essos: '2026 Δ΄' }));
  }
}

function total(seed: number) {
  const { all } = world(seed);
  all.forEach((o, i) => presence(o.state, i));
  const own = all[0].state;
  return { all, joined: mergeStates(all, own.settings, { self: SELF, rules: own.rules }), own };
}

const pidOf = (o: Office) => (n: number) => ('own' in o ? n : remapPid((o as { slot: number }).slot, n));
const NOW = [6 * 60, 9 * 60 + 30, 16 * 60 + 30, 23 * 60];

/** Every line of a view: category, group, person, what he has, until when and the return. */
const lines = (v: StrengthView, pid: (n: number) => number = (n) => n) =>
  Object.values(v.cats)
    .flatMap((c) =>
      c.groups.flatMap((g) => g.rows.map((r) => [c.cat, g.key, pid(r.p.id), r.what, r.range, r.ret].join('|'))),
    )
    .sort();

describe('«Δύναμη» of a total is the sum of the offices', () => {
  it.each([1, 2, 3, 4, 5, 6])('seed %i: soldiers, at several hours of today and on other days', (seed) => {
    const { all, joined, own } = total(seed);
    let rows = 0;
    for (const d of DAYS.slice(0, 9))
      for (const now of [null, ...NOW]) {
        const atOf = (r: AppState['rules']) => strengthAt(r, d, now == null ? '' : d, now ?? 0);
        const got = strengthView(withAutoOuts(joined, d), d, atOf(own.rules), atOf);
        const alone = all.map((o) => ({ o, v: strengthView(withAutoOuts(o.state, d), d, atOf(o.state.rules)) }));
        for (const k of ['total', 'present', 'kol', 'absent'] as const)
          expect(got[k]).toBe(alone.reduce((a, x) => a + x.v[k], 0));
        expect(lines(got)).toEqual(alone.flatMap((x) => lines(x.v, pidOf(x.o))).sort());
        rows += got.total;
      }
    expect(rows).toBeGreaterThan(1000);
  });

  it.each([1, 2, 3, 4, 5, 6])('seed %i: cadre counters, groups, the 30-day chart and the check', (seed) => {
    const { all, joined } = total(seed);
    for (const d of DAYS) {
      const day = cadreDay(joined, d);
      const n = countOf(day.members, unnamedOf(day));
      const alone = all.map((o) => {
        const x = cadreDay(o.state, d);
        return { o, x, n: x.named ? countOf(x.members) : countOf([], x.fixedTotal) };
      });
      for (const k of ['total', 'present', 'kol', 'away', 'ey'] as const)
        expect(n[k]).toBe(alone.reduce((a, x) => a + x.n[k], 0));
      const who = day.members.map((m) => [m.c.id, m.kind, m.reason, m.range].join('|')).sort();
      const want = alone.flatMap((x) =>
        x.x.members.map((m) =>
          [('own' in x.o ? '' : x.o.office.id + ':') + m.c.id, m.kind, m.reason, m.range].join('|'),
        ),
      );
      expect(who).toEqual(want.sort());
      const rows = groupRows(day.members, joined, day.unnamed);
      expect(rows.reduce((a, r) => a + r.total, 0)).toBe(n.total);
      expect(sameAsHkai(day, hkaiCounts(joined, d), joined.settings.lists)).toBe(true);
    }
    const series = cadreSeries(joined, DAYS[11], 8);
    for (const [i, d] of series.dates.entries()) {
      const sum = all.reduce(
        (a, o) => a + (cadreDay(o.state, d).named ? countOf(cadreMembersOn(o.state, d)).present : 0),
        0,
      );
      expect(series.present[i]).toBe(sum + unnamedOf(cadreDay(joined, d)));
    }
  });

  it.each([1, 2, 3, 4, 5, 6])('seed %i: the ΗΚΑΙ numbers of each office are its own, and add up', (seed) => {
    const { all, joined } = total(seed);
    for (const d of DAYS) {
      const parts = partStates(joined).map((p) => hkaiCounts(p, d));
      const whole = hkaiCounts(joined, d);
      for (const k of ['total', 'kol', 'apo', 'avail', 'soldiers', 'cadreN'] as const) {
        expect(parts.map((p) => p[k])).toEqual(all.map((o) => hkaiCounts(o.state, d)[k]));
        expect(whole[k]).toBe(parts.reduce((a, p) => a + p[k], 0));
      }
    }
  });
});
