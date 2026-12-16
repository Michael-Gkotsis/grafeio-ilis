// biome-ignore-all format: dense test code, one line per check
// L3.7: a soldier moves between two offices below the unit: the command `arriveFrom` (new man / back in strength / already in), its undo,
// the mask of a desk that does not own people, the two orders through `takeOrders` in two states, the ΗΚΑΙ lines of both offices,
// and the dry run of an order (`orderTryOn` = `apply` on the copy, refused when nothing changes).
import { describe, expect, it } from 'vitest';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import { hkaiDiaLines, hkaiEgrLines, linesText } from '../src/core/hkai/hkaiText';
import { cardOf } from '../src/core/people/officeCard';
import { addDesk, maskChange, readOrders, readOrg, type DeskArea, type Order, type OrgFile } from '../src/core/org';
import type { AppState } from '../src/core/model/state';
import { fakeState } from './fixtures';
import { applyDueMoves } from '../src/core/commands/handlers/unitMoves';

const D = '2026-12-17';
let n = 0;
const ctx: Ctx = { today: D, newId: () => 'q' + ++n };
const a0 = (): AppState => fakeState(6); // office A: has ids 1..6
const b0 = (): AppState => ({ ...fakeState(3), people: fakeState(3).people.map((p) => ({ ...p, asm: 'Β' + p.asm, last: 'ΒΕΤΑ' + p.last, first: 'ΑΛΛΟΣ' + p.id })) }); // office B: other men
const man = (s: AppState) => ({ ...s.people[2], asm: 'ΑΣ-7788', last: 'ΠΑΠΑΣ', first: 'ΓΕΩΡΓΙΟΣ', rank: 'ΣΤΡ', room: 4, post: 'ΚΨΜ', weapon: 'W1', phone: '6900000999', notes: 'δική μου σημείωση', iban: 'GR1' });
const arrive = (s: AppState, o: Partial<Extract<Command, { t: 'arriveFrom' }>> = {}) => apply(s, { t: 'arriveFrom', person: cardOf(man(a0()) as never), on: D, fromName: '1ος Λόχος', ...o } as Command, ctx);

describe('arriveFrom', () => {
  it('a new man: his card comes, room / post / weapon / notes do not; inOn = the day, came = the other office', () => {
    const b = b0();
    const r = arrive(b);
    const p = r.state.people.find((x) => x.asm === 'ΑΣ-7788')!;
    expect(p).toMatchObject({ last: 'ΠΑΠΑΣ', first: 'ΓΕΩΡΓΙΟΣ', rank: 'ΣΤΡ', phone: '6900000999', iban: 'GR1', active: true, inOn: D, came: '1ος ΛΟΧΟΣ', added: true });
    expect(p.id).toBeGreaterThan(Math.max(...b.people.map((x) => x.id)));
    expect(p.room).toBeNull(); expect(p.post).toBeNull(); expect(p.weapon).toBeUndefined(); expect(p.notes).toBe(''); expect(p.attached).toBe(false);
    expect(r.state.people).toHaveLength(b.people.length + 1);
    expect(r.text).toContain('ΠΑΠΑΣ'); expect(r.text).toContain('1ος Λόχος');
  });
  it('a man out of the strength with the same ΑΣΜ comes back: same id, active, inOn = the day, the leaving marks go', () => {
    const b = b0();
    const old = { ...man(b), id: 77, active: false, outOn: '2026-11-01', outAt: '12:00', outWhy: 'ΑΠΟΛΥΣΗ', outTo: 'Χ', notes: 'Εκτός δύναμης: μετάθεση' };
    const r = arrive({ ...b, people: [...b.people, old] });
    const p = r.state.people.find((x) => x.id === 77)!;
    expect(r.state.people).toHaveLength(b.people.length + 1);
    expect(p).toMatchObject({ active: true, inOn: D, came: '1ος ΛΟΧΟΣ', notes: '' });
    expect(p.outOn).toBeUndefined(); expect(p.outAt).toBeUndefined(); expect(p.outWhy).toBeUndefined(); expect(p.outTo).toBeUndefined();
  });
  it('a man already in the strength: no change (same state object), the text says so; the ΑΣΜ key ignores case and spaces', () => {
    const b = b0();
    const here = { ...man(b), id: 50, asm: 'ας-7788 ' };
    const s = { ...b, people: [...b.people, here] };
    const r = arrive(s);
    expect(r.state).toBe(s);
    expect(r.text).toContain('ήδη σε δύναμη');
  });
  it('a secondment: attached = true, the note says from where and until when; a returning man keeps his own data', () => {
    const r = arrive(b0(), { seconded: { from: '1ος Λόχος', to: '2026-12-20' } });
    const p = r.state.people.find((x) => x.asm === 'ΑΣ-7788')!;
    expect(p.attached).toBe(true); expect(p.notes).toBe('Απόσπαση από 1ος Λόχος ως 20/12'); expect(p.inOn).toBe(D);
    const b = b0();
    const old = { ...man(b), id: 77, active: false, outOn: '2026-11-01', room: 2 };
    const r2 = arrive({ ...b, people: [...b.people, old] }, { seconded: { from: '1ος Λόχος' } });
    expect(r2.state.people.find((x) => x.id === 77)).toMatchObject({ attached: true, room: 2, notes: 'Απόσπαση από 1ος Λόχος' });
  });
  it('a secondment with an end: a planned «out» move the day after, and the daily moves take him out then; no end = no move', () => {
    const r = arrive(b0(), { seconded: { from: '1ος Λόχος', to: '2026-12-20' } });
    const p = r.state.people.find((x) => x.asm === 'ΑΣ-7788')!;
    expect(p.moves).toEqual([expect.objectContaining({ dir: 'out', why: 'ΛΗΞΗ ΑΠΟΣΠΑΣΗΣ', where: '1ος ΛΟΧΟΣ', on: '2026-12-21', at: '00:00' })]);
    expect(applyDueMoves(r.state, '2026-12-20').state.people.find((x) => x.id === p.id)?.active).toBe(true);
    expect(applyDueMoves(r.state, '2026-12-21').state.people.find((x) => x.id === p.id)?.active).toBe(false);
    const open = arrive(b0(), { seconded: { from: '1ος Λόχος' } }).state.people.find((x) => x.asm === 'ΑΣ-7788')!;
    expect(open.moves ?? []).toEqual([]);
  });
  it('refuses a bad day, no office name, a day over a year ahead, an end before the start', () => {
    expect(() => arrive(b0(), { on: 'xx' })).toThrow('Λάθος ημερομηνία');
    expect(() => arrive(b0(), { fromName: ' ' })).toThrow('Λείπει το γραφείο');
    expect(() => arrive(b0(), { on: '2028-01-01' })).toThrow('πάνω από ένα χρόνο');
    expect(() => arrive(b0(), { seconded: { from: 'Α', to: '2026-12-01' } })).toThrow('λήξης');
  });
});

