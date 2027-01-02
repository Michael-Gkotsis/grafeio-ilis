// Which rows of the «Υπηρεσίες του μήνα με το χέρι» grid are on the page.
// Purpose: `firstParts`, `partsInView` and `partRuns`: the rows in parts of 6, by their place in the list.
// Does NOT: draw (ui/HandGrid.tsx) or know what a row holds.
// Owner layer: renderer/pages/guard. Why: 180 soldiers with 20 fields each are 3,600 fields; the focus of the dialog
//   makes the browser place all of them, about 5 s on a slow PC. A part that was drawn once stays, so a field with the
//   focus or a value never leaves the page.
// Covering test: test/hand-parts.test.ts.

/** Rows of one part. */
export const PART = 6;
/** Height of a row in px (`.hand__row` in ui/dutyHand.css). */
export const ROW_PX = 38;
/** Parts drawn above and below the ones in view, so Tab and the arrows always find the next field. */
const AHEAD = 2;

const countOf = (rows: number) => Math.ceil(rows / PART);

/** The parts of the first picture: what fits in `boxPx`, one more, and the last one (Shift+Tab from the buttons goes there). */
export function firstParts(rows: number, boxPx: number): Set<number> {
  const n = Math.min(countOf(rows), Math.ceil(boxPx / (PART * ROW_PX)) + 1);
  return new Set([...Array.from({ length: n }, (_, i) => i), ...(rows ? [countOf(rows) - 1] : [])]);
}

/** `seen` with the parts near the scroll place; the SAME set when nothing is new. */
export function partsInView(seen: Set<number>, rows: number, top: number, boxPx: number): Set<number> {
  const px = PART * ROW_PX;
  const from = Math.max(0, Math.floor(top / px) - AHEAD);
  const to = Math.min(countOf(rows) - 1, Math.floor((top + boxPx) / px) + AHEAD);
  const fresh = Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i).filter((i) => !seen.has(i));
  return fresh.length ? new Set([...seen, ...fresh]) : seen;
}

/** A piece of the list: the rows `from`…`to` (without `to`), drawn or only their height. */
export interface PartRun {
  from: number;
  to: number;
  drawn: boolean;
}

/** The whole list as pieces, in order; neighbours of one kind are one piece. */
export function partRuns(rows: number, seen: Set<number>): PartRun[] {
  return Array.from({ length: countOf(rows) }, (_, i) => i).reduce<PartRun[]>((out, i) => {
    const drawn = seen.has(i);
    const to = Math.min(rows, (i + 1) * PART);
    const last = out.at(-1);
    if (last?.drawn === drawn) last.to = to;
    else out.push({ from: i * PART, to, drawn });
    return out;
  }, []);
}
