// biome-ignore-all format: dense test code, one line per check
// PR 2.6 (P-106, P-107, P-255 c): «Έγκριση επιλεγμένων» = ONE command; the note «Έχει υπηρεσία …» before the approval;
// the seats that emptied. Μόνο ψεύτικα ονόματα.
import { describe, expect, it } from 'vitest';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { approvedOf, dutyNote, seatLosses, stillEmpty, takenNote } from '../src/renderer/widgets/requests/model/duties';
import { fakeState } from './fixtures';

const TODAY = '2026-11-02', D = '2026-11-04', D2 = '2026-11-05';
let seq = 0;
const ctx: Ctx = { today: TODAY, newId: () => 'q' + ++seq };
const run = (s: AppState, c: Command) => apply(s, c, ctx).state;
const ask = (s: AppState, pid: number, from = D, to = D2) => run(s, { t: 'addRequest', req: { pid, date: D, text: '', leave: { type: 'LEAVE', kind: 'Κανονική', from, to } } as any });
const world = (): AppState => { const s = fakeState(8); return { ...s, guards: { [D]: { th1: 2 } } }; };

describe('Έγκριση επιλεγμένων', () => {
  it('μία εντολή εγκρίνει όλες: άδειες για όλους, αιτήσεις με απόφαση', () => {
    let s = ask(ask(ask(world(), 2), 3), 4);
    const ids = s.requests.map((r) => r.id);
    const r = apply(s, { t: 'approveMany', ids }, ctx);
    expect(r.state.requests.every((x) => x.decision === 'ok' && x.sid)).toBe(true);
    expect(r.state.statuses.filter((x) => x.type === 'LEAVE')).toHaveLength(3);
    expect(r.text).toBe('Εγκρίθηκαν 3 αιτήσεις');
    // the same as three single approvals
    for (const id of ids) s = run(s, { t: 'decideRequest', id, ok: true });
    expect(r.state.statuses.map((x) => [x.pid, x.from, x.to])).toEqual(s.statuses.map((x) => [x.pid, x.from, x.to]));
  });
  it('μια αίτηση που δεν γίνεται μένει έξω και ονομάζεται· αν δεν γίνεται καμία, η εντολή αποτυγχάνει', () => {
    let s = ask(ask(world(), 2), 3);
    const [a, b] = s.requests.map((r) => r.id);
    s = run(s, { t: 'decideRequest', id: a, ok: true });
    const r = apply(s, { t: 'approveMany', ids: [a, b] }, ctx);
    expect(r.text).toMatch(/^Εγκρίθηκε 1 αίτηση\. Δεν έγιναν: /);
    expect(() => apply(r.state, { t: 'approveMany', ids: [a, b] }, ctx)).toThrow(/ήδη/);
    expect(() => apply(s, { t: 'approveMany', ids: [] }, ctx)).toThrow();
    // the screen answers only the one the command really approved
    const rs = s.requests;
    expect(approvedOf(s, rs, r.text).map((x) => x.id)).toEqual([b]);
    expect(approvedOf(s, rs, 'Εγκρίθηκαν 2 αιτήσεις')).toHaveLength(2);
  });
});

describe('οι θέσεις που αδειάζουν', () => {
  it('πριν την έγκριση: «Έχει υπηρεσία 04/11 …»· μετά, η θέση που έμεινε κενή φαίνεται ως το γεμίσει κάποιος', () => {
    let s = ask(world(), 2);
    const losses = seatLosses(s, s.requests[0], TODAY);
    expect(losses).toHaveLength(1);
    expect(losses[0]).toMatchObject({ pid: 2, date: D, k: 'th1' });
    expect(dutyNote(losses)).toBe('Έχει υπηρεσία 04/11 ' + losses[0].label);
    expect(stillEmpty(s, losses)).toHaveLength(0); // he still holds it
    s = run(s, { t: 'decideRequest', id: s.requests[0].id, ok: true });
    expect(stillEmpty(s, losses)).toHaveLength(1);
    s = { ...s, guards: { [D]: { th1: 5 } } };
    expect(stillEmpty(s, losses)).toHaveLength(0);
  });
  it('άδεια χωρίς υπηρεσία δεν έχει σημείωση· πολλές θέσεις: τρεις και «και N ακόμα»', () => {
    const s = ask(world(), 3);
    expect(seatLosses(s, s.requests[0], TODAY)).toEqual([]);
    expect(dutyNote([])).toBe('');
    const l = (i: number) => ({ pid: 1, date: '2026-11-0' + i, k: 'k' + i, label: 'Σ' + i });
    expect(dutyNote([l(1), l(2), l(3), l(4), l(5)])).toBe('Έχει υπηρεσίες 01/11 Σ1, 02/11 Σ2, 03/11 Σ3 και 2 ακόμα');
  });
  it('οι μέρες της ίδιας άδειας φέτος: όσες έχει ήδη και με αυτή', () => {
    let s = ask(world(), 2);
    s = run(s, { t: 'declare', cmd: { type: 'LEAVE', kind: 'Κανονική', pids: [2], from: '2026-09-01', to: '2026-09-05' } as any });
    expect(takenNote(s, s.requests[0])).toBe('Κανονική 2026: 5 μέρες, με αυτή 7');
  });
});
