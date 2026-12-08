// biome-ignore-all format: dense test code, one line per check
// PR 1.3 (Michael's live test, 8/12): the month fill shares duties fairly. On states with leaves, new men, «Καμία υπηρεσία»,
// weekdays off, 1 or 2 duties a day and 50/80/120 men: nobody gets a 3rd day in a row (a seat nobody else can take gets the man
// WITH the warning «3η μέρα στη σειρά»), no seat holds a man the hard rules refuse (`ruleBreaks`), and the men who could serve
// every day are at most 2 duties apart. «Επόμενος» never suggests a 3rd day in a row. Only made-up names.
import { describe, expect, it } from 'vitest';
import { apply } from '../src/shared/commands';
import { fillStep, monthRange } from '../src/core/cadre/monthFill';
import { monthSpread } from '../src/core/cadre/monthSpread';
import { nextFor } from '../src/core/duty/nextFor';
import { ruleBreaks } from '../src/core/duty/ruleBreaks';
import { runBlock, duringRunRule } from '../src/core/duty/runRule';
import { postsOf } from '../src/shared/rules';
import { addDays } from '../src/shared/dates';
import type { AppState, Status } from '../src/shared/domain';
import { fakeState } from './fixtures';

const T = '2026-11-28';
const leave = (id: string, pid: number, from: string, to: string): Status =>
  ({ id, pid, type: 'LEAVE', kind: 'Κανονική', from, fromTime: '06:00', to, toTime: '06:00' }) as never;
interface Cfg { n: number; seats: number; unit?: boolean; rest: number; extra?: boolean }
// seats: 6 = 'th2' hidden, 15 = the default seats, 22 = 7 more seats of an own duty
function world(c: Cfg): AppState {
  let s = fakeState(c.n);
  if (c.unit) s = { ...s, settings: { ...s.settings, mode: 'unit' } };
  if (c.seats < 15) s = { ...s, settings: { ...s.settings, blocks: s.settings.blocks.map((b) => (b.id === 'th2' ? { ...b, hidden: true } : b)) } };
  if (c.seats > 15) s = apply(s, { t: 'addBlock', phase: s.settings.phase, name: 'ΕΞΤΡΑ', armed: false, n: 1, per: c.seats - 15, hrs: '' }, { today: T, newId: () => 'q' }).state;
  const nl = c.extra ? Math.round(c.n * 0.15) : 0;   // 15% of the men: a leave of 5-12 days in the month
  const statuses: Status[] = Array.from({ length: nl }, (_, i) => leave('l' + i, 2 + ((i * 2) % (c.n - 1)), addDays('2026-12-01', 3 + ((i * 7) % 18)), addDays('2026-12-01', 8 + ((i * 7) % 18) + (i % 8))));
  const people = s.people.map((p, i) => ({ ...p, ...(c.extra && i >= c.n - 5 ? { inOn: '2026-12-15' } : {}), ...(c.extra && i % 9 === 4 ? { offDays: [1, 3] } : {}) }));
  const caps: AppState['caps'] = { ...s.caps };
  if (c.extra) for (let i = 0; i < 3; i++) caps[10 + i] = { none: 'δοκιμή' } as never;   // «Καμία υπηρεσία»
  return { ...s, people, statuses, caps, rules: { ...s.rules, restDays: c.rest, ...(c.unit ? { twoPerDay: 'last' as const } : {}) } };
}
// the month fill as the dialog runs it: one day after the other
function month(s: AppState) {
  const dates = monthRange(s, 'next', T).dates;
  let st = s; const warn: string[] = []; let empty = 0;
  for (const d of dates) { const x = fillStep(st, d); st = x.state; warn.push(...x.warn); empty += x.empty; }
  return { st, dates, warn, empty };
}

const GRID: Cfg[] = [];
for (const n of [50, 80, 120]) for (const seats of [6, 15, 22]) for (const rest of [0, 1]) for (const extra of [false, true]) GRID.push({ n, seats, rest, extra, unit: seats === 15 && !extra });

