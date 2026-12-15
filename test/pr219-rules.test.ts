// biome-ignore-all format: dense test code, one line per check
// PR 2.19: Q7 (two duties on one day only by hand), Q9 («Και ΣΚ / αργίες»), Q1 (the departure hour), the word of Λ/Υ – Δ/Υ,
// «Γιατί πρώτος», the count of the month and the names of namesakes. Μόνο ψεύτικα ονόματα.
import { describe, expect, it } from 'vitest';
import { apply, type Ctx } from '../src/shared/commands';
import type { AppState, Person } from '../src/shared/domain';
import { fixedExitWarn, fixedOnDay } from '../src/core/duty/fixedWeekend';
import { orderWhy } from '../src/core/duty/orderWhy';
import { monthCountOf, monthCountText } from '../src/core/duty/seatCount';
import { twoMode } from '../src/core/duty/twoPerDay';
import { guardUnavailable, whyText } from '../src/shared/rules';
import { outsChecks } from '../src/core/forms/preflight';
import { seatMeta } from '../src/renderer/pages/guard/model/seatMeta';
import { seatName, twinShorts } from '../src/renderer/pages/guard/model/seatNames';
import { needsHour, usualHour } from '../src/renderer/widgets/requests/model/hourAsk';
import { fakeState } from './fixtures';

const TODAY = '2026-11-02', D = '2026-11-04', SAT = '2026-11-07';
let seq = 0;
const ctx: Ctx = { today: TODAY, newId: () => 'r' + ++seq };

describe('Q7: δύο υπηρεσίες την ίδια μέρα σε κέντρο εκπαίδευσης', () => {
  const s: AppState = { ...fakeState(10), guards: { [D]: { th1: 2 } } };
  it('ο κανόνας λέει όχι, με αιτία μπαίνει (με το χέρι)', () => {
    expect(twoMode(s)).toBe('never');
    expect(() => apply(s, { t: 'assign', date: D, k: 'th2', pid: 2 }, ctx)).toThrow(/ήδη/);
    const r = apply(s, { t: 'assign', date: D, k: 'th2', pid: 2, force: 'Διαταγή διοικητή' }, ctx);
    expect(r.state.guards[D].th1).toBe(2);
    expect(r.state.guards[D].th2).toBe(2);
    expect(r.text).toContain('Αιτία: Διαταγή διοικητή');
  });
});

describe('Q9: «Και ΣΚ / αργίες» της μόνιμης θέσης', () => {
  const base = fakeState(10);
  const withFixed = (no: boolean): AppState => ({ ...base, settings: { ...base.settings, fixed: { th1: 3 }, ...(no ? { fixedNoWk: { th1: true as const } } : {}) } });
  it('χωρίς τον διακόπτη (παλιά δεδομένα) ισχύει κάθε μέρα· με τον διακόπτη κλειστό όχι ΣΚ', () => {
    expect(fixedOnDay(withFixed(false), SAT, 'th1')).toBe(true);
    expect(fixedOnDay(withFixed(true), SAT, 'th1')).toBe(false);
    expect(fixedOnDay(withFixed(true), D, 'th1')).toBe(true);
  });
  it('η έξοδος μόνιμου δίνει προειδοποίηση μόνο όταν ισχύει η θέση', () => {
    expect(fixedExitWarn(withFixed(false), SAT, 3)).toContain('Μόνιμος');
    expect(fixedExitWarn(withFixed(true), SAT, 3)).toBeNull();
    expect(fixedExitWarn(withFixed(false), SAT, 4)).toBeNull();
    const s = { ...withFixed(false), statuses: [{ id: 'x', pid: 3, type: 'OUT' as const, from: D, to: D }] };
    expect(outsChecks(s, D).some((c) => c.level === 'warn' && c.text.includes('Μόνιμος'))).toBe(true);
  });
});

