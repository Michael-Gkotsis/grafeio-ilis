// The Excel papers of the θάλαμοι: one sheet for each κάτοψη, «ΚΑΛΥΨΗ ΘΑΛΑΜΩΝ» and «ΚΑΡΤΕΛΑΚΙΑ».
//
// Purpose: `roomsBook` = a NEW file from the rows of core/rooms/paper.ts; the marks let signMade add the header and the
//   signatures (the κατόψεις only: `signed`). The drawing is a PNG made by the window.
// Does NOT: count anything (core/rooms does), put signatures (signMade) or draw the plan.
// Owner layer: main (architecture); heavy: it needs ExcelJS, so it is loaded only inside the excel bundle.
// Why: ONE made file gives the Excel, the PDF, the print and the preview, as the «Ατομική καρτέλα».
// Covering test: test/room-print-book.test.ts.
import type ExcelJS from 'exceljs';
import { DOW_FULL, dmy, parseD, type ISODate } from '../shared/dates';
import type { AppState } from '../shared/domain';
import { roomFileName } from '../core/forms/fileNames';
import { upper } from '../core/lib/text';
import {
  coverTable,
  labelsOf,
  paperPlans,
  type CoverTable,
  planFoot,
  planLines,
  planTitle,
  type PlanLine,
  type RoomLabel,
  type RoomPaper,
} from '../core/rooms/paper';
import { PAGE_W, planSheet, type ListPage, type PlanSheet } from '../core/rooms/paperLayout';
import { planName } from '../core/rooms/plans';
import type { RoomPlan } from '../core/model/roomPlan';
import { pngSize } from './excelAnalysis';
import { lookOf, newBook, type Made, type MadeSheet } from './excelKit';
import { textPx } from './textfit';
import { sheetSafe } from './xlsx';

type Look = ReturnType<typeof lookOf>;
/** What the shared helpers need of one print job (also of main/excelArmory.ts). */
export interface Ctx {
  wb: ExcelJS.Workbook;
  s: AppState;
  paper: { day: ISODate };
  look: Look;
}
interface RoomCtx extends Ctx {
  paper: RoomPaper;
}

/** The warning when a drawing did not arrive. */
export const NO_DRAWING = (name: string): string => `${name}: η κάτοψη δεν μπήκε στο χαρτί. Η λίστα μπήκε κανονικά.`;

const GREY = 'FFE8E8E8';
const FAINT = 'FF666666';
const MIN_SZ = 7;
const THIN = { style: 'thin' as const };
export const BOX = { top: THIN, left: THIN, bottom: THIN, right: THIN };
export const FILL: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GREY } };

export interface CellLook {
  sz: number;
  b?: boolean;
  u?: boolean;
  h?: 'left' | 'center' | 'right';
  fill?: boolean;
  faint?: boolean;
  border?: Partial<ExcelJS.Borders>;
  wrap?: boolean;
  /** Room between the left border and the text, in Excel's indent steps. */
  indent?: number;
}

/** One cell, or `span` merged cells, with one look. */
export function put(
  c: Ctx,
  ws: ExcelJS.Worksheet,
  r: number,
  col: number,
  value: string | number,
  l: CellLook,
  span = 1,
) {
  const style: Partial<ExcelJS.Style> = {
    font: {
      name: c.look.F,
      size: l.sz,
      bold: !!l.b,
      underline: !!l.u,
      ...(l.faint ? { color: { argb: FAINT } } : {}),
    },
    alignment: {
      horizontal: l.h ?? 'left',
      vertical: 'middle',
      wrapText: !!l.wrap,
      ...(l.indent ? { indent: l.indent } : {}),
    },
    ...(l.border ? { border: l.border } : {}),
    ...(l.fill ? { fill: FILL } : {}),
  };
  const row = ws.getRow(r);
  row.getCell(col).value = value === '' ? null : value;
  for (let i = col; i < col + span; i++) row.getCell(i).style = style;
  if (span > 1) ws.mergeCells(r, col, r, col + span - 1);
}

/** The letters that hold `text` in `px`: never under 7 pt, then the text wraps and the row grows. */
export function fitText(c: Ctx, text: string, px: number, sz: number, b = false): { sz: number; wrap: boolean } {
  const wide = textPx(text, { name: c.look.F, sz, b });
  const small = Math.max(MIN_SZ, Math.min(sz, Math.floor(((sz * (px - 6)) / Math.max(1, wide)) * 2) / 2));
  return { sz: small, wrap: textPx(text, { name: c.look.F, sz: small, b }) > px - 6 };
}

