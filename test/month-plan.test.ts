// «Συμπλήρωση μήνα» με ματιά μπροστά (Michael, 3/12: «ίδιος αριθμός για όλους»). Δύο γκρουπ αδειών, το ένα πριν το άλλο: χωρίς
// ματιά μπροστά όσοι μένουν στο τέλος έχουν ήδη κάνει το μερίδιό τους και φορτώνονται, όσοι φεύγουν πρώτοι κάνουν λίγες. Με το
// σχέδιο (monthPlan) οι αριθμοί πλησιάζουν, με τους ίδιους κανόνες και τις ίδιες κενές θέσεις. Μόνο ψεύτικα ονόματα.
import { describe, it, expect } from 'vitest';
import { fillStep, monthPlan, monthRange } from '../src/shared/monthFill';
import { capBlock, dutyBlock, postsOf } from '../src/shared/rules';
import { live } from '../src/shared/ranks';
import type { AppState, Status } from '../src/shared/domain';
import { fakeState } from './fixtures';

const T = '2026-11-28';
const leave = (id: string, pid: number, from: string, to: string): Status => ({ id, pid, type: 'LEAVE', kind: 'Κανονική', from, fromTime: '06:00', to, toTime: '06:00' } as never);
// 36 στρατιώτες, 15 θέσεις τη μέρα, ανάπαυση 0 (όπως η μονάδα που το έδειξε)· γκρουπ Α (1–16) άδεια 18/12–28/12, γκρουπ Β (17–32) από 28/12
function scenario(): AppState {
  const s = fakeState(36);
  const statuses: Status[] = [];
  for (let p = 1; p <= 16; p++) statuses.push(leave('a' + p, p, '2026-12-18', '2026-12-28'));
  for (let p = 17; p <= 32; p++) statuses.push(leave('b' + p, p, '2026-12-28', '2027-01-07'));
  return { ...s, statuses, rules: { ...s.rules, restDays: 0, noConsecHol: false, numRest: 0 } };
}
function fill(s: AppState, plan: boolean) {
  const r = monthRange(s, 'next', T); const p = plan ? monthPlan(s, r.dates) : null;
  let st = s; let empty = 0;
  for (const d of r.dates) { const x = fillStep(st, d, null, p); st = x.state; empty += x.empty; }
  const cnt = new Map<number, number>();
  for (const d of r.dates) for (const k in st.guards[d] || {}) { const pid = st.guards[d][k]; cnt.set(pid, (cnt.get(pid) || 0) + 1); }
  // όσοι μπαίνουν σε θέσεις (χωρίς πόστο, Λ/Υ-Δ/Υ με το χέρι κ.λπ.): όσοι πήραν έστω μία χωρίς σχέδιο
  return { st, dates: r.dates, empty, plan: p, cnt };
}

describe('Συμπλήρωση μήνα: ματιά μπροστά', () => {
  const s = scenario(); const a = fill(s, false); const b = fill(s, true);
  const ids = s.people.map(p => p.id).filter(id => a.cnt.get(id));
  const mx = (r: typeof a) => Math.max(...ids.map(id => r.cnt.get(id) || 0)), mn = (r: typeof a) => Math.min(...ids.map(id => r.cnt.get(id) || 0));
  it('ο στόχος: ίσος για όλους, ως όσες μέρες μπορεί ο καθένας, και όσες θέσεις μπορούν να γεμίσουν', () => {
    const p = b.plan!; expect(p).toBeTruthy();
    const seats = b.dates.length * postsOf(s.settings).length;
    let sum = 0; for (const e of p.m.values()) { expect(e.target).toBeLessThanOrEqual(e.days.length + 1e-9); sum += e.target; }
    expect(Math.abs(sum - seats)).toBeLessThan(1);
    // το γκρουπ Α μπορεί λιγότερες μέρες (άδεια 18–27), οι υπόλοιποι όλο τον μήνα
    expect(p.m.get(1)!.days.length).toBeLessThan(p.m.get(33)!.days.length);
    expect(p.m.get(1)!.days).not.toContain('2026-12-20');
  });
  it('πιο ίσοι αριθμοί: το μέγιστο πέφτει και η διαφορά μικραίνει', () => {
    expect(mx(b)).toBeLessThanOrEqual(mx(a) - 2);
    expect(mx(b) - mn(b)).toBeLessThan(mx(a) - mn(a));
  });
  it('ίδιες κενές θέσεις και κανένας κανόνας δεν σπάει (καταστάσεις, ώρες άδειας, δυνατότητα, μία θέση τη μέρα)', () => {
    expect(b.empty).toBe(a.empty);
    const st = b.st;
    for (const d of b.dates) {
      const g = st.guards[d] || {}; const seen = new Set<number>();
      for (const k in g) {
        const pid = g[k]; const x = postsOf(st.settings).find(y => y.k === k)!;
        expect(seen.has(pid)).toBe(false); seen.add(pid);
        expect(dutyBlock(live(st), d, pid, x, st.settings.lists)).toBeNull();
        expect(capBlock(st, d, pid, x)).toBeNull();
      }
    }
  });
  it('χωρίς σχέδιο (μία μέρα, ή άλλη συμπλήρωση) όλα όπως πριν', () => {
    expect(monthPlan(s, ['2026-12-01'])).toBeNull();
    const d = '2026-12-01';
    expect(JSON.stringify(fillStep(s, d).state.guards)).toBe(JSON.stringify(fillStep(s, d, null, null).state.guards));
  });
  it('ημέρες αργίας: ο πρώτος κανόνας μένει οι λιγότερες αργίες', () => {
    // κανείς δεν έχει 2+ αργίες περισσότερες από άλλον που μπορούσε, όσο και χωρίς σχέδιο
    const hol = (r: typeof a) => { const m = new Map<number, number>(); for (const d of r.dates) if ([0, 6].includes(new Date(d).getDay())) for (const k in r.st.guards[d] || {}) m.set(r.st.guards[d][k], (m.get(r.st.guards[d][k]) || 0) + 1); return m; };
    const ha = hol(a), hb = hol(b); const spread = (m: Map<number, number>) => Math.max(...m.values()) - Math.min(...s.people.map(p => m.get(p.id) || 0));
    expect(spread(hb)).toBeLessThanOrEqual(spread(ha) + 1);
  });
  it('το σχέδιο είναι γρήγορο (μία φορά πριν ξεκινήσει)', () => {
    const r = monthRange(s, 'next', T); const t = Date.now(); monthPlan(s, r.dates); expect(Date.now() - t).toBeLessThan(500);
  });
});
