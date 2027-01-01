// How wide a text is on a floor plan, with no canvas.
//
// Purpose: `lettersOf`, `textWidth`, `cut`.
// Does NOT: measure real fonts.
// Owner layer: renderer/shared/lib. Why: the drawings of the θάλαμοι and of the weapons room, on screen and on paper,
//   cut their words by one rule.
// Covering test: test/rooms-people.test.ts.

// Rough widths of Greek capitals against an average letter: no canvas, so the same in the tests.
const widthOf = (ch: string): number => {
  if (' .,Ι'.includes(ch)) return 0.45;
  if ('ΜΩΦΨ'.includes(ch)) return 1.3;
  return 1;
};

/** The width of a text in average letters. */
export const lettersOf = (text: string): number => [...text].reduce((n, ch) => n + widthOf(ch), 0);

/** About the width of a text in px, at `charPx` for an average letter. */
export const textWidth = (text: string, charPx: number): number => lettersOf(text) * charPx;

/** The text cut with «…» to `px`, at `charPx` for an average letter. */
export function cut(text: string, px: number, charPx: number): string {
  const letters = [...text];
  let left = px / charPx;
  if (lettersOf(text) <= left) return text;
  left -= 1;
  const n = letters.findIndex((ch) => {
    left -= widthOf(ch);
    return left < 0;
  });
  return n < 1 ? '' : letters.slice(0, n).join('').trimEnd() + '…';
}
