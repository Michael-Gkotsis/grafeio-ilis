// biome-ignore-all format: dense test code, one line per check
// PR 2.4: «Χωρίς υπηρεσία ως…» / «Χωρίς ένοπλη υπηρεσία ως…» για πολλούς (P-251, P-262), οι νέοι ξεκινούν από τον μέσο όρο (P-261),
// «N από M θέσεις σε άτομα χωρίς υπηρεσία ακόμα» (P-261, P-037), ο μήνας από θαλάμους (P-242 a, P-259 c), η πρώτη συμπλήρωση
// απλωμένη στους θαλάμους (P-034), «χωρίς αριθμό όπλου» χωριστά (P-255 d), «Πρότεινε για τις κενές» που ρωτά (R3-2). Μόνο ψεύτικα ονόματα.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import { addDays } from '../src/shared/dates';
import { capBlock, fairCompare, fairOf, guardUnavailable, seedRank, fillDay, offDayBlock, personMap, postsOn } from '../src/shared/rules';
import { fillStep } from '../src/core/cadre/monthFill';
import { freshLine, freshSeats, noDutyYet } from '../src/core/duty/noDutyYet';
import { postBy } from '../src/core/duty/posts';
import { stayClashes } from '../src/core/commands/handlers/stayNext';
import { NO_WEAPON_TXT } from '../src/core/duty/weaponWarn';
import { fillToast, isWeaponWhy, labelMap, warnCount, warnKinds, warnSplit } from '../src/renderer/entities/fill-warn';
import { postsOf } from '../src/shared/rules';
import { skipManyMiss, skipManyNote, skipManyToast } from '../src/renderer/features/skip-many/model/skipManyView';
import { fakeState } from './fixtures';
import type { AppState } from '../src/shared/domain';

const T = '2026-12-01'; // Τρίτη
const ctx = { today: T, newId: (() => { let i = 0; return () => 'n' + ++i; })() };
const run = (s: AppState, c: Command) => apply(s, c, ctx).state;
const days = (n: number, from = T) => Array.from({ length: n }, (_, i) => addDays(from, i));
const idsOfRoom = (s: AppState, room: number) => s.people.filter((p) => p.room === room).map((p) => p.id);
// the phase with armed duties (σκοπιά…): the default one has none
const spen = (s: AppState): AppState => ({ ...s, settings: { ...s.settings, phase: 'spen' } });
const holders = (s: AppState, ds: string[]) => ds.flatMap((d) => Object.entries(s.guards[d] || {}));