/** Column widths in px (Excel counts characters of 7 px). */
export const widths = (ws: ExcelJS.Worksheet, px: readonly number[]): void => {
  px.map((w, i) => (ws.getColumn(i + 1).width = Math.round(((w - 5) / 7) * 100) / 100));
};

/** A new A4 sheet with a name no other sheet has. */
export function addSheet(c: Ctx, name: string, portrait: boolean, onePage: boolean): ExcelJS.Worksheet {
  const used = c.wb.worksheets.map((w) => w.name.toLowerCase());
  const base = sheetSafe(name);
  let sheet = base;
  for (let n = 2; used.includes(sheet.toLowerCase()); n++) sheet = base.slice(0, 27) + ' (' + n + ')';
  return c.wb.addWorksheet(sheet, {
    pageSetup: {
      paperSize: 9,
      orientation: portrait ? 'portrait' : 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: onePage ? 1 : 0,
      horizontalCentered: true,
      margins: { left: 0.3, right: 0.3, top: 0.35, bottom: 0.35, header: 0.2, footer: 0.2 },
    },
    views: [{ showGridLines: false }],
  });
}

const dayText = (d: ISODate): string => upper(DOW_FULL[parseD(d).getDay()]) + ' ' + dmy(d);

/**
 * Unit lines at the top left, the day at the top right, the title under them. Returns the marks' head and next row.
 * @param extra more unit lines; @param date the day as the paper writes it, with the weekday when not given
 */
export function head(
  c: Ctx,
  ws: ExcelJS.Worksheet,
  cols: number[],
  title: string,
  extra: string[] = [],
  date = dayText(c.paper.day),
) {
  const n = cols.length;
  const dateSpan = n > 2 ? 3 : 1;
  const unit = [...c.s.settings.unit.filter(Boolean).map((u) => upper(u)), ...extra];
  const lines = unit.length ? unit : [''];
  for (const [i, line] of lines.entries()) {
    put(c, ws, i + 1, 1, line, { sz: 10, b: true });
    ws.getRow(i + 1).height = 14;
  }
  put(c, ws, 1, n - dateSpan + 1, date, { sz: 10, b: true, h: 'right' }, dateSpan);
  const t = lines.length + 1;
  put(c, ws, t, 1, title, { sz: 13, b: true, u: true, h: 'center' }, n);
  ws.getRow(t).height = 24;
  ws.getRow(t + 1).height = 6;
  const mark = {
    head: lines.map((_l, i) => 'A' + (i + 1)),
    date: [ws.getColumn(n - dateSpan + 1).letter + '1'],
    title: ['A' + t],
  };
  return { mark, body: t + 2 };
}

const LIST_HEAD = ['ΚΡΕΒΑΤΙ', 'ΟΝΟΜΑ', 'ΦΟΡΙΑΜΟΣ'];

/** One part of the list: the heading and its lines, at the columns `col`…`col`+2. */
function listPart(c: Ctx, ws: ExcelJS.Worksheet, top: number, col: number, lines: PlanLine[], rowH: number): void {
  const sz = Math.max(MIN_SZ, Math.min(10, Math.floor((rowH / 1.35) * 2) / 2));
  const cell = { border: BOX };
  for (const [i, h] of LIST_HEAD.entries())
    put(c, ws, top, col + i, h, {
      ...cell,
      sz: fitText(c, h, px(ws, col + i), sz, true).sz,
      b: true,
      fill: true,
      h: 'center',
    });
  for (const [k, line] of lines.entries()) {
    const r = top + 1 + k;
    const texts = [line.code, line.name, line.lockers];
    for (const [i, text] of texts.entries()) {
      const f = fitText(c, text, px(ws, col + i), sz);
      const h = i === 1 ? 'left' : 'center';
      put(c, ws, r, col + i, text, { ...cell, ...f, h, faint: line.empty });
      if (f.wrap) ws.getRow(r).height = Math.max(ws.getRow(r).height ?? rowH, f.sz * 2.6);
    }
  }
}

export const px = (ws: ExcelJS.Worksheet, col: number): number => (ws.getColumn(col).width ?? 9) * 7 + 5;

