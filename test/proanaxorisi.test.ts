// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// Προαναχώρηση άδειας στρατιώτη (Michael, 28/11): φεύγει πριν από την επίσημη πρώτη μέρα. Μόνο ψεύτικα ονόματα.
import { describe, it, expect } from 'vitest';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import type { AppState, Status } from '../src/shared/domain';
import { addDays } from '../src/shared/dates';
import { isPreDay, lvStart, preOf, PRE_CODE, rangeHm } from '../src/shared/hours';
import { hkaiLeaveLines, hkaiReqLines, hkRange, lineText } from '../src/shared/hkaiText';
import { leaveText } from '../src/shared/weekend';
import { dm } from '../src/shared/dates';
import { stText } from '../src/shared/reports';
import { autoCell } from '../src/shared/imer';
import { dayCode } from '../src/shared/dayCode';
import { outBlock, statusesOn, strengthOf } from '../src/shared/rules';
import { strengthView } from '../src/shared/strengthView';
import { fakeState } from './fixtures';

const TODAY = '2026-11-28';
const EARLY = '2026-11-30', FIRST = '2026-12-01', LAST = '2026-12-07';   // Δευτέρα 30/11, Τρίτη 01/12
let seq = 0;
const ctx: Ctx = { today: TODAY, newId: () => 'p' + ++seq };
const run = (s: AppState, c: Command) => apply(s, c, ctx).state;
const base = (): AppState => fakeState(12);
const declare = (s: AppState, x: Record<string, unknown> = {}) => run(s, { t: 'declare', cmd: { type: 'LEAVE', pids: [1], from: EARLY, to: LAST, leaveFrom: FIRST, fromTime: '14:00', toTime: '22:00', kind: 'Κανονική', ...x } as any });
// η δουλειά που κάνει σήμερα ο χρήστης: δεύτερη άδεια από την πρώτη μέρα, με ώρα
const workaround = (s: AppState) => run(s, { t: 'declare', cmd: { type: 'LEAVE', pids: [1], from: EARLY, to: LAST, fromTime: '14:00', toTime: '22:00', kind: 'Κανονική' } });

describe('προαναχώρηση: βοηθητικές', () => {
  it('lvStart / preOf / isPreDay', () => {
    const st: Status = { id: 'a', pid: 1, type: 'LEAVE', from: EARLY, to: LAST, leaveFrom: FIRST, fromTime: '14:00' };
    expect(lvStart(st)).toBe(FIRST); expect(preOf(st)).toEqual({ date: EARLY, time: '14:00' });
    expect(isPreDay(st, EARLY)).toBe(true); expect(isPreDay(st, FIRST)).toBe(false); expect(isPreDay(st, '2026-11-29')).toBe(false);
    const plain: Status = { id: 'b', pid: 1, type: 'LEAVE', from: EARLY, to: LAST };
    expect(lvStart(plain)).toBe(EARLY); expect(preOf(plain)).toBeNull(); expect(isPreDay(plain, EARLY)).toBe(false);
    expect(preOf({ from: EARLY, leaveFrom: EARLY })).toBeNull();
  });
});

describe('προαναχώρηση: δήλωση', () => {
  it('γράφει from = αναχώρηση, leaveFrom = επίσημη μέρα', () => {
    const s = declare(base());
    expect(s.statuses[0]).toMatchObject({ from: EARLY, fromTime: '14:00', to: LAST, toTime: '22:00', leaveFrom: FIRST });
  });
  it('ίδια μέρα με το «από» = καμία προαναχώρηση (δεν γράφεται leaveFrom)', () => {
    expect(declare(base(), { leaveFrom: EARLY }).statuses[0].leaveFrom).toBeUndefined();
  });
  it('ελέγχους: πριν από το «από», ως 3 μέρες, μετά το «έως»', () => {
    expect(() => declare(base(), { leaveFrom: '2026-11-29' })).toThrow(/πρέπει να είναι πριν/);
    expect(() => declare(base(), { from: '2026-11-27', leaveFrom: FIRST })).toThrow(/ως 3 μέρες/);
    expect(() => declare(base(), { from: '2026-11-28', leaveFrom: FIRST })).not.toThrow();
    expect(() => declare(base(), { to: '2026-11-30', from: '2026-11-29', leaveFrom: FIRST })).toThrow(/μετά το «έως»/);
  });
  it('άλλα είδη (αναρρωτική) αγνοούν το πεδίο', () => {
    expect(declare(base(), { type: 'SICK', kind: undefined }).statuses[0].leaveFrom).toBeUndefined();
  });
  it('η ώρα προαναχώρησης είναι προαιρετική', () => {
    const s = declare(base(), { fromTime: undefined });
    expect(s.statuses[0].fromTime).toBeUndefined(); expect(preOf(s.statuses[0])).toEqual({ date: EARLY });
  });
});

