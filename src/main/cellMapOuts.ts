// Proposals for the map of an Εξοδούχοι file of ANOTHER unit (template map, step 5b).
//
// Purpose: `outsSheet` = the sheet the screen opens; `proposeOuts` = what the detection of the app's own form finds on
//   a sheet (tplmap.ts `mapOuts`: the row with the headings ΒΑΘΜΟΣ, ΕΠΩΝΥΜΟ, ΟΝΟΜΑ…) becomes yellow cells the user
//   accepts or changes.
//     list  = the ready rows below the headings (the ones with the look of the first row, up to the place line): every
//             column becomes a column of the list. Εξοδούχοι; Παραμένοντες when the title or the sheet name says so; a
//             sheet with both lists is cut at the title of the second, as `fillOuts` does. On another sheet (inside the
//             services file, for example) a list is proposed only when the sheet says which list it is: «ΕΞΟΔΟΥΧΟΙ»,
//             «ΠΑΡΑΜΕΝΟΝΤΕΣ», «ΘΑΛΑΜΟΣ 3» (a room list).
//     title = a text with the day («ΕΞΟΔΟΥΧΟΙ ΤΗΣ 01/01/2026» → «ΕΞΟΔΟΥΧΟΙ ΤΗΣ {date}»); the same for the cell «ΤΟΠΟΣ,
//             date».
// Does NOT: write a file or put a cell into a map: a proposal enters the map only when the user accepts it.
// Owner layer: main (architecture); it reads the cell looks of the file.
// Why: a unit whose Εξοδούχοι file is close to the app's form gets its map with one press of «Δέξου τα».
// Covering test: test/cell-map-outs.test.ts.
import { textWithDay } from '../core/excel-in/cellMapEdit';
import { isListPart, type ListPart, type MapSlot } from '../core/excel-in/cellMap';
import { Workbook, colName, type Sheet, type XlValue } from './shared/excel/xlsx';
import { mapOuts, textCells, tnorm, type Rect } from './tplmap';

/** The most ready rows of one list that are proposed. */
const MAX_ROWS = 60;
/** The last row the detection reads. */
const END = 2000;
const STAY = /^ΠΑΡΑΜΕΝ/;
const ROOM_WORD = /^ΘΑΛΑΜΟΣ\s*(\d{1,2})$/;

/**
 * The sheet of the file that holds the list of the outs: the one named «ΕΞΟΔΟΥΧΟΙ…», else the first one where the
 * detection finds a list.
 * @returns null when no sheet has a list
 */
export async function outsSheet(src: Buffer, names: string[], place: string): Promise<string | null> {
  const wb = await Workbook.open(src);
  const named = names.find((name) => /^ΕΞΟΔΟΥΧ/.test(tnorm(name)));
  if (named) return named;
  // ordered: the first sheet with a list
  for (const name of names) {
    if (!wb.hasSheet(name)) continue;
    const ws = await wb.sheet(name);
    if (mapOuts(await wb.values(name, 200, 40), ws.merges(), place)) return name;
  }
  return null;
}

/** One list of a sheet: which list, and the rows of the sheet (from 1) the detection reads for it. */
type Part = { state: string; from: number; to: number };

/** What `proposeOuts` reads of a sheet once. */
interface Read {
  ws: Sheet;
  vals: XlValue[][];
  merges: Rect[];
  place: string;
}

/**
 * Which lists a sheet holds. The words of the sheet say it (its name, or a title above the headings): «ΕΞΟΔΟΥΧΟΙ»,
 * «ΠΑΡΑΜΕΝΟΝΤΕΣ», «ΘΑΛΑΜΟΣ 3». With no such word: `dflt`; with no `dflt` nothing, because the app does not know which
 * list it is.
 */
