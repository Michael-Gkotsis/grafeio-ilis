// biome-ignore-all format: dense test code, one line per check
// PD.2a: the guest ΕΣΣΟ data and the readers (core/esso/guests.ts). Only fake names.
import { describe, it, expect } from 'vitest';
import { guestBlock, guestIds, guestOf, guestRows, guestsOn, guestWord, readGuests } from '../src/core/esso/guests';
import { fakeState } from './fixtures';
import type { AppState } from '../src/shared/domain';
import type { ImportRow } from '../src/core/model/importRow';

const G = { s: 'Δ' as const, y: 2026, from: '2026-12-17' };
const mk = (over: Record<string, unknown> = {}, essos = '2026 Δ΄'): AppState => {
  const s = fakeState(10);
  return { ...s, people: s.people.map((p) => (p.id > 6 ? { ...p, essos } : p)), settings: { ...s.settings, mode: 'unit', centreToo: true, guests: [G], ...over } as never };
};

describe('PD.2a: readGuests', () => {
  it('never throws, drops junk, keeps at most two', () => {
    for (const x of [null, undefined, 5, 'x', {}, [null, 3, 'a', { s: 'Ζ', y: 2026, from: '2026-01-01' }, { s: 'Α', y: 'x', from: '2026-01-01' }, { s: 'Α', y: 2026, from: 'nope' }]])
      expect(() => readGuests(x)).not.toThrow();
    expect(readGuests([null, { s: 'Ζ', y: 2026, from: '2026-01-01' }, { s: 'Α', y: 2026, from: 'nope' }])).toEqual([]);
    const three = readGuests([{ s: 'Α', y: 2027, from: '2027-01-05' }, { s: 'Α', y: 2027, from: '2027-01-06' }, { s: 'Β', y: 2027, from: '2027-04-05' }, { s: 'Γ', y: 2027, from: '2027-07-05' }]);
    expect(three.map((g) => g.s)).toEqual(['Α', 'Β']); // a repeated series once, the third dropped
  });
  it('a `to` before `from` is dropped', () => { expect(readGuests([{ ...G, to: '2026-12-01' }])[0].to).toBeUndefined(); expect(readGuests([{ ...G, to: '2027-02-05' }])[0].to).toBe('2027-02-05'); });
});

describe('PD.2a: who is a guest', () => {
  it('matches «2026 Δ΄» and «2026 Δ\'» and the Latin-letter forms', () => {
    for (const t of ['2026 Δ΄', "2026 Δ'", '2026 Δ', 'Δ΄ ΕΣΣΟ 2026']) { const s = mk({}, t); expect(guestOf(s.settings, s.people[8]), t).toMatchObject({ s: 'Δ', y: 2026 }); }
    const s = mk(); expect(guestOf(s.settings, s.people[0])).toBeNull(); // 2026 Γ΄: organic
    expect([...guestIds(s)].sort((a, b) => a - b)).toEqual([7, 8, 9, 10]);
  });
  it('off: centre mode, switch off, no guests, out of strength', () => {
    expect(guestsOn(mk({ mode: 'centre' }).settings)).toBeNull();
    expect(guestsOn(mk({ centreToo: undefined }).settings)).toBeNull();
    expect(guestsOn(mk({ guests: undefined }).settings)).toBeNull();
    expect(guestsOn(mk({ guests: [] }).settings)).toBeNull();
    for (const o of [{ mode: 'centre' }, { centreToo: undefined }, { guests: undefined }]) { const s = mk(o); expect(guestOf(s.settings, s.people[8])).toBeNull(); expect(guestIds(s).size).toBe(0); }
    const s = mk(); expect(guestOf(s.settings, { ...s.people[8], active: false })).toBeNull();
  });
  it('words and the duty reason', () => {
    expect(guestWord(G)).toBe('ΕΣΣΟ 2026 Δ΄');
    const s = mk();
    expect(guestBlock(s.settings, s.people[8], false)).toBe('Στρατιώτης της ΕΣΣΟ 2026 Δ΄: η υπηρεσία δεν μοιράζεται με την ΕΣΣΟ');
    expect(guestBlock(s.settings, s.people[8], true)).toBeNull();
    expect(guestBlock(s.settings, s.people[0], false)).toBeNull();
  });
});

describe('PD.2a: guestRows', () => {
  const row = (o: Partial<ImportRow>): ImportRow => ({ rank: 'ΣΤΡ', spec: 'ΠΖ', last: 'ΝΕΟΣ', first: 'ΑΛΦΑΣ', father: 'ΠΑΤΕΡΑΣ', asm: '800001', phone: '', room: 1, si: 'Ι1', role: null, essos: '', ...o }) as ImportRow;
  it('only new men go in, with the series and the arrival day; known men and ΕΚΤΟΣ rows are left alone', () => {
    const s = mk();
    const known = s.people[2];
    const r = guestRows(s, [row({}), row({ asm: known.asm, last: known.last, first: known.first }), row({ asm: '', last: known.last, first: known.first, father: known.father }), row({ asm: '', last: 'ΕΚΤΟΣ', outRow: true })], G, '2026-12-20');
    expect(r.rows).toHaveLength(1);
    expect(r).toMatchObject({ known: 2, outRows: 1 });
    expect(r.rows[0]).toMatchObject({ essos: '2026 Δ΄', inOn: '2026-12-17', active: true });
  });
  it('a first day later than today gives today', () => { expect(guestRows(mk(), [row({})], { ...G, from: '2027-01-10' }, '2026-12-20').rows[0].inOn).toBe('2026-12-20'); });
});
