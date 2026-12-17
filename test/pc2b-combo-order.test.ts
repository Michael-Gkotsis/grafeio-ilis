// biome-ignore-all format: dense test code, like the other cell-map tests
// PC.2b (K8): the order of the parts of one combination cell. The written text follows `parts`; a ready form is renumbered
// by position, so it follows too. Fake values only.
import { describe, expect, it } from 'vitest';
import { comboText } from '../src/core/excel-in/cellMapCombo';
import type { ComboPart } from '../src/core/excel-in/cellMap';
import { movePart, withFmt, fieldsOf, type Combo } from '../src/renderer/features/cell-map/model/combo';

const VALS: Partial<Record<ComboPart, string>> = { rank: 'ΣΤΡ', spec: 'ΜΧ', last: 'ΠΑΠΑΣ', first: 'ΝΙΚΟΣ' };
const get = (p: ComboPart) => VALS[p] ?? '';
const write = (c: Combo) => comboText({ ...fieldsOf(c), parts: c.parts }, get);

describe('σειρά των στοιχείων του συνδυασμού', () => {
  const c: Combo = { parts: ['rank', 'last', 'first'], init: false };
  it('το κείμενο ακολουθεί τη σειρά του parts', () => {
    expect(write(c)).toBe('ΣΤΡ ΠΑΠΑΣ ΝΙΚΟΣ');
    expect(write(movePart(c, 2, -1))).toBe('ΣΤΡ ΝΙΚΟΣ ΠΑΠΑΣ');
    expect(write(movePart(c, 0, 1))).toBe('ΠΑΠΑΣ ΣΤΡ ΝΙΚΟΣ');
  });
  it('μια έτοιμη μορφή με παρένθεση ακολουθεί και αυτή', () => {
    const p = withFmt(c, '{1} ({2} {3})');
    expect(write(movePart(p, 0, 1))).toBe('ΠΑΠΑΣ (ΣΤΡ ΝΙΚΟΣ)');
  });
  it('στα άκρα δεν αλλάζει τίποτα και το αντικείμενο μένει το ίδιο', () => {
    expect(movePart(c, 0, -1)).toBe(c);
    expect(movePart(c, 2, 1)).toBe(c);
  });
  it('η μετακίνηση κρατά τη μορφή και τα υπόλοιπα πεδία', () => {
    const own: Combo = { ...c, fmt: '{3} {2}', init: true, bold: true };
    const moved = movePart(own, 1, 1);
    expect(moved).toMatchObject({ parts: ['rank', 'first', 'last'], fmt: '{3} {2}', init: true, bold: true });
    expect(write(moved)).toBe('ΠΑΠΑΣ Ν.');
  });
});