describe('«Χωρίς υπηρεσία ως…»: η εντολή skipMany', () => {
  it('μία εντολή δίνει σε όλους εξαίρεση από σήμερα ως την ημερομηνία, και η κάρτα (η λίστα εξαιρέσεων) τη λέει', () => {
    const s = run(fakeState(40), { t: 'skipMany', pids: [3, 4, 5], to: '2026-12-05' });
    const k = s.people.find((p) => p.id === 3)!.skips![0];
    expect(k).toMatchObject({ from: T, to: '2026-12-05', grp: true });
    expect(k.armed).toBeUndefined();
    expect(s.people.find((p) => p.id === 6)!.skips).toBeUndefined();
    expect(offDayBlock(s, T, 3)).toBe('Χωρίς υπηρεσία ως 05/12');
    expect(offDayBlock(s, '2026-12-05', 4)).toBe('Χωρίς υπηρεσία ως 05/12');
    expect(offDayBlock(s, '2026-12-06', 3)).toBeNull(); // τελειώνει μόνη της
  });
  it('σφάλματα: κανείς, χωρίς μέρα, μέρα πριν από σήμερα', () => {
    const s = fakeState(10);
    expect(() => run(s, { t: 'skipMany', pids: [], to: '2026-12-05' })).toThrow();
    expect(() => run(s, { t: 'skipMany', pids: [1], to: '' as never })).toThrow();
    expect(() => run(s, { t: 'skipMany', pids: [1], to: '2026-11-30' })).toThrow();
  });
  it('μόνο ένοπλες: οι ένοπλες θέσεις κλείνουν με τον λόγο «Χωρίς ένοπλη ως 05/02», οι άοπλες όχι', () => {
    const s = run(spen(fakeState(40)), { t: 'skipMany', pids: [3], to: '2026-12-05', armed: true });
    const ps = postsOn(s.settings, T);
    const armed = ps.find((x) => x.armed && x.kind !== 'ly')!;
    const unarmed = ps.find((x) => !x.armed && x.kind !== 'ly')!;
    expect(capBlock(s, T, 3, armed)).toBe('Χωρίς ένοπλη ως 05/12');
    expect(capBlock(s, T, 3, unarmed)).toBeNull();
    expect(guardUnavailable(s, T, 3, armed.k)).toContain('Χωρίς ένοπλη ως 05/12'); // the seat picker and the swaps read this
    expect(offDayBlock(s, T, 3)).toBeNull(); // χωρίς θέση δεν είναι μέρα εκτός υπηρεσίας
    expect(capBlock(s, '2026-12-06', 3, armed)).toBeNull();
    expect(s.people.find((p) => p.id === 3)!.skips![0].fresh).toBeUndefined();
  });
  it('η αλλαγή ημερομηνιών με setSkip κρατά τα σημάδια της ομαδικής εξαίρεσης', () => {
    const s = run(fakeState(10), { t: 'skipMany', pids: [2], to: '2026-12-05', armed: true });
    const id = s.people.find((p) => p.id === 2)!.skips![0].id;
    const r = run(s, { t: 'setSkip', pid: 2, id, from: T, to: '2026-12-09' });
    expect(r.people.find((p) => p.id === 2)!.skips![0]).toMatchObject({ grp: true, armed: true, to: '2026-12-09' });
  });
  it('οι κενές θέσεις και οι υπηρεσίες που έχει ήδη μπαίνουν στο κείμενο της ιστορίας', () => {
    let s = run(fakeState(40), { t: 'autofill', date: T });
    const pid = Object.values(s.guards[T])[0];
    const r = apply(s, { t: 'skipMany', pids: [pid], to: '2026-12-05' }, ctx);
    expect(r.text).toContain('Έχουν ήδη 1 θέση ως 05/12');
    s = r.state;
    expect(s.people.find((p) => p.id === pid)!.skips![0].fresh).toBeUndefined(); // έχει ήδη υπηρεσία: όχι «φρέσκος»
  });
  it('ένας που δεν έχει υπηρεσία ακόμα παίρνει fresh, μόνο όταν δεν είναι μόνο για ένοπλες', () => {
    const s = fakeState(40);
    expect(run(s, { t: 'skipMany', pids: [3], to: '2026-12-05' }).people.find((p) => p.id === 3)!.skips![0].fresh).toBe(true);
    expect(run(s, { t: 'skipMany', pids: [3], to: '2026-12-05', armed: true }).people.find((p) => p.id === 3)!.skips![0].fresh).toBeUndefined();
  });
});