/** The parts of one page side by side, from `top`; `first` = the column of the first ΚΡΕΒΑΤΙ. Returns the rows used. */
function listRows(c: Ctx, ws: ExcelJS.Worksheet, top: number, page: ListPage, lines: PlanLine[], first: number) {
  const count = Math.max(...page.parts.map(([a, b]) => b - a)) + 1;
  for (let i = 0; i < count; i++) ws.getRow(top + i).height = page.rowH;
  for (const [i, [a, b]] of page.parts.entries()) listPart(c, ws, top, first + i * 4, lines.slice(a, b), page.rowH);
  return count;
}

/** The drawing at the top left of the body, at the size of its box. */
export function picture(
  c: Pick<Ctx, 'wb'>,
  ws: ExcelJS.Worksheet,
  top: number,
  png: string,
  box: PlanSheet['box'],
): boolean {
  const size = pngSize(png);
  if (!size) return false;
  const w = box.w / 0.75;
  const h = box.h / 0.75;
  const k = Math.min(w / size.w, h / size.h);
  const id = c.wb.addImage({ base64: png, extension: 'png' });
  ws.addImage(id, {
    tl: { col: 0, row: top - 1 },
    ext: { width: Math.round(size.w * k), height: Math.round(size.h * k) },
  });
  return true;
}

/** The sheet of one κάτοψη and, when the list is longer than a page, the sheets that go on with it. */
function planSheets(c: RoomCtx, plan: RoomPlan): { mark: MadeSheet; warning?: string } {
  const names = c.paper.names !== false;
  const lines = c.paper.list === false ? null : planLines(c.s, plan, names);
  const lay = planSheet(lines?.length ?? null);
  const name = upper(planName(c.s, plan));
  const ws = addSheet(c, name, false, true);
  widths(ws, lay.cols);
  const { mark, body } = head(c, ws, lay.cols, planTitle(c.s, plan));
  const listCount = lines && lay.first.parts.length ? listRows(c, ws, body, lay.first, lines, 3) : 0;
  // the rows under the list that the drawing still needs
  let height = Array.from({ length: listCount }, (_x, i) => ws.getRow(body + i).height).reduce((a, b) => a + b, 0);
  let row = body + listCount;
  while (height < lay.box.h) {
    const h = Math.min(lay.first.rowH, lay.box.h - height);
    ws.getRow(row++).height = h;
    height += h;
  }
  const png = c.paper.pics?.find((p) => p.plan === plan.id)?.png;
  const drawn = !!png && picture(c, ws, body, png, lay.box);
  ws.getRow(row).height = 8;
  put(c, ws, row + 1, 1, planFoot(c.s, plan, names), { sz: 10, b: true }, lay.cols.length);
  ws.getRow(row + 1).height = 18;
  for (const [i, page] of lay.more.entries()) moreSheet(c, plan, page, lines!, i);
  return {
    mark: { sheet: ws.name, key: 'main', ...mark, foot: row + 1, cols: lay.cols.length },
    ...(drawn ? {} : { warning: NO_DRAWING(planName(c.s, plan)) }),
  };
}

/** A page with the rest of a long list, three parts side by side. */
function moreSheet(c: Ctx, plan: RoomPlan, page: ListPage, lines: PlanLine[], i: number): void {
  const ws = addSheet(c, upper(planName(c.s, plan)) + ' ' + (i + 2), false, true);
  const third = [14, 58, 220, 72];
  const cols = [...third, ...third, ...third];
  widths(ws, cols);
  const { body } = head(c, ws, cols, planTitle(c.s, plan) + ' (ΣΥΝΕΧΕΙΑ)');
  listRows(c, ws, body, page, lines, 2);
}

function coverSheet(c: RoomCtx, total?: CoverTable): MadeSheet {
  const table = total ?? coverTable(c.s, c.paper.rooms, c.paper.day);
  const ws = addSheet(c, 'ΚΑΛΥΨΗ ΘΑΛΑΜΩΝ', false, false);
  const first = 190;
  const other = Math.floor((PAGE_W - first) / (table.head.length - 1));
  const cols = [first, ...table.head.slice(1).map(() => Math.min(92, other))];
  widths(ws, cols);
  const { mark, body } = head(c, ws, cols, 'ΚΑΛΥΨΗ ΘΑΛΑΜΩΝ');
  const row = (r: number, cells: (string | number)[], l: CellLook) => {
    for (const [i, v] of cells.entries()) {
      const f = fitText(c, String(v), cols[i], l.sz, l.b);
      put(c, ws, r, i + 1, v, { border: BOX, h: i ? 'center' : 'left', ...l, sz: f.sz, wrap: l.wrap || f.wrap });
    }
    ws.getRow(r).height = l.wrap ? 30 : 19;
  };
  row(body, table.head, { sz: 9, b: true, fill: true, h: 'center', wrap: true });
  const strong = new Set(table.strong);
  for (const [i, cells] of table.rows.entries()) row(body + 1 + i, cells, { sz: 11, b: strong.has(i) });
  const foot = body + 1 + table.rows.length;
  row(foot, table.total, { sz: 11, b: true, fill: true });
  return { sheet: ws.name, key: 'main', ...mark, foot, cols: cols.length, repeat: body };
}