describe('προαναχώρηση: κανόνες όπως η άδεια από την πρώτη μέρα με ώρα', () => {
  it('απουσία, έξοδος, δύναμη: ίδια με τη λύση «δεύτερη μέρα»', () => {
    const a = declare(base()), b = workaround(base());
    for (let d = '2026-11-27'; d <= '2026-12-09'; d = addDays(d, 1)) {
      expect(outBlock(a, d, 1), d).toBe(outBlock(b, d, 1));
      expect(strengthOf(a, d), d).toEqual(strengthOf(b, d));
      expect(statusesOn(a.statuses, 1, d).map(x => x.type), d).toEqual(statusesOn(b.statuses, 1, d).map(x => x.type));
    }
  });
});

describe('προαναχώρηση: κείμενα', () => {
  const st = (): Status => declare(base()).statuses[0];
  it('hkRange και rangeHm', () => {
    expect(hkRange(st())).toBe('ΑΠΟ ΤΡΙ 01 ΔΕΚ 26 ΕΩΣ ΔΕΥ 07 ΔΕΚ 26 22:00 ΜΕ ΠΡΟΑΝΑΧΩΡΗΣΗ ΔΕΥ 30 ΝΟΕ 26 14:00');
    expect(hkRange({ ...st(), fromTime: undefined, toTime: undefined })).toBe('ΑΠΟ ΤΡΙ 01 ΔΕΚ 26 ΕΩΣ ΔΕΥ 07 ΔΕΚ 26 ΜΕ ΠΡΟΑΝΑΧΩΡΗΣΗ ΔΕΥ 30 ΝΟΕ 26');
    expect(rangeHm(st(), dm)).toBe('01/12–07/12 22:00 (προαναχώρηση 30/11 14:00)');
    // χωρίς προαναχώρηση όπως πριν
    expect(hkRange({ from: EARLY, to: LAST, fromTime: '14:00', toTime: '22:00' })).toBe('ΑΠΟ ΔΕΥ 30 ΝΟΕ 26 14:00 ΕΩΣ ΔΕΥ 07 ΔΕΚ 26 22:00');
  });
  it('3. ΑΔΕΙΕΣ: η γραμμή μπαίνει στην ΗΚΑΙ της μέρας προαναχώρησης', () => {
    const s = declare(base()); s.hkaiManual = { [EARLY]: { cells: {}, text: {}, lv: true }, [FIRST]: { cells: {}, text: {}, lv: true } } as any;
    const l = hkaiLeaveLines(s, EARLY).map(lineText);
    expect(l).toHaveLength(1);
    expect(l[0]).toMatch(/ΑΠΟ ΤΡΙ 01 ΔΕΚ 26 ΕΩΣ ΔΕΥ 07 ΔΕΚ 26 22:00 ΜΕ ΠΡΟΑΝΑΧΩΡΗΣΗ ΔΕΥ 30 ΝΟΕ 26 14:00\.$/);
    expect(hkaiLeaveLines(s, FIRST)).toHaveLength(0);
  });
  it('5. ΑΙΤΗΣΕΙΣ: ίδιο κείμενο στο τέλος', () => {
    let s = base();
    s = run(s, { t: 'addRequest', req: { pid: 1, date: EARLY, text: '', leave: { type: 'LEAVE', from: EARLY, to: LAST, fromTime: '14:00', toTime: '22:00', leaveFrom: FIRST } } });
    s.hkaiManual = { [EARLY]: { cells: {}, text: {}, lv: true } } as any;
    expect(hkaiReqLines(s, EARLY).map(lineText).join(' ')).toMatch(/ΜΕ ΠΡΟΑΝΑΧΩΡΗΣΗ ΔΕΥ 30 ΝΟΕ 26 14:00/);
  });
  it('Εξοδούχοι: παρατήρηση', () => {
    expect(leaveText(st())).toBe('ΠΡΟΑΝΑΧΩΡΗΣΗ Δευτέρα 30/11 14:00 (ΑΔΕΙΑ ΑΠΟ Τρίτη 01/12)');
    expect(leaveText({ from: EARLY, fromTime: '14:00' })).toBe('ΑΔΕΙΑ ΑΠΟ Δευτέρα 30/11 14:00');
  });
  it('Έντυπα: {ΑΠΟ}, {ΗΜΕΡΕΣ}, {ΜΕΝΟΥΝ}, {ΠΡΟΑΝΑΧΩΡΗΣΗ}', () => {
    const x = st();
    expect(stText(x, '{ΑΠΟ}-{ΕΩΣ}')).toBe('01/12-07/12');
    expect(stText(x, '{ΗΜΕΡΕΣ}')).toBe('7');
    expect(stText(x, '{ΜΕΝΟΥΝ}', undefined, EARLY)).toBe('7');
    expect(stText(x, '{ΠΡΟΑΝΑΧΩΡΗΣΗ}')).toBe('30/11 14:00');
    expect(stText({ ...x, leaveFrom: undefined }, '{ΠΡΟΑΝΑΧΩΡΗΣΗ}')).toBe('');
    expect(stText({ ...x, leaveFrom: undefined }, '{ΑΠΟ}')).toBe('30/11');
  });
});

