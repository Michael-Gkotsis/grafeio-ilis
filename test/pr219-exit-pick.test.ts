// biome-ignore-all format: dense test code, one line per check
// PR 2.19 (P-156): a man whose only reason is his exit is in «Έχουν έξοδο»; choosing him takes the exit away in ONE command.
// Μόνο ψεύτικα ονόματα.
import { describe, expect, it } from 'vitest';
import { apply, type Ctx } from '../src/shared/commands';
import type { AppState, Person } from '../src/shared/domain';
import { guardUnavailable, orderFor } from '../src/shared/rules';
import { exitOnly, exitsOn, withoutAllExits } from '../src/core/duty/pickExit';
import { seatPickRows } from '../src/renderer/pages/guard/model/seatPick';
import { fakeState } from './fixtures';

const TODAY = '2026-11-02', D = '2026-11-04';
let seq = 0;
const ctx: Ctx = { today: TODAY, newId: () => 'e' + ++seq };
const withExit = (pids: number[]): AppState => {
  const s = fakeState(12);
  return { ...s, statuses: pids.map((pid) => ({ id: 'o' + pid, pid, type: 'OUT' as const, from: D, to: D })) };
};
const check = (s: AppState, pid: number) => exitOnly(s, D, pid, guardUnavailable(s, D, pid, 'th1'), (s2) => guardUnavailable(s2, D, pid, 'th1'));

describe('Έχουν έξοδο', () => {
  it('ένας εξοδούχος έχει μόνο την έξοδο ως λόγο: μπαίνει στην ομάδα «Έχουν έξοδο», όχι στους «Δεν μπορούν»', () => {
    const s = withExit([3]);
    expect(guardUnavailable(s, D, 3, 'th1')).toBeTruthy();
    expect(check(s, 3)).toBe(true);
    expect(check(s, 4)).toBe(false); // no exit, no reason
    const people = s.people.filter((p) => p.active) as Person[];
    const rows = seatPickRows({ people, order: orderFor(s, D, 'th1'), unavailable: (p) => guardUnavailable(s, D, p.id, 'th1'), q: '', exitOnly: (p) => check(s, p.id) });
    expect(rows.exit.map((p) => p.id)).toEqual([3]);
    expect(rows.cannot.map((x) => x.p.id)).not.toContain(3);
    expect(rows.can.map((p) => p.id)).not.toContain(3);
  });
  it('εξοδούχος που έχει και άλλον λόγο (άδεια) μένει στους «Δεν μπορούν»', () => {
    const s = withExit([3]);
    const t: AppState = { ...s, statuses: [...s.statuses, { id: 'l3', pid: 3, type: 'LEAVE' as const, from: D, to: D }] };
    expect(check(t, 3)).toBe(false);
  });
  it('η σειρά της ομάδας είναι η σειρά της δικαιοσύνης χωρίς τις εξόδους', () => {
    const s = withExit([3, 5]);
    const free = orderFor(withoutAllExits(s, D), D, 'th1');
    expect(free).toContain(3);
    expect(free).toContain(5);
    expect(orderFor(s, D, 'th1')).not.toContain(3);
  });
  it('«παρά τον κανόνα» χωρίς dropOut δεν περνά· με dropOut μπαίνει και η έξοδος φεύγει, με μία εντολή', () => {
    const s = withExit([3]);
    expect(() => apply(s, { t: 'assign', date: D, k: 'th1', pid: 3 }, ctx)).toThrow();
    const r = apply(s, { t: 'assign', date: D, k: 'th1', pid: 3, dropOut: true }, ctx);
    expect(r.state.guards[D].th1).toBe(3);
    expect(exitsOn(r.state, D, 3)).toHaveLength(0);
    expect(r.text).toContain('η έξοδος ακυρώθηκε');
    // the other days of a long exit stay
    const long: AppState = { ...s, statuses: [{ id: 'ol', pid: 3, type: 'OUT', from: '2026-11-03', to: '2026-11-05' }] };
    const r2 = apply(long, { t: 'assign', date: D, k: 'th1', pid: 3, dropOut: true }, ctx);
    expect(exitsOn(r2.state, '2026-11-03', 3)).toHaveLength(1);
    expect(exitsOn(r2.state, '2026-11-05', 3)).toHaveLength(1);
    expect(exitsOn(r2.state, D, 3)).toHaveLength(0);
  });
  it('dropOut για άνθρωπο χωρίς έξοδο δεν αλλάζει τίποτα στις εξόδους', () => {
    const s = withExit([3]);
    const r = apply(s, { t: 'assign', date: D, k: 'th1', pid: 4, dropOut: true }, ctx);
    expect(r.state.guards[D].th1).toBe(4);
    expect(exitsOn(r.state, D, 3)).toHaveLength(1);
  });
});
