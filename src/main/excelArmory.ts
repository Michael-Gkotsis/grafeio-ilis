// The Excel papers of the weapons room: «ΣΧΕΔΙΟ ΟΠΛΑΠΟΘΗΚΗΣ» (one sheet for each room) and the list of each rack.
//
// Purpose: `armoryBook` = a NEW file from the rows of core/armory/paper.ts; the marks let signMade add the header and the
//   signatures. The drawing is a PNG made by the window. The sheet helpers are those of excelRooms.ts.
// Does NOT: count anything (core/armory does), put signatures (signMade) or draw the plan.
// Owner layer: main (architecture); heavy: it needs ExcelJS, so it is loaded only inside the excel bundle.
// Why: ONE made file gives the Excel, the PDF, the print and the preview, as the papers of the θάλαμοι.
// Covering test: test/armory-print-book.test.ts.
import type ExcelJS from 'exceljs';
import { dmy, nowHM } from '../shared/dates';
import type { AppState } from '../shared/domain';
import {
  armoryNow,
  lostText,
  rackId,
  rackPages,
  ROOM_TITLE,
  roomTable,
  type RackPage,
  type RackRow,
  type WeaponPaper,
} from '../core/armory/paper';
import { RACK_COLS, roomSheet, type RoomSheet } from '../core/armory/paperLayout';
import type { Armory, RackView } from '../core/armory/places';
import { rackName } from '../core/armory/words';
import { armoryFileName } from '../core/forms/fileNames';
import { upper } from '../core/lib/text';
import type { WeaponPlan } from '../core/model/weaponPlan';
import { lookOf, newBook, type Made, type MadeSheet } from './excelKit';
import {
  addSheet,
  BOX,
  fitText,
  head,
  NO_DRAWING,
  picture,
  put,
  px,
  widths,
  type CellLook,
  type Ctx,
} from './excelRooms';

interface ArmoryCtx extends Ctx {
  paper: WeaponPaper;
  armory: Armory;
}

