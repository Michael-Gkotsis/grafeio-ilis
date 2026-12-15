// The size of the soldier card (PR 2.31, M-12).
// Purpose: `useCardSize` marks the page while the card is open (`data-card`), gives the CSS the saved width (`--card-w`), and
//   returns the drag and reset actions of the grip.
// Does NOT: draw the grip (ui/CardGrip.tsx) or hold the rule (shared/lib/cardPrefs.ts). Phones keep the bottom sheet.
// Owner layer: renderer/widgets/person-sheet. Why: `Sheet` (shared/ui) stays as it is; the card changes only its own width
//   through the page attribute, so no shared prop changes.
// Covering test: test/pr231-card-size.test.ts.
import { useEffect, useMemo } from 'react';
import { cardWOf, clampCard } from '../../../shared/lib/cardPrefs';
import { usePrefs } from '../../../shared/lib/prefs';

/** What the grip calls. */
export interface CardSize {
  /** Pointer down on the grip: follows the pointer, then saves the width once. */
  drag: (e: { clientX: number; preventDefault: () => void }) => void;
  /** Double press on the grip: back to the first size (`cardDefault`). */
  reset: () => void;
}

/** Sets `data-card` on the page while the card is open, and `--card-w` when the user gave it a size. */
export function useCardSize(): CardSize {
  const { prefs, set } = usePrefs();
  const saved = cardWOf(prefs);
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-card', '');
    return () => {
      root.removeAttribute('data-card');
      root.style.removeProperty('--card-w');
    };
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    if (saved) root.style.setProperty('--card-w', saved + 'px');
    else root.style.removeProperty('--card-w');
  }, [saved]);
  return useMemo(
    () => ({
      drag: (e) => {
        e.preventDefault();
        const root = document.documentElement;
        let w = 0;
        // the card sits on the right edge, so its width is the distance from the pointer to that edge
        const move = (m: PointerEvent) => {
          w = clampCard(window.innerWidth - m.clientX, window.innerWidth);
          root.style.setProperty('--card-w', w + 'px');
        };
        const up = () => {
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', up);
          if (w) set('cardW', w);
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
      },
      reset: () => set('cardW', undefined),
    }),
    [set],
  );
}
