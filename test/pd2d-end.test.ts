// biome-ignore-all format: dense test code, one line per check
// PD.2d: «Τέλος ΕΣΣΟ»: `stay` in the guest entry, and the command `leaveStrength` with the field `esso` (ONE command, ONE undo).
import { describe, expect, it } from 'vitest';
import { apply, type Ctx } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { guestIds, guestOf, readGuests } from '../src/core/esso/guests';
import { splitOf } from '../src/core/esso/guestSplit';
import { postsOn } from '../src/core/duty/posts';
import { hkaiDiaLines, linesText } from '../src/shared/hkaiText';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import { fakeState } from './fixtures';

const TODAY = '2027-01-25';
const G = { s: 'Δ' as const, y: 2026, from: '2026-10-01' };
let n = 0;
const ctx: Ctx = { today: TODAY, newId: () => 'e' + ++n };
// ids 1-10 organic, 11-15 series 2026 Δ΄ (12 and 13 will stay)
function mk(guests: unknown[] = [G]): AppState {
  const s0 = fakeState(15);
  const keys = postsOn(s0.settings, TODAY).slice(0, 2).map((x) => x.k);
  return {
    ...s0,
    people: s0.people.map((p) => ({ ...p, active: true, essos: p.id > 10 ? '2026 Δ΄' : '2026 Γ΄', ...(p.id === 11 ? { weapon: '777', wtype: 'G3A3' } : p.id === 12 ? { weapon: '888', wtype: 'G3A3' } : {}) })),
    guards: { [TODAY]: { [keys[0]]: 11, [keys[1]]: 12 }, '2027-01-26': { [keys[0]]: 11, [keys[1]]: 12 }, '2027-01-24': { [keys[0]]: 11 } },
    statuses: [{ id: 'o1', pid: 11, type: 'OUT', from: '2027-01-26', to: '2027-01-26' }, { id: 'o2', pid: 12, type: 'OUT', from: '2027-01-26', to: '2027-01-26' }],
    settings: { ...s0.settings, mode: 'unit', centreToo: true, guests } as never,
  };
}
const end = (s: AppState, over: Record<string, unknown> = {}) =>
  apply(s, { t: 'leaveStrength', pids: [11, 14, 15], on: TODAY, at: '13:00', why: 'Τέλος ΕΣΣΟ', unassign: true, esso: { s: 'Δ', y: 2026, stay: [12, 13] }, ...over } as never, ctx);

describe('PD.2d: stay in the guest entry', () => {
  it('a man in `stay` is organic: guestOf, splitOf, guestIds', () => {
    const s = mk([{ ...G, stay: [12, 13] }]);
    const p = (id: number) => s.people.find((x) => x.id === id)!;
    expect(guestOf(s.settings, p(11))).not.toBeNull(); expect(guestOf(s.settings, p(12))).toBeNull(); expect(guestOf(s.settings, p(13))).toBeNull();
    expect([...guestIds(s)].sort()).toEqual([11, 14, 15]); expect([...splitOf(s)!.guests].sort()).toEqual([11, 14, 15]);
  });
  it('with `stay` missing everything is as before', () => {
    const s = mk();
    expect([...guestIds(s)].sort((a, b) => a - b)).toEqual([11, 12, 13, 14, 15]); expect(splitOf(s)!.guests.size).toBe(5);
  });
  it('every man of the series stays: no guest, no split', () => { const s = mk([{ ...G, stay: [11, 12, 13, 14, 15] }]); expect(guestIds(s).size).toBe(0); expect(splitOf(s)).toBeNull(); });
  it('readGuests keeps `stay` (also empty = ended), drops junk', () => {
    expect(readGuests([{ ...G, stay: [3, 3, 4.5, 'x', 5] }])[0].stay).toEqual([3, 5]);
    expect(readGuests([{ ...G, stay: [] }])[0].stay).toEqual([]);
    expect('stay' in readGuests([G])[0]).toBe(false);
  });
});