describe('Όλες οι συμπληρώσεις το τηρούν', () => {
  it('συμπλήρωση μέρας και μήνα (fillStep): όσοι είναι χωρίς υπηρεσία δεν παίρνουν θέση, μετά την ημερομηνία παίρνουν', () => {
    const base = fakeState(60);
    const room3 = idsOfRoom(base, 3);
    const s = run(base, { t: 'skipMany', pids: room3, to: '2026-12-05' });
    let st = s;
    for (const d of days(7)) st = fillStep(st, d).state;
    expect(holders(st, days(5)).filter(([, id]) => room3.includes(id))).toEqual([]);
    expect(holders(st, days(2, '2026-12-06')).some(([, id]) => room3.includes(id))).toBe(true);
    // ίδιο για τη μία μέρα (εντολή autofill)
    expect(holders(run(s, { t: 'autofill', date: T }), [T]).filter(([, id]) => room3.includes(id))).toEqual([]);
  });
  it('μόνο ένοπλες: παίρνουν θέσεις αλλά όχι ένοπλες', () => {
    const base = spen(fakeState(60));
    const room3 = idsOfRoom(base, 3);
    let st = run(base, { t: 'skipMany', pids: room3, to: '2026-12-09', armed: true });
    for (const d of days(6)) st = fillStep(st, d).state;
    expect(holders(st, days(6)).some(([k]) => postBy(st, k)!.armed)).toBe(true); // there are armed seats
    const mine = holders(st, days(6)).filter(([, id]) => room3.includes(id));
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every(([k]) => !postBy(st, k)!.armed)).toBe(true);
  });
  it('«Μόνο από θαλάμους…» στον μήνα: το fillStep παίρνει θαλάμους για κάθε μέρα', () => {
    let st = fakeState(80);
    const room = (id: number) => personMap(st.people).get(id)!.room;
    for (const d of days(3)) st = fillStep(st, d, [2, 5]).state;
    const rooms = new Set(holders(st, days(3)).map(([, id]) => room(id)));
    expect([...rooms].every((r) => r === 2 || r === 5)).toBe(true);
    expect(holders(st, days(3)).length).toBeGreaterThan(10);
  });
});

describe('Οι νέοι ξεκινούν από τον μέσο όρο όταν τελειώσει το «Χωρίς υπηρεσία ως…» (μόνο με τον κανόνα)', () => {
  const prep = (newAvg: boolean) => {
    let s = fakeState(40);
    s = { ...s, rules: { ...s.rules, ...(newAvg ? { newAvg: true } : {}) } };
    const recruits = [31, 32, 33, 34, 35, 36, 37, 38, 39, 40];
    s = run(s, { t: 'skipMany', pids: recruits, to: '2026-12-10' });
    for (const d of days(10)) s = fillStep(s, d).state;
    return { s, recruits };
  };
  it('με τον κανόνα: από 11/12 έχουν τον μέσο όρο των άλλων, πριν από αυτή τη μέρα 0', () => {
    const { s } = prep(true);
    expect(fairOf(s, 31, '2026-12-10')).toMatchObject({ total: 0 });
    const f = fairOf(s, 31, '2026-12-11');
    expect(f.avg).toBe(true);
    expect(f.total).toBeGreaterThan(0);
    expect(f.total).toBeGreaterThan(fairOf(s, 31, '2026-12-10').total);
  });
  it('χωρίς τον κανόνα: δεν αλλάζει τίποτα στη μέτρηση', () => {
    const { s } = prep(false);
    const f = fairOf(s, 31, '2026-12-11');
    expect(f.avg).toBeUndefined();
    expect(f.total).toBe(0);
  });
  it('όποιος είχε ήδη υπηρεσία δεν ξεκινά από τον μέσο όρο (δεν γράφεται fresh)', () => {
    const { s } = prep(true);
    const old = s.people.find((p) => p.id === 1)!;
    const r = run(s, { t: 'skipMany', pids: [1], to: '2026-12-20' });
    expect(old.skips).toBeUndefined();
    expect(r.people.find((p) => p.id === 1)!.skips![0].fresh).toBeUndefined();
    expect(fairOf(r, 1, '2026-12-21').avg).toBeUndefined();
  });
});

