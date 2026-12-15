// biome-ignore-all format: dense test code, one line per check
// PR 3.1 (P-130 P-132 P-133 P-135 P-136): «Γύρισαν (N)» = ONE command; the list drops who came back; «Διόρθωση επιστροφής…»
// from the card; the leaves that ended today. Μόνο ψεύτικα ονόματα.
import { describe, expect, it } from 'vitest';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import type { AppState, Status } from '../src/shared/domain';
import { backsAt, returnsOn } from '../src/shared/returns';
import { strengthAt } from '../src/shared/rules';
import { canEnd, endableOf } from '../src/renderer/features/leave-end/model/endable';
import { recentExit } from '../src/renderer/features/back-fix/model/recentExit';
import { endedToday, notBackParams, seenAdd, seenIds } from '../src/renderer/pages/today/model/endedToday';
import { fakeState } from './fixtures';

const TODAY = '2026-10-14';
let seq = 0;
const ctx: Ctx = { today: TODAY, newId: () => 'e' + ++seq };
const run = (s: AppState, c: Command) => apply(s, c, ctx);
const leave = (id: string, pid: number, x: Partial<Status> = {}): Status => ({ id, pid, type: 'LEAVE', from: '2026-10-12', to: '2026-10-18', kind: 'Κανονική', ...x });
const world = (...sts: Status[]): AppState => ({ ...fakeState(10), statuses: sts });
const M = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));

describe('endLeaves: μία εντολή', () => {
  const s = world(leave('a', 1), leave('b', 2), leave('c', 3));
  it('τελειώνει όλες μαζί, ένα undo, όπως τρεις endLeave', () => {
    const r = run(s, { t: 'endLeaves', ids: ['a', 'b', 'c'], date: TODAY, time: '12:00' });
    expect(r.state.statuses.map((x) => [x.to, x.toTime])).toEqual([[TODAY, '12:00'], [TODAY, '12:00'], [TODAY, '12:00']]);
    let one = s;
    for (const id of ['a', 'b', 'c']) one = run(one, { t: 'endLeave', id, date: TODAY, time: '12:00' }).state;
    expect(r.state.statuses).toEqual(one.statuses);
    expect(r.text).toMatch(/^Γύρισαν 3: /);
  });
  it('ονομάζει έως 5 άντρες και μετά «και N ακόμα»', () => {
    const many = world(...[1, 2, 3, 4, 5, 6, 7].map((i) => leave('l' + i, i)));
    const r = run(many, { t: 'endLeaves', ids: many.statuses.map((x) => x.id), date: TODAY, time: '12:00' });
    expect(r.text).toMatch(/^Γύρισαν 7: .* και 2 ακόμα$/);
  });
  it('όποια δεν γίνεται μένει έξω και ονομάζεται· αν δεν γίνεται καμία, αποτυγχάνει', () => {
    const r = run(s, { t: 'endLeaves', ids: ['a', 'zz'], date: TODAY, time: '12:00' });
    expect(r.text).toMatch(/^Γύρισε 1: .*\. Δεν έγιναν: /);
    expect(() => run(s, { t: 'endLeaves', ids: ['zz'], date: TODAY, time: '12:00' })).toThrow();
    expect(() => run(s, { t: 'endLeaves', ids: [], date: TODAY, time: '12:00' })).toThrow();
  });
});

describe('ποιες άδειες τελειώνουν τώρα', () => {
  it('μόνο άδεια που ξεκίνησε και δεν τελείωσε', () => {
    const l = leave('a', 1, { to: TODAY, toTime: '20:00' });
    expect(canEnd(l, TODAY, M('10:00'))).toBe(true);
    expect(canEnd(l, TODAY, M('20:30'))).toBe(false);
    expect(canEnd(leave('b', 1, { from: '2026-10-20', to: '2026-10-22' }), TODAY, M('10:00'))).toBe(false);
    expect(canEnd({ ...l, type: 'EY', kind: undefined }, TODAY, M('10:00'))).toBe(false);
    expect(endableOf([l], 1, TODAY, M('10:00'))).toBe(l);
    expect(endableOf([l], 2, TODAY, M('10:00'))).toBeUndefined();
  });
});

describe('P-133: η λίστα βγάζει όποιον γύρισε', () => {
  const s = world(leave('a', 1, { to: TODAY, toTime: '08:01' }), leave('b', 2, { to: '2026-10-18' }));
  it('με ώρα `at` μετά τις 08:01 ο πρώτος φεύγει και ο αριθμός συμφωνεί με τις γραμμές', () => {
    const all = returnsOn(s, TODAY);
    const at = strengthAt(s.rules, TODAY, TODAY, M('08:19'));
    const shown = backsAt(s, all, TODAY, at);
    expect(all.map((b) => b.p.id)).toContain(1);
    expect(shown.map((b) => b.p.id)).not.toContain(1);
    expect(shown.map((b) => b.p.id)).toContain(2);
  });
});

describe('P-135: διόρθωση επιστροφής από την καρτέλα', () => {
  const out: Status = { id: 'o', pid: 1, type: 'DN', from: '2026-10-13', to: '2026-10-13' };
  it('ΔΝ χθες που δεν έχει γυρίσει δίνει την έξοδο και τη μέρα της', () => {
    const s = world(out);
    const r = recentExit(s, 1, TODAY, M('03:00'));
    expect(r?.date).toBe('2026-10-13');
    expect(r?.b.st.id).toBe('o');
  });
  it('χωρίς έξοδο, τίποτα', () => { expect(recentExit(world(), 1, TODAY, M('03:00'))).toBeNull(); });
});

describe('P-136: οι άδειες που τελείωσαν σήμερα', () => {
  const s = world(leave('a', 1, { to: TODAY, toTime: '20:00' }), leave('b', 2, { to: TODAY, toTime: '20:00' }), leave('c', 3, { to: TODAY, toTime: '23:00' }));
  it('μόνο όσες τελείωσαν ως τώρα, κατά ώρα', () => {
    expect(endedToday(s, TODAY, M('20:30'), new Set()).map((r) => r.st.id)).toEqual(['a', 'b']);
    expect(endedToday(s, TODAY, M('19:00'), new Set())).toEqual([]);
  });
  it('«Γύρισε» το θυμάται για σήμερα, όχι για άλλη μέρα', () => {
    const v = seenAdd(undefined, TODAY, ['a']);
    expect(endedToday(s, TODAY, M('20:30'), seenIds(v, TODAY)).map((r) => r.st.id)).toEqual(['b']);
    expect(seenIds(v, '2026-10-15').size).toBe(0);
    expect([...seenIds(seenAdd(v, TODAY, ['b']), TODAY)].sort()).toEqual(['a', 'b']);
  });
  it('όποιος δηλώθηκε ΑΔΚ φεύγει από τη λίστα· «Δεν γύρισε…» δίνει ΑΔΚ από την ώρα τέλους', () => {
    const adk: Status = { id: 'x', pid: 1, type: 'ADK', from: TODAY, to: TODAY, open: true, fromTime: '20:00' };
    const rows = endedToday(world(...s.statuses, adk), TODAY, M('20:30'), new Set());
    expect(rows.map((r) => r.st.id)).toEqual(['b']);
    const first = endedToday(s, TODAY, M('20:30'), new Set())[0];
    expect(notBackParams(first, TODAY)).toMatchObject({ pids: [first.p.id], type: 'ADK', from: TODAY, fromTime: '20:00' });
  });
});