describe('PD.2d: the command', () => {
  it('leavers go out the day, stayers keep room, weapon and seats', () => {
    const s = mk(); const r = end(s);
    const by = (id: number) => r.state.people.find((x) => x.id === id)!;
    expect(by(11).active).toBe(false); expect(by(11).outWhy).toBe('ΤΕΛΟΣ ΕΣΣΟ'); expect(by(11).outAt).toBe('13:00');
    expect(by(14).active).toBe(false); expect(by(15).active).toBe(false);
    const before = s.people.find((x) => x.id === 12)!;
    expect(by(12)).toEqual(before); // untouched, with room and weapon
    expect(by(13)).toEqual(s.people.find((x) => x.id === 13)!);
    expect(by(5).active).toBe(true);
  });
  it('seats of the leavers empty from the day only; exits after the day go, the stayers keep theirs', () => {
    const s = mk(); const r = end(s, { at: '00:00' }); const keys = Object.keys(s.guards[TODAY]);
    expect(r.state.guards[TODAY][keys[0]]).toBeUndefined(); expect(r.state.guards['2027-01-26'][keys[0]]).toBeUndefined();
    expect(r.state.guards['2027-01-24'][keys[0]]).toBe(11);
    expect(r.state.guards[TODAY][keys[1]]).toBe(12); expect(r.state.guards['2027-01-26'][keys[1]]).toBe(12);
    expect(r.state.statuses.map((x) => x.id)).toEqual(['o2']);
  });
  it('writes `stay` and `to` (the day) in the guest entry, and the text names the series and the counts', () => {
    const r = end(mk());
    expect(r.state.settings.guests).toEqual([{ ...G, to: TODAY, stay: [12, 13] }]);
    expect(r.text).toContain('Τέλος ΕΣΣΟ 2026 Δ΄: φεύγουν 3, μένουν στην οργανική 2');
    expect(r.text).toContain('Εκτός δύναμης');
    const own = guestOf(r.state.settings, r.state.people.find((x) => x.id === 12)!); expect(own).toBeNull();
  });
  it('a later day: leavers stay in the strength, the seats from then on empty, applyMoves takes them out; weapons are not handed in yet', () => {
    const r = end(mk(), { on: '2027-01-26', at: '13:00' });
    expect(r.state.people.find((x) => x.id === 11)!.active).toBe(true);
    expect(r.state.guards['2027-01-26'][Object.keys(r.state.guards[TODAY])[0]]).toBeUndefined();
    expect(r.state.people.find((x) => x.id === 11)!.weapon).toBe('777');
    expect(r.state.settings.guests![0].to).toBe('2027-01-26');
    const later = apply(r.state, { t: 'applyMoves' }, { today: '2027-01-26', newId: () => 'z' }).state;
    expect(later.people.find((x) => x.id === 11)!.active).toBe(false);
  });
  it('the ΗΚΑΛ of the next day writes the leavers in «2. ΔΙΑΓΡΑΦΕΣ» (they left after the ΗΚΑΙ hour)', () => {
    const r = end(mk(), { at: '13:00' });
    expect(hkaiDiaLines(r.state, TODAY)).toHaveLength(0);
    const t = linesText(hkaiDiaLines(r.state, '2027-01-26'));
    expect(t.split('\n')).toHaveLength(3); expect(t).toContain('ΤΕΛΟΣ ΕΣΣΟ');
    expect(hkaiCounts(r.state, '2027-01-26').soldiers).toBe(12);
  });
  it('one command: the state before is not changed (one undo gives everything back); no field = the plain leave', () => {
    const s = mk(); const snap = JSON.stringify(s); end(s); expect(JSON.stringify(s)).toBe(snap);
    const plain = end(s, { esso: undefined }); expect(plain.state.settings.guests).toEqual([G]);
  });
  it('Greek errors: a series that is not hosted, a man who leaves and stays', () => {
    expect(() => end(mk(), { esso: { s: 'Α', y: 2030, stay: [] } })).toThrow('δεν είναι στη μονάδα');
    expect(() => end(mk(), { esso: { s: 'Δ', y: 2026, stay: [11] } })).toThrow('φεύγει και να μένει');
  });
  it('nobody stays: `stay` is written empty (the box is ended)', () => {
    const r = end(mk(), { pids: [11, 12, 13, 14, 15], esso: { s: 'Δ', y: 2026, stay: [] } });
    expect(r.state.settings.guests![0].stay).toEqual([]);
  });
});
