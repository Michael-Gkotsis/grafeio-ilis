// PR 2.27: «Διόρθωση ώρας» has bigger steps, no toast stack, and the plain sentence (P-226).
import { describe, expect, it } from 'vitest';
import { FIX_MAX } from '../src/shared/dates';
import { DATE_FIX, fixAfter, stepLabel } from '../src/renderer/pages/settings/model/clockView';

describe('«Διόρθωση ώρας» steps', () => {
  it('the big steps add and clamp at ±12 hours', () => {
    expect(fixAfter(0, 360)).toBe(360);
    expect(fixAfter(0, -10)).toBe(-10);
    expect(fixAfter(500, 360)).toBe(FIX_MAX);
    expect(fixAfter(-500, -360)).toBe(-FIX_MAX);
    expect(fixAfter(FIX_MAX, 1)).toBe(FIX_MAX + 1);
  });
  it('labels and the sentence', () => {
    expect([-360, -10, 1, 360].map((d) => stepLabel(d as -360))).toEqual(['−6 ώρες', '−10′', '+1′', '+6 ώρες']);
    expect(DATE_FIX).toBe('Η σωστή λύση: άλλαξε την ημερομηνία των Windows.');
  });
});
