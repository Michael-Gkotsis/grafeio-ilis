// PR 2.31 (M-12): the soldier card opens up to the side menu and keeps the size the user gave it (optional `cardW` of `grafeio.prefs`).
import { describe, expect, it } from 'vitest';
import { CARD_MIN, cardWOf, clampCard } from '../src/renderer/shared/lib/cardPrefs';
import { DEFAULT_PREFS } from '../src/renderer/shared/lib/prefs';

describe('PR 2.31: the card width', () => {
  it('no saved width, or a damaged one, means «up to the side menu»', () => {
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
});