describe('«N από M θέσεις πήγαν σε άτομα χωρίς υπηρεσία ακόμα»', () => {
  it('ορισμός: καμία θέση πριν στο ημερολόγιο, στο ιστορικό ή στο «Υπηρεσίες που έκανε ήδη»', () => {
    const s = fakeState(40);
    expect(noDutyYet(s, 7)).toBe(true);
    expect(noDutyYet({ ...s, baseline: { 7: { th: 2 } } }, 7)).toBe(false);
    const after = run(s, { t: 'autofill', date: addDays(T, 5) }); // και μια μελλοντική θέση μετρά
    const pid = Object.values(after.guards[addDays(T, 5)])[0];
    expect(noDutyYet(after, pid)).toBe(false);
  });
  it('η πρώτη συμπλήρωση: όλες οι θέσεις σε άτομα χωρίς υπηρεσία· η επόμενη μέρα λιγότερες', () => {
    const s = fakeState(40);
    const one = run(s, { t: 'autofill', date: T });
    const r1 = freshSeats(s, one, [T]);
    expect(r1.m).toBeGreaterThan(10);
    expect(r1.n).toBe(r1.m);
    expect(freshLine(r1)).toBe(`${r1.n} από ${r1.m} θέσεις πήγαν σε άτομα χωρίς υπηρεσία ακόμα`);
    // 35 άτομα με «Υπηρεσίες που έκανε ήδη», 5 χωρίς: η σειρά δικαιοσύνης τους βάζει πρώτους, οι υπόλοιπες θέσεις πάνε στους άλλους
    const old = { ...s, baseline: Object.fromEntries(Array.from({ length: 35 }, (_, i) => [i + 1, { th: 3 }])) };
    const r2 = freshSeats(old, run(old, { t: 'autofill', date: T }), [T]);
    expect(r2.n).toBeGreaterThan(0);
    expect(r2.n).toBeLessThan(r2.m);
    expect(freshLine({ n: 0, m: 5 })).toBe('');
    expect(freshLine({ n: 1, m: 1 })).toBe('1 από 1 θέση πήγε σε άτομα χωρίς υπηρεσία ακόμα');
  });
});

describe('P-034 (Michael 8/12): with no history the first fill goes round the rooms in list order', () => {
  const mk = (pid: number, rr?: number) => ({ pid, rr, total: 0, hol: 0, byKind: {}, byType: {}, lastBefore: '', lastHolBefore: '' });
  it('men with equal history and no round key are still ordered by seedRank(date, pid)', () => {
    const cmp = fairCompare(false, 'th', T);
    const ids = Array.from({ length: 16 }, (_, i) => i + 1);
    const sorted = [...ids].sort((a, b) => cmp(mk(a), mk(b)));
    expect(sorted).toEqual([...ids].sort((a, b) => seedRank(T, a) - seedRank(T, b)));
    expect(sorted).not.toEqual(ids);
  });
  it('the first fill of 120 men with no history no longer takes most of them from the end of the list', () => {
    const ids = Object.values(fillDay(fakeState(120), T).guards[T]).filter((id) => id > 0);
    expect(ids.filter((id) => id > 60).length).toBeLessThanOrEqual(ids.length / 2);
  });
});

describe('P-255 (d): «Χωρίς αριθμό όπλου» χωριστά από «Χωρίς άλλη επιλογή»', () => {
  const W = 'ΚΑΡΑΛΗΣ Ν. (Σκοπός 3ης σκοπιάς): ' + NO_WEAPON_TXT;
  const F = 'ΚΑΡΑΛΗΣ Ν. (Θαλαμοφύλακας 1ος): ΕΟ: σκοπιά μόνο αν δεν υπάρχει άλλος';
  it('το κείμενο του όπλου δεν μετρά ως «χωρίς άλλη επιλογή»', () => {
    expect(isWeaponWhy(W)).toBe(true);
    expect(isWeaponWhy(F)).toBe(false);
    expect(warnSplit([W, W, F])).toEqual({ forced: [F], weapon: [W, W], empty: [] });
    expect(warnCount([W, W, F])).toBe('1 χωρίς άλλη επιλογή, 2 χωρίς αριθμό όπλου');
    expect(warnCount([W])).toBe('1 χωρίς αριθμό όπλου');
    expect(warnKinds([W, F]).forced).toEqual([W, F]); // η παλιά συνάρτηση μένει όπως ήταν
  });
  it('το μήνυμα πολλών ημερών κρατά ΟΛΕΣ τις γραμμές και λέει τον αριθμό στον τίτλο', () => {
    const lines = Array.from({ length: 18 }, (_, i) => `0${1 + (i % 3)}/12 ΚΑΡΑΛΗΣ Ν. (Σκοπός ${i}): ${NO_WEAPON_TXT}`);
    const t = fillToast('x', 'Υπηρεσίες: αυτόματη συμπλήρωση 72 θέσεων. Χωρίς άλλη επιλογή: ' + lines.join('· '), 72, labelMap([]));
    expect(t.items).toHaveLength(18);
    expect(t.title).toBe('Συμπληρώθηκαν 72 θέσεις, 18 χωρίς αριθμό όπλου');
  });
});