function partsOf(sheet: string, vals: XlValue[][], dflt?: string): Part[] {
  const cells = textCells(vals);
  const outsRow = cells.find((cell) => /^ΕΞΟΔΟΥΧ/.test(cell.t))?.r;
  const stayRow = cells.find((cell) => /^ΠΑΡΑΜΕΝΟΝΤΕΣ/.test(cell.t))?.r;
  if (outsRow != null && stayRow != null && outsRow !== stayRow)
    return outsRow < stayRow
      ? [
          { state: 'out:OUT', from: 1, to: stayRow - 1 },
          { state: 'out:STAY', from: stayRow, to: END },
        ]
      : [
          { state: 'out:STAY', from: 1, to: outsRow - 1 },
          { state: 'out:OUT', from: outsRow, to: END },
        ];
  if (STAY.test(tnorm(sheet)) || (stayRow != null && outsRow == null)) return [{ state: 'out:STAY', from: 1, to: END }];
  const top = cells.filter((cell) => cell.r <= 40).map((cell) => cell.t);
  const says = (re: RegExp): boolean => re.test(tnorm(sheet)) || top.some((text) => re.test(text));
  const room = [tnorm(sheet), ...top].map((text) => ROOM_WORD.exec(text)).find(Boolean);
  const one = says(/(^|\s)ΕΞΟΔΟΥΧ/)
    ? 'out:OUT'
    : says(/(^|\s)ΠΑΡΑΜΕΝΟΝΤ/)
      ? 'out:STAY'
      : room && Number(room[1]) > 0
        ? 'room:' + Number(room[1])
        : dflt;
  return one ? [{ state: one, from: 1, to: END }] : [];
}

/** The proposals of one list of the sheet: its ready rows, its title and its place line. */
function partSlots(read: Read, part: Part): MapSlot[] {
  const { ws, vals, merges } = read;
  const found = mapOuts(vals, merges, read.place, part.from, part.to);
  const cols = Object.entries(found?.cols || {}).filter((col): col is [ListPart, number] => isListPart(col[0]));
  if (!found || !cols.length) return [];
  // the first cell of the merge the cell falls in (the app writes there); null = it has a formula
  const cell = (c: number, r: number): string | null => {
    const merge = merges.find((m) => r >= m.r1 && r <= m.r2 && c >= m.c1 && c <= m.c2);
    const ref = merge ? colName(merge.c1) + merge.r1 : colName(c) + r;
    return ws.hasFormula(ref) ? null : ref;
  };
  const firstCol = Math.min(...cols.map((col) => col[1]));
  const look = ws.style(colName(firstCol) + found.first);
  const stop = Math.min(found.place ? found.place.r - 1 : part.to, found.first + MAX_ROWS);
  // the ready rows: the ones below the first with the same look
  const more = Array.from({ length: Math.max(0, stop - found.first - 1) }, (_, k) => found.first + k + 1);
  const plain = more.findIndex((r) => look == null || ws.style(colName(firstCol) + r) !== look);
  const ready = 1 + (plain < 0 ? more.length : plain);
  const lists = Array.from({ length: ready }, (_, i) => i).flatMap((i) =>
    cols.flatMap(([col, c]): MapSlot[] => {
      const ref = cell(c, found.first + i);
      return ref ? [{ ref, t: 'list', state: part.state, i, part: col }] : [];
    }),
  );
  const texts = [found.title, found.place].flatMap((label): MapSlot[] => {
    const ref = label ? cell(label.c, label.r) : null;
    const text = label ? textWithDay(String(vals[label.r - 1]?.[label.c - 1] ?? '')) : null;
    return ref && text ? [{ ref, t: 'text', text }] : [];
  });
  return [...lists, ...texts];
}

/**
 * The proposals for the sheet `sheet` of the file `src` (as it is after the row changes of the map).
 * @param place the place of the unit (settings), for the «ΤΟΠΟΣ, date» line
 * @param dflt the list when no word of the sheet says which one it is (the map's sheet of an Εξοδούχοι file = the outs)
 * @returns list and text cells with no sheet name, each cell once (the first proposal of a cell wins)
 */
export async function proposeOuts(src: Buffer, sheet: string, place: string, dflt?: string): Promise<MapSlot[]> {
  const wb = await Workbook.open(src);
  if (!wb.hasSheet(sheet)) return [];
  const ws = await wb.sheet(sheet);
  const vals = await wb.values(sheet, END, 40);
  const read: Read = { ws, vals, merges: ws.merges(), place };
  const all = partsOf(sheet, vals, dflt).flatMap((part) => partSlots(read, part));
  return all.filter((slot, i) => all.findIndex((other) => other.ref === slot.ref) === i);
}
