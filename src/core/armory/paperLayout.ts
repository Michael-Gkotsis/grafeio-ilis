// The measures of the two papers of the weapons room.
//
// Purpose: `roomSheet` = the columns, the box of the drawing and the rows of the table on each page; `RACK_COLS` = the
//   columns of the list of a rack.
// Does NOT: write a file (main/excelArmory.ts) or draw (renderer/pages/weapons/model/plan/paperSvg.ts).
// Owner layer: core/armory (pure). Why: the drawing is made in the window and placed in main, so both must know the same
//   box, else the letters of the drawing would not have the size they were made for.
// Covering test: test/weapon-paper.test.ts.

/** The printable width of A4 landscape with the margins of the sheet, in px of Excel (96 dpi). */
const PAGE_W = 1040;
/** The height of the drawing and of the table, in points: what is left between the title and the signatures. */
const BODY_PT = 350;
const PT = 0.75;
const GAP = 16;
/** ΘΕΣΗ, ΘΕΣΕΙΣ, ΟΠΛΑ, ΚΕΝΕΣ in px. */
const TABLE = [150, 66, 58, 60];
/** Rows from 11 pt (letters of 8 pt) to 20 pt. */
const ROW = { min: 11, max: 20 };

/** ΘΕΣΗ, ΑΡΙΘΜΟΣ, ΒΑΘΜΟΣ, ΟΝΟΜΑΤΕΠΩΝΥΜΟ, ΘΑΛ. in px, A4 portrait. */
export const RACK_COLS = [70, 110, 110, 330, 70];

export interface RoomSheet {
  /** Column widths in px: the drawing, a gap, then the four of the table. */
  cols: number[];
  /** The box of the drawing in points. */
  box: { w: number; h: number };
  /** The height of a row of the table, in points. */
  rowH: number;
  /** The lines [from, to) on the page with the drawing, then on each page after it. «ΣΥΝΟΛΟ» is the last line. */
  pages: [number, number][];
}

/** @param lines the racks of the room plus one for «ΣΥΝΟΛΟ»; one or less = a room with no rack: the drawing alone */
export function roomSheet(lines: number): RoomSheet {
  const most = Math.floor(BODY_PT / ROW.min) - 1;
  if (lines <= 1) {
    const cols = [PAGE_W - 200, 20, 45, 45, 45, 45];
    return { cols, box: { w: PAGE_W * PT, h: BODY_PT }, rowH: ROW.max, pages: [] };
  }
  const first = Math.min(lines, most);
  const rowH = Math.max(ROW.min, Math.min(ROW.max, Math.floor((BODY_PT / (first + 1)) * 2) / 2));
  const picW = PAGE_W - GAP - TABLE.reduce((a, b) => a + b, 0);
  return {
    cols: [picW, GAP, ...TABLE],
    box: { w: picW * PT, h: BODY_PT },
    rowH,
    pages: Array.from({ length: Math.ceil(lines / most) }, (_, i): [number, number] => [
      i * most,
      Math.min(lines, (i + 1) * most),
    ]),
  };
}