describe('«Πρότεινε για τις κενές»: μέρες που έχουν άλλη ομάδα (R3-2)', () => {
  const NEXT = addDays(T, 4);
  const BLOCK = 'th';
  const prep = () => {
    let s = run(fakeState(120), { t: 'editBlock', phase: 'sven', id: BLOCK, name: '', hrs: {}, stay: { days: 4, from: T, at: '10:00' } });
    s = run(s, { t: 'autofillRange', dates: days(4) });
    const k0 = postsOf(s.settings).filter((x) => x.block === BLOCK)[0].k;
    const p0 = Object.values(run(s, { t: 'stayNext', date: NEXT, block: BLOCK }).guards[NEXT])[0];
    const other = s.people.filter((p) => !p.post).map((p) => p.id).find((id) => id !== p0 && !holders(s, Object.keys(s.guards)).some(([, h]) => h === id))!;
    return { s: run(s, { t: 'assign', date: addDays(NEXT, 1), k: k0, pid: other }), k0, other };
  };
  it('χωρίς replace η μέρα της άλλης ομάδας μένει· η λίστα των συγκρούσεων την ονομάζει', () => {
    const { s, k0, other } = prep();
    const r = run(s, { t: 'stayNext', date: NEXT, block: BLOCK });
    expect(r.guards[addDays(NEXT, 1)][k0]).toBe(other);
    const c = stayClashes(s, NEXT, BLOCK, T);
    expect(c.map((x) => x.date)).toContain(addDays(NEXT, 1));
    expect(c.every((x) => x.from && x.to)).toBe(true);
  });
  it('με replace η μέρα παίρνει τον νέο, το κείμενο λέει ποιες άλλαξαν, μία εντολή', () => {
    const { s, k0, other } = prep();
    const res = apply(s, { t: 'stayNext', date: NEXT, block: BLOCK, replace: true }, ctx);
    const first = res.state.guards[NEXT][k0];
    expect(first).not.toBe(other);
    expect(res.state.guards[addDays(NEXT, 1)][k0]).toBe(first);
    expect(res.text).toContain('Άλλαξαν ' + addDays(NEXT, 1).slice(8) + '/12');
  });
});

describe('Τα κείμενα του παραθύρου', () => {
  it('κλειστό κουμπί: χωρίς στρατιώτες, χωρίς μέρα, μέρα πριν από σήμερα', () => {
    expect(skipManyMiss('2026-12-05', T, 0)).toBe('Τίκαρε πρώτα στρατιώτες');
    expect(skipManyMiss('', T, 3)).toBe('Βάλε ως ποια μέρα');
    expect(skipManyMiss('2026-11-30', T, 3)).toBe('Η μέρα είναι πριν από σήμερα');
    expect(skipManyMiss('2026-12-05', T, 3)).toBe('');
  });
  it('η σημείωση λέει «από dd/mm από τον μέσο όρο» μόνο με τον κανόνα και μόνο για «καμία υπηρεσία»', () => {
    expect(skipManyNote('all', '2026-02-05', true)).toContain('από τον μέσο όρο από 06/02');
    expect(skipManyNote('all', '2026-02-05', false)).toContain('είναι κλειστός');
    expect(skipManyNote('armed', '2026-02-05', true)).not.toContain('μέσο όρο');
    expect(skipManyToast('armed', '2026-02-05', 170)).toContain('Χωρίς ένοπλη υπηρεσία ως 05/02: 170 στρατιώτες');
  });
});