/** The third unit line of both papers. */
const PLACE = 'ΟΠΛΑΠΟΘΗΚΗ';
const TABLE_HEAD = ['ΘΕΣΗ', 'ΘΕΣΕΙΣ', 'ΟΠΛΑ', 'ΚΕΝΕΣ'];
const RACK_HEAD = ['ΘΕΣΗ', 'ΑΡΙΘΜΟΣ', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', 'ΘΑΛ.'];
const RACK_ROW_PT = 19;
/** The column of the name, left aligned. */
const NAME_COL = 3;

const heading = (c: ArmoryCtx, ws: ExcelJS.Worksheet, cols: number[], title: string) =>
  head(c, ws, cols, title, [PLACE], dmy(c.paper.day));

/** Px that one indent step takes from a cell. */
const INDENT_PX = 9;

/** One table row from column `col`, with borders; a long text gets smaller letters, a left text stands off the line. */
function line(c: ArmoryCtx, ws: ExcelJS.Worksheet, r: number, col: number, texts: (string | number)[], l: CellLook) {
  const indent = l.h === 'left' ? 1 : 0;
  for (const [i, text] of texts.entries()) {
    const f = fitText(c, String(text), px(ws, col + i) - indent * INDENT_PX, l.sz, l.b);
    put(c, ws, r, col + i, text, { border: BOX, ...l, ...f, indent });
  }
}

/** The table beside the drawing: the lines [from, to) of `all`. Returns the rows it used. */
function table(
  c: ArmoryCtx,
  ws: ExcelJS.Worksheet,
  top: number,
  all: RackRow[],
  [from, to]: [number, number],
  rowH: number,
) {
  const sz = Math.max(7, Math.min(10, Math.floor((rowH / 1.35) * 2) / 2));
  line(c, ws, top, 3, TABLE_HEAD, { sz, b: true, fill: true, h: 'center' });
  ws.getRow(top).height = rowH;
  for (const [k, row] of all.slice(from, to).entries()) {
    const total = from + k === all.length - 1;
    const r = top + 1 + k;
    const look: CellLook = { sz, b: total, h: 'center' };
    line(c, ws, r, 3, [row.name], { ...look, h: 'left' });
    line(c, ws, r, 4, [row.places, row.weapons, row.free || ''], look);
    ws.getRow(r).height = rowH;
  }
  return to - from + 1;
}

/** Rows under the table until the drawing fits; returns the last row of the body. */
function padTo(ws: ExcelJS.Worksheet, top: number, used: number, lay: RoomSheet): number {
  let height = Array.from({ length: used }, (_x, i) => ws.getRow(top + i).height).reduce((a, b) => a + b, 0);
  let row = top + used;
  while (height < lay.box.h) {
    const h = Math.min(lay.rowH, lay.box.h - height);
    ws.getRow(row++).height = h;
    height += h;
  }
  return row - 1;
}

/** The pages of one room: the drawing with its table, then the rest of a long table. */
function planSheets(c: ArmoryCtx, plan: WeaponPlan): { marks: MadeSheet[]; warning?: string } {
  const t = roomTable(c.armory, plan);
  const all = t.rows.length ? [...t.rows, t.total] : [];
  const lay = roomSheet(all.length);
  const name = upper(plan.name);
  const title = (c.s.weaponPlans ?? []).length > 1 ? `${ROOM_TITLE}: ${name}` : ROOM_TITLE;
  const png = c.paper.pics?.find((p) => p.plan === plan.id)?.png;
  let drawn = false;
  const pages: ([number, number] | null)[] = lay.pages.length ? lay.pages : [null];
  const marks = pages.map((part, i): MadeSheet => {
    const ws = addSheet(c, i ? `${name} ${i + 1}` : name, false, true);
    widths(ws, lay.cols);
    const { mark, body } = heading(c, ws, lay.cols, i ? title + ' (ΣΥΝΕΧΕΙΑ)' : title);
    const used = part ? table(c, ws, body, all, part, lay.rowH) : 0;
    const foot = i ? body + used - 1 : padTo(ws, body, used, lay);
    if (!i) drawn = !!png && picture(c, ws, body, png, lay.box);
    return { sheet: ws.name, key: 'main', ...mark, foot, cols: lay.cols.length };
  });
  return { marks, ...(drawn ? {} : { warning: NO_DRAWING(plan.name) }) };
}

/** One page of a rack: the title, the header and one row for each place. */
function rackSheet(c: ArmoryCtx, rack: RackView, page: RackPage, i: number): MadeSheet {
  const name = upper(rackName(rack.item));
  const ws = addSheet(c, i ? `${name} ${i + 1}` : name, true, true);
  widths(ws, RACK_COLS);
  const { mark, body } = heading(c, ws, RACK_COLS, page.title);
  line(c, ws, body, 1, RACK_HEAD, { sz: 10, b: true, fill: true, h: 'center' });
  ws.getRow(body).height = RACK_ROW_PT;
  for (const [k, row] of page.rows.entries()) {
    const r = body + 1 + k;
    const texts = [row.at, row.no, row.rank, row.name, row.room];
    for (const [col, text] of texts.entries())
      line(c, ws, r, col + 1, [text], { sz: 10, h: col === NAME_COL ? 'left' : 'center' });
    ws.getRow(r).height = RACK_ROW_PT;
  }
  return { sheet: ws.name, key: 'main', ...mark, foot: body + page.rows.length, cols: RACK_COLS.length };
}

/** The made book of one print job. `signed` = it has a place for the signatures; `warnings` = what is missing. */
export type ArmoryMade = Made & { signed: boolean; warnings: string[] };

/** The sheets of the chosen rooms, in the order of the state. */
function roomMarks(c: ArmoryCtx): { marks: MadeSheet[]; warnings: string[] } {
  const plans = (c.s.weaponPlans ?? []).filter((p) => c.paper.keys.includes(p.id));
  if (!plans.length) throw new Error('Διάλεξε οπλαποθήκη με κάτοψη.');
  const done = plans.map((p) => planSheets(c, p));
  return { marks: done.flatMap((d) => d.marks), warnings: done.flatMap((d) => (d.warning ? [d.warning] : [])) };
}

/**
 * The book of `paper` (the drawing of rooms, or the lists of racks) with the weapons as the register has them now.
 * Writes no signature: signMade does.
 * @see test/armory-print-book.test.ts
 */
export async function armoryBook(s: AppState, paper: WeaponPaper): Promise<ArmoryMade> {
  const armory = armoryNow(s, paper.day, nowHM());
  const c: ArmoryCtx = { wb: newBook(paper.day), s, paper, look: lookOf(s), armory };
  const racks = paper.what === 'rack' ? armory.racks.filter((r) => paper.keys.includes(rackId(r))) : [];
  if (paper.what === 'rack' && !racks.length) throw new Error('Διάλεξε οπλοβαστό.');
  const made =
    paper.what === 'room'
      ? roomMarks(c)
      : { marks: racks.flatMap((r) => rackPages(s, r).map((p, i) => rackSheet(c, r, p, i))), warnings: [] };
  const lost = lostText(armory);
  return {
    name: armoryFileName(
      s.settings,
      racks.map((r) => upper(rackName(r.item))),
      paper.day,
    ),
    data: Buffer.from(await c.wb.xlsx.writeBuffer()),
    marks: made.marks,
    signed: true,
    warnings: [...made.warnings, ...(lost ? [lost] : [])],
  };
}
