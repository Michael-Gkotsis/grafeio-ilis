// How wide the words of the sketch are on the screen.
//
// Purpose: `widthOf` (the real width in the font of the app), `fitted` (a text cut with «…» to a width), `useFontsReady`.
// Does NOT: measure the paper, or know a CSS class: the caller gives the size and weight of its rule.
// Owner layer: renderer/widgets/camp. Why: a card of a width that was only estimated let bold capitals run out of it.
// Covering test: test/camp-day-screen.test.ts (the estimate, with no canvas).
import { useEffect, useState } from 'react';
import { textWidth } from '../../../shared/lib/planSvg/measure';

// Width of an average letter against the font size, for the estimate: on the safe side for bold capitals.
const EM = 0.66;

let context: CanvasRenderingContext2D | null | undefined;

// One canvas for all measures; null where there is none (tests).
function canvas(): CanvasRenderingContext2D | null {
  if (context === undefined)
    context =
      typeof CanvasRenderingContext2D === 'undefined' ? null : document.createElement('canvas').getContext('2d');
  return context;
}

/** The width in px of `text` at `px` (the letter size of the user already in it) and the CSS font weight. */
export function widthOf(text: string, px: number, weight: number): number {
  const ctx = canvas();
  if (!ctx) return textWidth(text, px * EM);
  ctx.font = `${weight} ${px}px ${getComputedStyle(document.body).fontFamily}`;
  return ctx.measureText(text).width;
}

/** The text, cut with «…» when it is wider than `max` px; '' when not one letter fits. */
export function fitted(text: string, max: number, px: number, weight: number): string {
  if (widthOf(text, px, weight) <= max) return text;
  const letters = [...text];
  for (let n = letters.length - 1; n > 0; n--) {
    const short = letters.slice(0, n).join('').trimEnd() + '…';
    if (widthOf(short, px, weight) <= max) return short;
  }
  return '';
}

/** True once the fonts of the app are loaded: what was measured before must be measured again. */
export function useFontsReady(): boolean {
  const [ready, setReady] = useState(() => !document.fonts || document.fonts.status === 'loaded');
  useEffect(() => {
    let live = true;
    const wait = async () => {
      await document.fonts?.ready;
      if (live) setReady(true);
    };
    if (!ready) void wait();
    return () => {
      live = false;
    };
  }, [ready]);
  return ready;
}
