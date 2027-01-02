// The Excel paper of the sketch of the camp: one page for each sketch, the drawing and the table of who is where.
//
// Purpose: `campBook` = a NEW file from core/camp/{paper,paperLayout}.ts; the marks let signMade add the header and the
//   signatures. The drawing is a PNG made by the window. The sheet helpers are those of excelRooms.ts.
// Does NOT: count anything (core/camp does), read the locked file (the caller gives the sketches) or put signatures.
// Owner layer: main (architecture); heavy: it needs ExcelJS, so it is loaded only inside the excel bundle.
// Why: the names of the sheets say nothing of the camp, since a print setting is kept by sheet name.
// Covering test: test/camp-print-book.test.ts.
import type ExcelJS from 'exceljs';
import { dmy } from '../shared/dates';
import type { AppState } from '../shared/domain';
import { campTitle, campSpace, paperSketches, tableFor, type CampPaper, type CampTable } from '../core/camp/paper';
import { campLayout, GAP_PT, type CampLayout, type CampPage } from '../core/camp/paperLayout';
import type { CampPlan } from '../core/camp/types';
import { defaultStem, fileName } from '../core/forms/fileNames';
import { lookOf, newBook, type Made, type MadeSheet } from './excelKit';
import { addSheet, BOX, head, picture, put, widths, type Ctx } from './excelRooms';

interface CampCtx extends Ctx {
  paper: CampPaper;
}

/** The made book of one print job; `warnings` = what is missing. */
export type CampMade = Made & { warnings: string[] };

const NO_SKETCH = (name: string): string => `${name}: το σχέδιο δεν μπήκε στο χαρτί.`;

// The head row and the rows of one page from row `top`; returns the last row.
function tableRows(
  c: CampCtx,
  ws: ExcelJS.Worksheet,
  top: number,
  table: CampTable,
  lay: CampLayout,
  page: CampPage,
): number {
  const { span, sz, cols } = lay;
  const cell = { sz, border: BOX, wrap: true, indent: 1 };
  const at = (group: number) => 2 + group * span;
  put(c, ws, top, 1, table.head[0]!, { ...cell, b: true, fill: true });
  for (const [i, text] of table.head.slice(1).entries())
    put(c, ws, top, at(i), text, { ...cell, b: true, fill: true }, span);
  ws.getRow(top).height = lay.rowH;
  for (const [k, row] of table.rows.slice(page.from, page.to).entries()) {
    const r = top + 1 + k;
    put(c, ws, r, 1, row.place, { ...cell, b: true });
    if (row.merged !== undefined) put(c, ws, r, 2, row.merged, cell, cols.length - 1);
    else for (const [i, text] of row.cells.entries()) put(c, ws, r, at(i), text, cell, span);
    // the name of a place with two rows is one cell over both
    const next = table.rows[page.from + k + 1];
    if (next?.place === '' && page.from + k + 1 < page.to) ws.mergeCells(r, 1, r + 1, 1);
    ws.getRow(r).height = page.heights[k]!;
  }
  return top + page.to - page.from;
}

// The pages of one sketch: the drawing with the table under it, then the rest of a long table.
function sketchSheets(c: CampCtx, plan: CampPlan, plans: readonly CampPlan[], n: number) {
  const table = tableFor(c.s, c.paper, plan, plans);
  const lay = campLayout(table, campSpace(c.s));
  const title = campTitle(c.paper.show, plan, plans.length > 1);
  // why the day of the print: the plain sketch says nothing of a duty day
  const date = c.paper.show === 'plain' ? dmy(c.paper.day) : undefined;
  const png = c.paper.pics.find((p) => p.plan === plan.id)?.png;
  let drawn = false;
  const pages: (CampPage | null)[] = lay.pages.length ? lay.pages : [null];
  const marks = pages.map((page, i): MadeSheet => {
    const name = 'ΣΧΕΔΙΟ' + (n ? ' ' + (n + 1) : '') + (i ? ' ΣΥΝΕΧΕΙΑ' + (i > 1 ? ' ' + i : '') : '');
    const ws = addSheet(c, name, false, true);
    widths(ws, lay.cols);
    const { mark, body } = head(c, ws, lay.cols, i ? title + ' (ΣΥΝΕΧΕΙΑ)' : title, [], date);
    let top = body;
    if (!i) {
      ws.getRow(body).height = lay.box.h;
      drawn = !!png && picture(c, ws, body, png, lay.box);
      ws.getRow(body + 1).height = GAP_PT;
      top = body + 2;
    }
    const foot = page ? tableRows(c, ws, top, table!, lay, page) : body;
    // why fixed: the columns and the rows are already measured, so a wider column would only make the page smaller
    return { sheet: ws.name, key: 'main', ...mark, foot, cols: lay.cols.length, fixed: true };
  });
  return { marks, warnings: drawn ? [] : [NO_SKETCH(plan.name)] };
}

/**
 * The book of `paper` as of `paper.day`. Writes no signature: signMade does.
 * @param plans every sketch of the open drawing; `s` = the state with the soldiers of the offices below
 * @see test/camp-print-book.test.ts
 */
export async function campBook(s: AppState, paper: CampPaper, plans: readonly CampPlan[]): Promise<CampMade> {
  const c: CampCtx = { wb: newBook(paper.day), s, paper, look: lookOf(s) };
  const chosen = paperSketches(plans, paper.plans);
  if (!chosen.length) throw new Error('Διάλεξε σχέδιο.');
  const done = chosen.map((p, n) => sketchSheets(c, p, plans, n));
  return {
    name: fileName(s.settings, 'campPlan', defaultStem(s.settings, 'campPlan'), paper.day, 'xlsx'),
    data: Buffer.from(await c.wb.xlsx.writeBuffer()),
    marks: done.flatMap((d) => d.marks),
    warnings: done.flatMap((d) => d.warnings),
  };
}