describe('προαναχώρηση: κωδικός μέρας', () => {
  it('ΠΡΟΑΝ. τη μέρα προαναχώρησης, Κ.Α τις επόμενες· μετρά Α (Michael, 1/12)', () => {
    const s = declare(base()); const p = s.people[0];
    expect(dayCode(s, p, EARLY)).toBe(PRE_CODE); expect(dayCode(s, p, FIRST)).toBe('Κ.Α');
    expect(autoCell(s, p, EARLY)).toMatchObject({ code: PRE_CODE, count: 'A' });
    expect(autoCell(s, p, FIRST)).toMatchObject({ code: 'Κ.Α', count: 'A' });
  });
  it('ο κωδικός αλλάζει από τα «Κωδικοί…»', () => {
    const s = declare(base()); s.settings.imer = { codes: { [PRE_CODE]: { code: 'ΠΡ', count: 'P' } } };
    expect(autoCell(s, s.people[0], EARLY)).toMatchObject({ code: 'ΠΡ', count: 'P' });
  });
});

describe('προαναχώρηση: Δύναμη / Σήμερα', () => {
  it('το κείμενο δείχνει προαναχώρηση με ώρα την πρώτη μέρα και την επίσημη άδεια', () => {
    const s = declare(base());
    const v = strengthView(s, EARLY, 15 * 60);
    const rows = Object.values(v.cats).flatMap(c => c.groups.flatMap(g => g.rows)).filter(r => r.p.id === 1);
    expect(rows[0].what).toContain('προαναχώρηση 14:00'); expect(rows[0].range).toBe('01/12–07/12 22:00');
  });
});

describe('προαναχώρηση: Ώρες και κατεύθυνση (setTimes)', () => {
  it('προσθέτει, αλλάζει και αφαιρεί την προαναχώρηση', () => {
    let s = run(base(), { t: 'declare', cmd: { type: 'LEAVE', pids: [1], from: FIRST, to: LAST, kind: 'Κανονική' } });
    const id = s.statuses[0].id;
    s = run(s, { t: 'setTimes', id, fromTime: '14:00', toTime: '', preFrom: EARLY });
    expect(s.statuses[0]).toMatchObject({ from: EARLY, leaveFrom: FIRST, fromTime: '14:00' });
    s = run(s, { t: 'setTimes', id, fromTime: '09:00', toTime: '', preFrom: '2026-11-29' });
    expect(s.statuses[0]).toMatchObject({ from: '2026-11-29', leaveFrom: FIRST, fromTime: '09:00' });
    s = run(s, { t: 'setTimes', id, fromTime: '', toTime: '', preFrom: '' });
    expect(s.statuses[0].from).toBe(FIRST); expect(s.statuses[0].leaveFrom).toBeUndefined();
    expect(() => run(s, { t: 'setTimes', id, fromTime: '', toTime: '', preFrom: '2026-11-20' })).toThrow(/ως 3 μέρες/);
  });
  it('χωρίς preFrom η προαναχώρηση μένει', () => {
    let s = declare(base()); const id = s.statuses[0].id;
    s = run(s, { t: 'setTimes', id, fromTime: '15:00', toTime: '22:00' });
    expect(s.statuses[0]).toMatchObject({ from: EARLY, leaveFrom: FIRST, fromTime: '15:00' });
  });
});

describe('προαναχώρηση: αίτηση και διόρθωση', () => {
  it('«Εγκρίθηκε» δηλώνει άδεια με προαναχώρηση', () => {
    let s = run(base(), { t: 'addRequest', req: { pid: 2, date: TODAY, text: '', leave: { type: 'LEAVE', from: EARLY, to: LAST, fromTime: '14:00', leaveFrom: FIRST } } });
    expect(s.requests[0].leave).toMatchObject({ leaveFrom: FIRST });
    s = run(s, { t: 'decideRequest', id: s.requests[0].id, ok: true });
    expect(s.statuses[0]).toMatchObject({ pid: 2, from: EARLY, leaveFrom: FIRST, fromTime: '14:00' });
  });
  it('η αίτηση ελέγχει την προαναχώρηση', () => {
    expect(() => run(base(), { t: 'addRequest', req: { pid: 2, date: TODAY, text: '', leave: { type: 'LEAVE', from: '2026-11-20', to: LAST, leaveFrom: FIRST } } })).toThrow(/ως 3 μέρες/);
  });
  it('διόρθωση (replaceStatus) κρατά την προαναχώρηση', () => {
    let s = declare(base()); const id = s.statuses[0].id;
    s = run(s, { t: 'replaceStatus', id, cmds: [{ type: 'LEAVE', pids: [1], from: '2026-11-29', to: LAST, leaveFrom: FIRST, kind: 'Κανονική' }] });
    expect(s.statuses[0]).toMatchObject({ from: '2026-11-29', leaveFrom: FIRST });
  });
});
