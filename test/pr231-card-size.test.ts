// PR 2.31 (M-12): the soldier card opens at 40% of the window (Michael 15/12 21:29; before: up to the side menu) and keeps the size the user gave it (optional `cardW` of `grafeio.prefs`).
import { describe, expect, it } from 'vitest';
import { CARD_MIN, CARD_SHARE, cardDefault, cardWOf, clampCard } from '../src/renderer/shared/lib/cardPrefs';
import { DEFAULT_PREFS } from '../src/renderer/shared/lib/prefs';

describe('PR 2.31: the card width', () => {
  it('no saved width, or a damaged one, means the first size', () => {
    expect(cardWOf(DEFAULT_PREFS)).toBeNull();
    for (const bad of [undefined, null, 'x', NaN, 100, CARD_MIN - 1]) expect(cardWOf({ cardW: bad })).toBeNull();
  });
  it('a saved width is read and rounded; an older prefs object without the field still loads', () => {
    expect(cardWOf({ cardW: 700.4 })).toBe(700);
    expect(cardWOf(JSON.parse('{"theme":"auto","density":"normal"}'))).toBeNull();
  });
  it('a dragged width stays between the smallest card and the window', () => {
    expect(clampCard(300, 1024)).toBe(CARD_MIN);
    expect(clampCard(900, 1024)).toBe(900);
    expect(clampCard(5000, 1024)).toBe(1024);
    expect(clampCard(300, 400)).toBe(400);
  });
  it('with no own size the card takes 40% of the window, at least the smallest card (Michael 15/12 21:29)', () => {
    expect(CARD_SHARE).toBe(0.4);
    expect(cardDefault(1789)).toBe(716);
    expect(cardDefault(1366)).toBe(CARD_MIN);
    expect(cardDefault(1024)).toBe(CARD_MIN);
    expect(cardDefault(400)).toBe(400);
  });
});
