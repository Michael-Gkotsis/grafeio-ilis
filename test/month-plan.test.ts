// Look-ahead (main #508, #522; Michael, 3/12: «ίδιος αριθμός για όλους», also in the fill of one day). Two leave groups, one
// before the other: without look-ahead the ones who stay at the end have already done their share and got overloaded (up to 17),
// the ones who leave first did few (10). With the plan of the month (monthPlan/planFor) the numbers come closer, with the same
// rules and the same empty seats, in every fill (one day, ΠΣΚ, «Συμπλήρωση μήνα») and in «Επόμενος». Only fake names.
import { describe, it, expect } from 'vitest';
import { apply } from '../src/shared/commands';
import { fillStep, monthRange } from '../src/core/cadre/monthFill';
import { capBlock, dutyBlock, fillDay, monthPlan, nextFor, planFor, postsOf } from '../src/shared/rules';
import { live } from '../src/shared/ranks';
import type { AppState, Status } from '../src/shared/domain';
import { fakeState } from './fixtures';

const T = '2026-11-28';
const leave = (id: string, pid: number, from: string, to: string): Status =>
  ({ id, pid, type: 'LEAVE', kind: 'Κανονική', from, fromTime: '06:00', to, toTime: '06:00' }) as never;
// 36 soldiers, 15 seats a day, rest 0 (as the unit that showed it); group Α (1–16) leave 18/12–28/12, group Β (17–32) from 28/12
function scenario(): AppState {
  const s = fakeState(36);
  const statuses: Status[] = [];
  for (let p = 1; p <= 16; p++) statuses.push(leave('a' + p, p, '2026-12-18', '2026-12-28'));
  for (let p = 17; p <= 32; p++) statuses.push(leave('b' + p, p, '2026-12-28', '2027-01-07'));
  return { ...s, statuses, rules: { ...s.rules, restDays: 0, noConsecHol: false, numRest: 0 } };
}
const DEC = monthRange(scenario(), 'next', T).dates;
const counts = (st: AppState) => {
  const c = new Map<number, number>();
  for (const d of DEC)
    for (const k in st.guards[d] || {}) {
      const p = st.guards[d][k];
      c.set(p, (c.get(p) || 0) + 1);
    }
  return c;
};
// «Συμπλήρωση μήνα»: as the dialog, day by day
function month(s: AppState) {
  let st = s;
  let empty = 0;
  for (const d of DEC) {
    const x = fillStep(st, d);
    st = x.state;
    empty += x.empty;
  }
  return { st, empty };
}

describe('Ματιά μπροστά', () => {
  const s = scenario();
  const m = month(s);
  const c = counts(m.st);
  const ids = s.people.map((p) => p.id).filter((id) => c.get(id));
  const n = ids.map((id) => c.get(id)!);
  it('ο στόχος του μήνα: ίσος για όλους, ως όσες μέρες μπορεί ο καθένας, και όσες θέσεις μπορούν να γεμίσουν', () => {
    const p = planFor(s, '2026-12-15')!;
    expect(p).toBeTruthy();
    expect(p.dates).toEqual(DEC);
    const seats = DEC.length * postsOf(s.settings).length;
    let sum = 0;
    for (const e of p.m.values()) {
      expect(e.target).toBeLessThanOrEqual(e.days.length + 1e-9);
      sum += e.target;
    }
    expect(Math.abs(sum - seats)).toBeLessThan(1);
    // group Α can serve fewer days (leave 18–27), the others the whole month
    expect(p.m.get(1)!.days.length).toBeLessThan(p.m.get(33)!.days.length);
    expect(p.m.get(1)!.days).not.toContain('2026-12-20');
    // the same plan for every day of the month while people/statuses/settings do not change
    expect(planFor(s, '2026-12-01')).toBe(p);
    expect(monthPlan(s, ['2026-12-01'])).toBeNull();
  });
  it('πιο ίσοι αριθμοί: χωρίς ματιά μπροστά 10–17, τώρα 12–15', () => {
    expect(Math.max(...n)).toBeLessThanOrEqual(15);
    expect(Math.max(...n) - Math.min(...n)).toBeLessThanOrEqual(3);
  });
  it('η συμπλήρωση μίας μέρας (και των ΠΣΚ) κάνει ακριβώς ό,τι η «Συμπλήρωση μήνα»', () => {
    let st = s;
    const ctx = { today: T, newId: () => 'x' };
    for (const d of DEC) st = apply(st, { t: 'autofill', date: d }, ctx).state;
    expect(JSON.stringify(DEC.map((d) => st.guards[d]))).toBe(JSON.stringify(DEC.map((d) => m.st.guards[d])));
    let st2 = s;
    for (const d of DEC) st2 = { ...st2, guards: fillDay(st2, d).guards };
    expect(JSON.stringify(DEC.map((d) => st2.guards[d]))).toBe(JSON.stringify(DEC.map((d) => m.st.guards[d])));
  });
  it('«Επόμενος» δίνει τον ίδιο με την αυτόματη συμπλήρωση στην πρώτη θέση της μέρας', () => {
    const d = '2026-12-10';
    const before = { ...m.st, guards: Object.fromEntries(Object.entries(m.st.guards).filter(([k]) => k < d)) };
    const r = fillDay(before, d);
    const k = postsOf(s.settings).find((x) => x.kind !== 'ly')!.k;
    // the same fairness order (same plan): «Επόμενος» of the empty day is one of the people the fill placed
    expect(Object.values(r.guards[d])).toContain(nextFor(before, d, k, []));
  });
  it('ίδιες κενές θέσεις με πριν (7: 27/12, αλλαγή γκρουπ αδειών) και κανένας κανόνας δεν σπάει (καταστάσεις, ώρες άδειας, δυνατότητα, μία θέση τη μέρα)', () => {
    expect(m.empty).toBe(7);
    for (const d of DEC) {
      const g = m.st.guards[d] || {};
      const seen = new Set<number>();
      for (const k in g) {
        const pid = g[k];
        const x = postsOf(m.st.settings).find((y) => y.k === k)!;
        expect(seen.has(pid)).toBe(false);
        seen.add(pid);
        expect(dutyBlock(live(m.st), d, pid, x, m.st.settings.lists)).toBeNull();
        expect(capBlock(m.st, d, pid, x)).toBeNull();
      }
    }
  });
  it('το σχέδιο είναι γρήγορο (μία φορά ανά μήνα): 400 άτομα', () => {
    const big = fakeState(400);
    const t = Date.now();
    monthPlan(big, DEC);
    expect(Date.now() - t).toBeLessThan(500);
  });
});
