// The measures of the sheet of one κάτοψη: how wide the drawing is and how many rows the list takes.
//
// Purpose: `planSheet` = columns, row height, the parts of the list on each page, and the box of the drawing.
// Does NOT: write a file (main/excelRooms.ts) or draw (renderer/pages/rooms/model/paperSvg.ts).
// Owner layer: core/rooms (pure). Why: the drawing is made in the window and placed in main, so both must know the same
//   box, else the letters of the drawing would not have the size they were made for.
// Covering test: test/room-paper.test.ts.

/** The printable width of A4 landscape with the margins of the sheet, in px of Excel (96 dpi). */
export const PAGE_W = 1040;
/** The height of the drawing and of the list, in points: what is left under the header and above the signatures. */
export const BODY_PT = 340;
/** The lowest row of the list, in points: letters of 7 pt still fit. */
export const ROW_MIN = 10.5;
const ROW_MAX = 17;
const GAP = 14;
/** ΚΡΕΒΑΤΙ, ΟΝΟΜΑ, ΦΟΡΙΑΜΟΣ in px, for one part of the list beside the drawing and for two. */
const LIST_ONE = [62, 190, 80];
const LIST_TWO = [52, 152, 62];
const DATE_W = 180;

/** One page of the sheet: how many lines each part of the list holds, side by side. */
export interface ListPage {
  /** Index of the first line and one past the last line of each part. */
  parts: [number, number][];
  rowH: number;
}

export interface PlanSheet {
  /** Column widths in px: the drawing, then (gap, code, name, lockers) for each part of the list. */
  cols: number[];
  /** The box of the drawing in points. */
  box: { w: number; h: number };
  /** The first page (with the drawing); empty `parts` = no list. */
  first: ListPage;
  /** The lines that did not fit: each goes to a page of its own, with no drawing. */
  more: ListPage[];
}

const PT = 0.75;
const rowsFor = (rowH: number) => Math.floor(BODY_PT / rowH) - 1;
const rowHeight = (lines: number): number =>
  Math.max(ROW_MIN, Math.min(ROW_MAX, Math.floor((BODY_PT / (lines + 1)) * 2) / 2));

function page(from: number, count: number, parts: number): ListPage {
  const each = Math.ceil(count / parts);
  const cut = Array.from({ length: parts }, (_, i): [number, number] => [
    from + Math.min(count, i * each),
    from + Math.min(count, (i + 1) * each),
  ]);
  return { parts: cut, rowH: rowHeight(each) };
}

/** @param lines how many lines the list has; null = no list */
export function planSheet(lines: number | null): PlanSheet {
  if (lines == null) {
    const cols = [PAGE_W - DATE_W, DATE_W];
    return { cols, box: { w: PAGE_W * PT, h: BODY_PT + 30 }, first: { parts: [], rowH: ROW_MAX }, more: [] };
  }
  const parts = lines > rowsFor(ROW_MIN + 3) ? 2 : 1;
  const list = parts === 2 ? LIST_TWO : LIST_ONE;
  const listW = parts * (GAP + list[0] + list[1] + list[2]);
  const picW = PAGE_W - listW;
  const most = parts * rowsFor(ROW_MIN);
  const here = Math.min(lines, most);
  // a page with no drawing holds three parts
  const pageful = 3 * rowsFor(ROW_MIN);
  const more = Array.from({ length: Math.ceil((lines - here) / pageful) }, (_, i) =>
    page(here + i * pageful, Math.min(pageful, lines - here - i * pageful), 3),
  );
  return {
    cols: [picW, ...Array.from({ length: parts }, () => [GAP, ...list]).flat()],
    box: { w: picW * PT, h: BODY_PT },
    first: page(0, here, parts),
    more,
  };
}
