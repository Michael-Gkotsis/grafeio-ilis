// The pure rules of «Ρυθμίσεις › Επικεφαλίδες εγγράφων» (entities/doc-head/model/headsView.ts).
import { describe, expect, it } from 'vitest';
import { IMG_H } from '../src/shared/docHead';
import { SIG_FORMS } from '../src/shared/sigs';
import {
  HEAD_FORMS,
  cm,
  dropIndex,
  formLabel,
  itemTitle,
  roundHeight,
  usedBy,
} from '../src/renderer/entities/doc-head/model/headsView';

describe('Επικεφαλίδες εγγράφων: view rules', () => {
  it('lists every form with a header once, the official forms first', () => {
    expect([...HEAD_FORMS].sort()).toEqual([...SIG_FORMS].sort());
    expect(HEAD_FORMS.slice(0, 3)).toEqual(['hkai', 'froura', 'outs']);
    expect(new Set(HEAD_FORMS).size).toBe(HEAD_FORMS.length);
  });

  it('writes a height with a decimal comma', () => {
    expect(cm(2.5)).toBe('2,5 εκ.');
    expect(cm(3)).toBe('3 εκ.');
  });

  it('keeps a picture height inside the limits, one decimal, and falls back to the default', () => {
    expect(roundHeight(IMG_H.max + 10)).toBe(IMG_H.max);
    expect(roundHeight(IMG_H.min - 1)).toBe(IMG_H.min);
    expect(roundHeight(2.26)).toBe(2.3);
    expect(roundHeight(Number.NaN)).toBe(IMG_H.def);
  });

  it('drops a piece before the first piece whose middle is below the pointer', () => {
    expect(dropIndex([10, 30, 50], 5)).toBe(0);
    expect(dropIndex([10, 30, 50], 35)).toBe(2);
    expect(dropIndex([10, 30, 50], 99)).toBe(3);
    expect(dropIndex([], 4)).toBe(0);
  });

  it('names the selected piece', () => {
    expect(itemTitle(undefined)).toBe('Επιλεγμένο: τίποτα');
    expect(itemTitle({ k: 'date' } as never)).toBe('Επιλεγμένο: Τόπος και ημερομηνία');
  });

  it('says where a header is used', () => {
    expect(usedBy(false, [], [])).toBe('σε κανένα έγγραφο ακόμα');
    expect(usedBy(false, ['hkai'], ['Α'])).toBe(formLabel('hkai') + ', Έντυπα: Α');
    expect(usedBy(true, [...HEAD_FORMS], [])).toBe('η σημερινή, δεν αλλάζει · σε όλα τα έγγραφα');
    expect(usedBy(true, [], [])).toBe('η σημερινή, δεν αλλάζει');
  });
});