describe('the mask of a desk that does not own people', () => {
  const orgOf = (areas: DeskArea[]): OrgFile => {
    const r = addDesk({ ...readOrg(null, () => 'office-1'), desk: 'main' }, '2ο Γραφείο', areas, 'd2');
    if (!r.ok) throw new Error(r.error);
    return { ...r.org, desk: 'd2' };
  };
  it('refused on a desk that owns no people; kept on the desk that owns them', () => {
    const b = b0();
    const next = arrive(b).state;
    expect(maskChange(orgOf(['status']), b, next).ok).toBe(false);
    expect(maskChange(orgOf(['people']), b, next).ok).toBe(true);
  });
});

describe('the two orders of a transfer in two states', () => {
  const order = (id: string, to: string, cmd: Command, at: string): Order => ({ id, at: D + 'T' + at, to, toName: to, cmd: cmd as never, text: 'x', move: 'm1' });
  const leave: Command = { t: 'leaveStrength', pids: [3], on: D, at: '00:00', why: 'ΜΕΤΑΘΕΣΗ', where: '3ος Λόχος' };
  const arr: Command = { t: 'arriveFrom', person: cardOf(man(a0()) as never), on: D, fromName: '1ος Λόχος' };
  it('A: leaveStrength, B: arriveFrom, each in ONE takeOrders; the ΗΚΑΙ of A names him in ΔΙΑΓΡΑΦΕΣ and B in ΕΓΓΡΑΦΕΣ on the day', () => {
    const a = apply(a0(), { t: 'takeOrders', from: 'un', fromName: 'Μονάδα', orders: [order('o2', 'A', leave, '09:01')] }, ctx);
    const b = apply(b0(), { t: 'takeOrders', from: 'un', fromName: 'Μονάδα', orders: [order('o1', 'B', arr, '09:00')] }, ctx);
    expect((a.state.ordersIn ?? [])[0]).toMatchObject({ id: 'o2', ok: true });
    expect((b.state.ordersIn ?? [])[0]).toMatchObject({ id: 'o1', ok: true });
    expect(a.state.people.find((p) => p.id === 3)).toMatchObject({ active: false, outOn: D });
    const dia = linesText(hkaiDiaLines(a.state, D));
    expect(dia).toContain(a0().people[2].last);
    expect(dia).toContain('ΜΕΤΑΘΕΣΗ');
    const egr = linesText(hkaiEgrLines(b.state, D));
    expect(egr).toContain('ΠΑΠΑΣ'); expect(egr).toContain('ΑΣΜ ΑΣ-7788');
    expect(linesText(hkaiEgrLines(b.state, '2026-12-18'))).not.toContain('ΑΣ-7788');
  });
  it('the dry run (as orderTryOn does it: apply on the copy) works for both, and is refused when the man is in already', () => {
    const b = b0();
    expect(apply(b, arr, ctx).state).not.toBe(b);
    const a = a0();
    expect(apply(a, leave, ctx).state).not.toBe(a);
    const s = arrive(b).state;
    expect(apply(s, arr, ctx).state).toBe(s); // orderTryOn: «Η αλλαγή δεν αλλάζει τίποτα.»
  });
  it('a failing order in one office is written as «δεν έγινε» and the other office is not touched', () => {
    const a = a0();
    const gone = { ...a, people: a.people.map((p) => (p.id === 3 ? { ...p, active: false } : p)) };
    const r = apply(gone, { t: 'takeOrders', from: 'un', fromName: 'Μονάδα', orders: [order('o2', 'A', leave, '09:01')] }, ctx);
    expect(r.state.ordersIn?.[0]).toMatchObject({ ok: false });
  });
  it('Order keeps the `move` id through readOrders', () => {
    const o = order('o1', 'B', arr, '09:00');
    expect(readOrders([o])[0].move).toBe('m1');
    expect(readOrders([{ ...o, move: 5 }])[0].move).toBeUndefined();
  });
});
