// The route parameter `card`: a link that opens a long page on ONE of its cards.
// Purpose: `useCardJump` scrolls to the card that holds the element with that id, once, and clears the parameter.
// Does NOT: open a tab or a list (the other parameters of the link do that).
// Owner layer: renderer/shared/model. Why: «Μονάδα και έντυπα» and «Λίστες» are long, so a search row, a Ctrl+K command
// or a «ΦΕΚ» link that only opens the page leaves the user far from the rule.
// Covering test: test/card-jump.test.ts.
import { useEffect } from 'react';
import { useNav } from './nav';

/** Called by the page that holds the cards, so the cards are drawn when the effect runs. */
export function useCardJump(): void {
  const nav = useNav();
  const id: string | undefined = nav.params.card;
  useEffect(() => {
    if (!id) return;
    const at = document.getElementById(id);
    (at?.closest('section') ?? at)?.scrollIntoView?.({ block: 'start' });
    nav.set({ card: undefined });
    // only a new link moves the page, not a new `nav` object
  }, [id]);
}