describe('PR 1.3: the month fill shares duties fairly', () => {
  for (const c of GRID) {
    const label = c.n + ' άτομα, ' + c.seats + ' θέσεις, ανάπαυση ' + c.rest + (c.extra ? ', άδειες/νέοι/καμία υπηρεσία' : '') + (c.unit ? ', μονάδα' : '');
    it(label + ': κανείς 3 μέρες στη σειρά, καμία θέση που σπάει κανόνα, ίσοι αριθμοί', () => {
      const { st, dates, warn, empty } = month(world(c));
      const sp = monthSpread(st, dates);
      // a 3rd day in a row only as the last choice, and then always with its warning
      expect(sp.run3.length).toBeLessThanOrEqual(warn.filter((w) => /3η μέρα στη σειρά/.test(w)).length);
      if (c.n >= 80) expect(sp.run3).toEqual([]);
      // a holiday seat that nobody else could take (warned, Michael 1/11) is the only reason a seat may break a rule
      expect(ruleBreaks(st, dates).filter((b) => !/^Έκανε αργία/.test(b.why))).toEqual([]);
      expect(sp.max - sp.min).toBeLessThanOrEqual(2);
      if (c.rest > 0) expect(sp.run2).toBe(0);
      if (c.n >= 80) expect(empty).toBe(0);
    }, 60000);
  }

  it('«Καμία υπηρεσία» και ημέρες εκτός: ποτέ σε θέση', () => {
    const s = world({ n: 80, seats: 15, rest: 1, extra: true });
    const { st, dates } = month(s);
    const seated = new Set(dates.flatMap((d) => Object.values(st.guards[d] || {})));
    for (const pid of [10, 11, 12]) expect(seated.has(pid)).toBe(false);
  }, 60000);

  it('λίγα άτομα (12) χωρίς ανάπαυση: η 3η μέρα μπαίνει μόνο όταν δεν υπάρχει άλλος, με ειδοποίηση για κάθε 3η μέρα', () => {
    const { st, dates, warn } = month(world({ n: 12, seats: 15, rest: 0 }));
    const sp = monthSpread(st, dates);
    expect(sp.run3.length).toBeGreaterThan(0);   // 12 men for 15 seats: nobody else exists
    expect(warn.filter((w) => /3η μέρα στη σειρά \(δεν υπήρχε άλλος\)/.test(w)).length).toBeGreaterThanOrEqual(sp.run3.length);
  }, 60000);

  it('«Επόμενος» δεν προτείνει 3η μέρα στη σειρά, και ο έλεγχος δεν αλλάζει έξω από τη συμπλήρωση', () => {
    const s0 = world({ n: 40, seats: 15, rest: 0 });
    const x = postsOf(s0.settings).find((p) => p.kind !== 'ly')!;
    const k1 = postsOf(s0.settings).filter((p) => p.kind !== 'ly')[1].k;
    // man 7 on 2 and 3 December: 4 December would be a 3rd day
    const s = { ...s0, guards: { '2026-12-02': { [x.k]: 7 }, '2026-12-03': { [x.k]: 7 } } };
    expect(nextFor(s, '2026-12-04', k1, [])).not.toBe(7);
    const ds = new Set<string>(['2026-12-02', '2026-12-03']);
    expect(runBlock(s, '2026-12-04', 7, k1, ds)).toBeNull();   // off outside a fill
    expect(duringRunRule(() => runBlock(s, '2026-12-04', 7, k1, ds))).toMatch(/όχι 3 μέρες στη σειρά/);
    expect(duringRunRule(() => runBlock(s, '2026-12-05', 7, k1, ds))).toBeNull();
    expect(ruleBreaks({ ...s, guards: { ...s.guards, '2026-12-04': { [x.k]: 7 } } }, ['2026-12-04'])).toEqual([]);   // by hand: no break
  });
});
