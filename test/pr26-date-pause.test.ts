// PR 2.6 review (P-221 b): after the 800 ms pause commit the half-typed text of a date field stays as typed.
import { describe, expect, it } from 'vitest';
import { textAfterValue } from '../src/renderer/shared/ui/DateField';

describe('DateField: the text after a pause commit', () => {
  it('after the pause the typed text stays («15/1» + «2» = 15/12, not «15/01/20262»)', () => {
    expect(textAfterValue('15/01/2026', '15/1', true)).toBe('15/1');
  });
  it('every other path shows the formatted date', () => {
    expect(textAfterValue('15/01/2026', '15/1', false)).toBe('15/01/2026');
    expect(textAfterValue('', 'x', false)).toBe('');
  });
});
