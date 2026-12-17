// biome-ignore-all format: dense test code, one line per check
// PD.2b: the pure rules of the switch «Οργανική / ΕΣΣΟ / Όλοι».
import { describe, expect, it } from 'vitest';
import { guestsWord, inSplit, seriesMark, splitButtons, splitCounts, splitLine, splitNote, splitOf, splitSub, splitVal } from '../src/core/esso/guestSplit';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';

const G = { s: 'Δ' as const, y: 2026, from: '2026-10-01' };
const G2 = { s: 'Α' as const, y: 2027, from: '2027-01-05' };
// ids 1-10 organic (2026 Γ΄), 11-14 series Δ΄, 15-16 series 2027 Α΄
function mk(over: Record<string, unknown> = {}, n = 16): AppState {
  const s0 = fakeState(n);
  const essos = (id: number) => (id > 14 ? '2027 Α΄' : id > 10 ? '2026 Δ΄' : '2026 Γ΄');
  return { ...s0, people: s0.people.map((p) => ({ ...p, active: true, essos: essos(p.id) })), settings: { ...s0.settings, mode: 'unit', centreToo: true, guests: [G], ...over } as never };
}

describe('PD.2b: splitVal', () => {
  it('only o and e are values; anything else is «Όλοι»', () => {
    expect(splitVal('o')).toBe('o'); expect(splitVal('e')).toBe('e');
    for (const x of [undefined, '', 'all', 'x', 1, null]) expect(splitVal(x)).toBe('all');
  });
});

describe('PD.2b: splitOf', () => {
  it('null without guests: switch off, no series, not unit mode, nobody has the series', () => {
    expect(splitOf(mk({ centreToo: undefined }))).toBeNull();
    expect(splitOf(mk({ guests: undefined }))).toBeNull();
    expect(splitOf(mk({ mode: 'centre' }))).toBeNull();
    expect(splitOf(mk({ guests: [{ s: 'Β', y: 2031, from: '2031-01-01' }] }))).toBeNull();
  });
  it('a guest who is out of strength does not count', () => {
    const s = mk(); const gone = { ...s, people: s.people.map((p) => ({ ...p, active: p.id > 10 ? false : p.active })) };
    expect(splitOf(gone)).toBeNull();
  });
  it('one series: the guests and their entry', () => {
    const sp = splitOf(mk())!;
    expect([...sp.guests].sort((a, b) => a - b)).toEqual([11, 12, 13, 14]);
    expect(sp.series).toEqual([G]); expect(sp.of.get(11)).toEqual(G);
  });
  it('two series; a series nobody has is not listed', () => {
    expect(splitOf(mk({ guests: [G, G2] }))!.series).toEqual([G, G2]);
    expect(splitOf(mk({ guests: [G, { s: 'Β', y: 2031, from: '2031-01-01' }] }))!.series).toEqual([G]);
  });
});

describe('PD.2b: inSplit and counts', () => {
  const s = mk(); const sp = splitOf(s)!;
  it('o keeps the organic men, e the guests, all everybody; no split = everybody', () => {
    const ids = (v: 'o' | 'e' | 'all') => s.people.filter(inSplit(sp, v)).map((p) => p.id);
    expect(ids('o')).toHaveLength(12); expect(ids('o')).not.toContain(11);
    expect(ids('e')).toEqual([11, 12, 13, 14, 15, 16].filter((i) => i <= 14));
    expect(ids('all')).toHaveLength(16);
    expect(s.people.filter(inSplit(null, 'o'))).toHaveLength(16);
  });
  it('counts of each group', () => {
    expect(splitCounts(sp, s.people)).toEqual({ organic: 12, guests: 4, bySeries: [4] });
    const two = mk({ guests: [G, G2] }); expect(splitCounts(splitOf(two)!, two.people)).toEqual({ organic: 10, guests: 6, bySeries: [4, 2] });
    expect(splitCounts(sp, s.people.map((p) => ({ ...p, active: p.id !== 1 }))).organic).toBe(11);
  });
});

describe('PD.2b: the words', () => {
  it('buttons: one series has its name, two say ΕΣΣΟ', () => {
    expect(splitButtons(splitOf(mk())!)).toEqual([['o', 'Οργανική'], ['e', 'ΕΣΣΟ 2026 Δ΄'], ['all', 'Όλοι']]);
    expect(guestsWord(splitOf(mk({ guests: [G, G2] }))!)).toBe('ΕΣΣΟ');
  });
  it('the line: «ως dd/mm» only with an end day and one series', () => {
    const s = mk(); const c = splitCounts(splitOf(s)!, s.people);
    expect(splitLine(splitOf(s)!, c)).toBe('Οργανική 12 · ΕΣΣΟ 2026 Δ΄ 4');
    const e = mk({ guests: [{ ...G, to: '2027-02-05' }] }); expect(splitLine(splitOf(e)!, splitCounts(splitOf(e)!, e.people))).toBe('Οργανική 12 · ΕΣΣΟ 2026 Δ΄ 4 · ως 05/02');
    const t = mk({ guests: [G, G2] }); expect(splitLine(splitOf(t)!, splitCounts(splitOf(t)!, t.people))).toBe('Οργανική 10 · ΕΣΣΟ 2026 Δ΄ 4 · ΕΣΣΟ 2027 Α΄ 2');
  });
  it('the series mark: only a guest, only with two series', () => {
    expect(seriesMark(splitOf(mk())!, 11)).toBe('');
    const sp = splitOf(mk({ guests: [G, G2] }))!;
    expect(seriesMark(sp, 11)).toBe('2026 Δ΄'); expect(seriesMark(sp, 15)).toBe('2027 Α΄'); expect(seriesMark(sp, 1)).toBe(''); expect(seriesMark(null, 11)).toBe('');
  });
  it('the counter line and the note of Εξοδούχοι', () => {
    expect(splitSub(96, 64)).toBe('96 οργανική · 64 ΕΣΣΟ');
    expect(splitNote('o')).toBe('Δείχνει μόνο την οργανική· το χαρτί έχει όλους.');
    expect(splitNote('e')).toBe('Δείχνει μόνο την ΕΣΣΟ· το χαρτί έχει όλους.'); expect(splitNote('all')).toBe('');
  });
});
