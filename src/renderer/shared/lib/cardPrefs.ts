// The size of the soldier card (PR 2.31): the pure rule.
// Purpose: the smallest width, how a saved width is read (`cardWOf`) and how a dragged width is kept inside the window (`clampCard`).
// Does NOT: touch the window, localStorage or React (the widget `person-sheet` sets the CSS variable and saves the pref).
// Owner layer: renderer/shared/lib. Why: `grafeio.prefs` is a frozen contract, so `cardW` is an OPTIONAL field; a prefs object
//   without it reads as «no own size»: the card then takes `CARD_SHARE` of the window, at least `CARD_MIN`
//   (@decision Michael 15/12 21:29: about 40% of the screen; before that M-12 = up to the side menu).
// Covering test: test/pr231-card-size.test.ts.

/** The smallest card, in px: the six tabs fit on one line with the «Μεγάλα» letters (567 px of tabs + padding). */
export const CARD_MIN = 620;

/** The part of the window the card takes when the user gave it no size (the CSS `40vw` in cardGrip.css). */
export const CARD_SHARE = 0.4;

/** The width in px of a card with no own size in a window of `view` px: `CARD_SHARE`, at least `CARD_MIN`, at most the window. */
export const cardDefault = (view: number): number => clampCard(view * CARD_SHARE, view);

/** The saved width in px, or null (no own size yet: the card takes `cardDefault`). */
export function cardWOf(p: { cardW?: unknown }): number | null {
  const w = Number(p.cardW);
  return Number.isFinite(w) && w >= CARD_MIN ? Math.round(w) : null;
}

/** A dragged width kept between `CARD_MIN` and the window width (`view`, px); a window smaller than the minimum gives the window. */
export const clampCard = (w: number, view: number): number =>
  Math.round(Math.max(Math.min(CARD_MIN, view), Math.min(w, view)));

/** The ticks of the personal card window that differ from the default, for one kind of card. Never a private row. */
export interface CardTicks {
  /** Rows that are on by default and the user turned off. */
  off: string[];
  /** Rows that are off by default and the user turned on. */
  on: string[];
}
