// The size of the soldier card (PR 2.31): the pure rule.
// Purpose: the smallest width, how a saved width is read (`cardWOf`) and how a dragged width is kept inside the window (`clampCard`).
// Does NOT: touch the window, localStorage or React (the widget `person-sheet` sets the CSS variable and saves the pref).
// Owner layer: renderer/shared/lib. Why: `grafeio.prefs` is a frozen contract, so `cardW` is an OPTIONAL field; a prefs object
//   without it reads as «no own size»: the card then takes the window up to the side menu (@decision Michael 15/12, M-12).
// Covering test: test/pr231-card-size.test.ts.

/** The smallest card, in px: the tabs fit on one line. */
export const CARD_MIN = 520;

/** The saved width in px, or null (no own size yet: the card takes the window up to the side menu). */
export function cardWOf(p: { cardW?: unknown }): number | null {
  const w = Number(p.cardW);
  return Number.isFinite(w) && w >= CARD_MIN ? Math.round(w) : null;
}

/** A dragged width kept between `CARD_MIN` and the window width (`view`, px); a window smaller than the minimum gives the window. */
export const clampCard = (w: number, view: number): number =>
  Math.round(Math.max(Math.min(CARD_MIN, view), Math.min(w, view)));