const LABEL_COLS = 3;
const LABEL_W = 240;
const LABEL_H = [26, 20, 20];
/** Rows of labels on one page of A4 portrait at the scale of the sheet. */
export const LABEL_ROWS = 11;
const DASH = { style: 'dashed' as const };

function putLabel(c: Ctx, ws: ExcelJS.Worksheet, r: number, col: number, label: RoomLabel): void {
  const texts = [label.title, label.line1, label.line2];
  for (const [i, text] of texts.entries()) {
    const border = { left: DASH, right: DASH, ...(i === 0 ? { top: DASH } : {}), ...(i === 2 ? { bottom: DASH } : {}) };
    const f = fitText(c, text, LABEL_W, i ? 11 : 16, !i);
    put(c, ws, r + i, col, text, { ...f, b: !i, h: 'center', border });
    if (f.wrap) ws.getRow(r + i).height = Math.max(ws.getRow(r + i).height, f.sz * 2.6);
  }
}

function labelSheet(c: RoomCtx): void {
  const labels = labelsOf(c.s, c.paper.rooms, c.paper);
  const ws = addSheet(c, 'ΚΑΡΤΕΛΑΚΙΑ', true, false);
  // a fixed scale and our own page breaks: fit-to-page ignores them, and a label must never part over two pages
  ws.pageSetup.fitToPage = false;
  ws.pageSetup.scale = 94;
  widths(ws, Array(LABEL_COLS).fill(LABEL_W));
  for (const [i, label] of labels.entries()) {
    const line = Math.floor(i / LABEL_COLS);
    const r = line * LABEL_H.length + 1;
    if (i % LABEL_COLS === 0) LABEL_H.map((h, k) => (ws.getRow(r + k).height = h));
    putLabel(c, ws, r, (i % LABEL_COLS) + 1, label);
  }
  const lines = Math.ceil(labels.length / LABEL_COLS);
  for (let n = LABEL_ROWS; n < lines; n += LABEL_ROWS) ws.getRow(n * LABEL_H.length).addPageBreak();
  if (!labels.length) put(c, ws, 1, 1, 'ΚΑΝΕΝΑ ΚΑΡΤΕΛΑΚΙ', { sz: 11 });
}

/** The made book of one print job. `signed` = it has a place for the signatures; `warnings` = what is missing. */
export type RoomsMade = Made & { signed: boolean; warnings: string[] };

/**
 * The book of `paper` (κατόψεις, coverage or labels) as of `paper.day`. Writes no signature: signMade does.
 * `total` = the ready table of a total (core/rooms/paperTotal.ts): then `s` gives only the unit lines of the head.
 * @see test/room-print-book.test.ts
 */
export async function roomsBook(s: AppState, paper: RoomPaper, total?: CoverTable): Promise<RoomsMade> {
  const c: RoomCtx = { wb: newBook(paper.day), s, paper, look: lookOf(s) };
  const sheets = paper.what === 'plan' ? paperPlans(s, paper.rooms).map((p) => planSheets(c, p)) : ([] as never[]);
  if (paper.what === 'plan' && !sheets.length) throw new Error('Διάλεξε θάλαμο με κάτοψη.');
  const marks = paper.what === 'cover' ? [coverSheet(c, total)] : sheets.map((x) => x.mark);
  if (paper.what === 'labels') labelSheet(c);
  return {
    name: roomFileName(s.settings, paper.what, paper.day),
    data: Buffer.from(await c.wb.xlsx.writeBuffer()),
    marks,
    signed: paper.what === 'plan',
    warnings: sheets.flatMap((x) => (x.warning ? [x.warning] : [])),
  };
}
