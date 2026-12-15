// The grip on the left edge of the soldier card (PR 2.31, M-12).
// Purpose: `CardGrip` is a thin bar the user drags to give the card a size; a double press goes back to the first size (40% of the window).
// Does NOT: save anything itself (model/useCardSize.ts does).
// Owner layer: renderer/widgets/person-sheet. Why: the card keeps the size the user gave it, from the next opening too.
// Covering test: test/pr231-card-size.test.ts.
import type { CardSize } from '../model/useCardSize';

/** The bar; the CSS (`cardGrip.css`) puts it on the left edge of the card. */
export function CardGrip({ size }: { size: CardSize }) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a drag bar, not a <hr>
    <div
      className="card-grip"
      role="separator"
      aria-orientation="vertical"
      aria-label="Μέγεθος καρτέλας"
      data-tip="Σύρε για να αλλάξεις το μέγεθος της καρτέλας· διπλό πάτημα = το αρχικό μέγεθος"
      onPointerDown={size.drag}
      onDoubleClick={size.reset}
    />
  );
}