describe('Q1: ώρα αναχώρησης στην έγκριση', () => {
  const ask = (s: AppState, pid: number, fromTime?: string) =>
    apply(s, { t: 'addRequest', req: { pid, date: D, text: '', leave: { type: 'LEAVE', kind: 'Κανονική', from: '2026-11-10', to: '2026-11-12', ...(fromTime ? { fromTime } : {}) } } }, ctx).state;
  it('η ώρα του ερωτήματος γράφεται στην άδεια, μόνο όταν η αίτηση δεν έχει ώρα', () => {
    const s = ask(fakeState(6), 2);
    const r = s.requests[0];
    expect(needsHour(r)).toBe(true);
    expect(usualHour(s, r)).toMatch(/^\d\d:\d\d$/);
    const d = apply(s, { t: 'decideRequest', id: r.id, ok: true, fromTime: '14:30' }, ctx).state;
    expect(d.statuses.find((x) => x.type === 'LEAVE')?.fromTime).toBe('14:30');
    const had = ask(fakeState(6), 2, '09:00');
    expect(needsHour(had.requests[0])).toBe(false);
    const d2 = apply(had, { t: 'decideRequest', id: had.requests[0].id, ok: true, fromTime: '14:30' }, ctx).state;
    expect(d2.statuses.find((x) => x.type === 'LEAVE')?.fromTime).toBe('09:00');
    const bad = apply(s, { t: 'decideRequest', id: r.id, ok: true, fromTime: 'ξ' }, ctx).state;
    expect(bad.statuses.find((x) => x.type === 'LEAVE')?.fromTime).toBeUndefined();
  });
  it('με ώρα, η υπηρεσία που τελειώνει μετά την αναχώρηση δεν επιτρέπεται (ο κανόνας «όχι πριν από άδεια»)', () => {
    const s = ask(fakeState(6), 2);
    const k = 'th1', day = '2026-11-09'; // the day before the leave of 10/11
    expect(guardUnavailable(s, day, 2, k)).toBeNull(); // no hour: nothing to check (the old hole)
    const withHour = apply(s, { t: 'decideRequest', id: s.requests[0].id, ok: true, fromTime: '06:00' }, ctx).state;
    expect(guardUnavailable(withHour, day, 2, k)).toContain('Φεύγει');
  });
});

describe('λέξεις και αριθμοί', () => {
  it('το «Γιατί» της Λ/Υ δεν γράφει τον κωδικό ly', () => {
    const s0 = fakeState(8);
    const s: AppState = { ...s0, guards: { [D]: { ly: 2 } } };
    const txt = whyText(s, D, 'ly');
    expect(txt).not.toMatch(/\bly\b/);
  });
  it('ο μήνας μετρά με μία συνάρτηση: το ίδιο νούμερο στη θέση και στη λίστα', () => {
    const s: AppState = { ...fakeState(8), guards: { '2026-11-01': { th1: 2 }, [D]: { th1: 2 }, '2026-10-30': { th1: 2 } } };
    expect(monthCountOf(s, D, 2)).toBe(2);
    expect(monthCountOf(s, '2026-11-01', 2)).toBe(2);
    expect(monthCountOf(s, D, 3)).toBe(0);
    const p = s.people.find((q) => q.id === 2) as Person;
    expect(seatMeta(s, D, p)).toContain(monthCountText(2));
    expect(monthCountText(1)).toBe('1 υπηρεσία τον μήνα');
  });
  it('ο ομώνυμος δείχνει το πατρώνυμο, ο κοινός σύντομος τύπος δείχνει ολόκληρο το όνομα', () => {
    const mk = (id: number, last: string, first: string, father: string) => ({ id, last, first, father, active: true }) as Person;
    const a = mk(1, 'ΑΡΒΑΝΙΤΗΣ', 'ΑΠΟΣΤΟΛΟΣ', 'ΓΕΩΡΓΙΟΣ'), b = mk(2, 'ΑΡΒΑΝΙΤΗΣ', 'ΑΝΔΡΕΑΣ', 'ΝΙΚΟΣ'), c = mk(3, 'ΖΕΤΑΣ', 'ΚΩΣΤΑΣ', 'ΠΑΝΟΣ');
    const twins = twinShorts([a, b, c]);
    expect(seatName(a, twins)).toContain('ΑΠΟΣΤΟΛΟΣ');
    expect(seatName(b, twins)).toContain('ΑΝΔΡΕΑΣ');
    expect(seatName(c, twins)).toBe('ΖΕΤΑΣ Κ.');
  });
  it('«Γιατί πρώτος» για τον πρώτο, «Σειρά» για τους άλλους, μία γραμμή για καθέναν', () => {
    const s = fakeState(12);
    const ids = [2, 3, 4];
    const m = orderWhy(s, D, ids);
    expect(m.get(2)).toMatch(/^Γιατί πρώτος: /);
    expect(m.get(3)).toMatch(/^Σειρά: /);
    expect([...m.values()].every((t) => !t.includes('\n'))).toBe(true);
    // a man with an ΕΥ that ended 2 days ago: the line says it (Q2)
    const t: AppState = { ...s, statuses: [{ id: 'k', pid: 3, type: 'EY' as const, from: '2026-11-01', to: '2026-11-02' }] };
    expect(orderWhy(t, D, ids).get(3)).toContain('είχε ΕΥ 01/11–02/11');
  });
});
