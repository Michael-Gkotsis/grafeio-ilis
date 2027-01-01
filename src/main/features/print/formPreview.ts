// The preview of a form on the screen: the same file the export writes, through the print layout.
//
// Purpose: `printSetup` (the settings and the sheets with which the print window opens a file: one function for the
//   print and for the screen) and `previewOf` (a produced form as pages of HTML, with the empty seats of the ΦΡΟΥΡΑ).
// Does NOT: fill a form (`produce` in features/exports does), open the print window (preview.ts) or draw its own
//   picture of the Excel: what the export makes (the user's own template, the profile of another unit, the header, the
//   signatures) is what shows, as it will be printed.
// Owner layer: main (architecture), `features/print`. Imports the print engine and shared/*.
// Why: ported from main (#377, src/main/formPreview.ts). `printPage` (the print window) and the screen preview call the same
//   `printSetup`, so what the screen shows is what the print window opens.
// Covering test: test/real-preview.test.ts.
import type { FormPv } from '../../../shared/api';
import {
  cleanOpts,
  fileBreaks,
  openBook,
  printDefaults,
  printKey,
  proposeFor,
  rememberedSheets,
  renderOpen,
  sheetFontSize,
  type Book,
  type PrintOpts,
} from '../../print';

/** What the preview needs from the result of the export (`ExportResult`). */
export interface Produced {
  name?: string;
  data: Buffer;
  warnings?: string[];
  empty?: string[];
  sheet?: string;
}
/** The monthly grid is big: the first pages are shown. */
const MAX_PAGES = 8;

/**
 * The settings and the sheets with which the print window opens a file.
 * @param saved what is saved for the form (`meta.json` printPrefs[printKey]); the page breaks are never kept
 * @param sheets the sheets asked for; without them, the remembered ones, else all visible sheets
 * @param fix the form has «Σταθερό μέγεθος γραμμάτων» (@decision Michael 4/11): «Όσες χρειάζονται» pages with the
 *   Excel's own letter size, over whatever was saved
 * @param _rep the file is a form of «Έντυπα». It no longer changes the start: every file starts with
 *   `firstProposal` (@decision Michael 8/12, PR 2.11; before: «Όσες χρειάζονται», Michael 25/11). Kept so that the
 *   callers do not change. What is saved for the form still wins.
 * @param own the file has its own pages (the personal card): each page starts at the same row as in the Excel file,
 *   whatever the paper and the margins; the value is the key under which the other settings are saved. All its sheets
 *   are printed: the window that made it has the choice (a saved choice of sheets would leave a room or a rack out).
 */
export async function printSetup(
  book: Book,
  fileName: string,
  saved: Partial<PrintOpts> | undefined,
  sheets?: string[],
  fix?: boolean,
  _rep?: boolean,
  own?: string,
) {
  const key = own ?? printKey(fileName);
  const visible = book.sheets.filter((x) => !x.hidden).map((x) => x.name);
  const defaults = printDefaults(key, sheets && sheets.length ? sheets : visible);
  const kept = {
    ...(saved || {}),
    breaks: undefined,
    // why: a file with its own pages is made for one job, so its sheets are never the ones of another job
    ...(own ? { pages: undefined, size: undefined, sheets: undefined } : {}),
  };
  // the sheets chosen last time (unless specific ones were asked for); if one is missing, the initial choice
  const rem = rememberedSheets(cleanOpts(kept, defaults).sheets, visible);
  // why `visible`: with no list the print takes only one sheet of a file with more than four
  const want = sheets?.length ? sheets : own ? visible : rem;
  let base = defaults;
  if (fix) {
    const sz = await sheetFontSize(book, (sheets && sheets[0]) || visible[0] || '');
    const f = cleanOpts({ pages: 'auto', size: sz }, defaults);
    base = { ...defaults, pages: f.pages, size: f.size };
  } else base = await proposeFor(book, want, defaults);
  const opts = cleanOpts(kept, base);
  if (fix) {
    opts.pages = base.pages;
    opts.size = base.size;
  }
  if (own) opts.breaks = await fileBreaks(book, want);
  if (rem) opts.sheets = rem;
  else delete opts.sheets;
  return { key, base, opts, want };
}

/**
 * A produced form as pages, with the print settings the app remembers for it.
 * @param sheet only this sheet
 * @param saved the saved print settings of this form
 * @param own see `printSetup`
 */
export async function previewOf(
  out: Produced,
  saved?: Partial<PrintOpts>,
  sheet?: string,
  own?: string,
): Promise<FormPv> {
  const t0 = Date.now();
  const name = out.name || 'προεπισκόπηση.xlsx';
  const book = await openBook(out.data);
  const su = await printSetup(book, name, saved, undefined, undefined, undefined, own);
  const doc = await renderOpen(book, {
    file: name,
    sheets: sheet ? [sheet] : su.want,
    layout: su.opts,
    refs: true,
    maxPages: MAX_PAGES,
  });
  const sheets = doc.sheets.map((x) => ({ name: x.name, html: x.html, pages: x.pages }));
  // the empty seats are marked on the sheet of the ΦΡΟΥΡΑ that the export filled
  const marks = out.empty && sheets.length === 1 ? out.empty : [];
  return { css: doc.css, sheets, warnings: out.warnings || [], marks, ms: Date.now() - t0 };
}

/**
 * The first page of a report as it will be printed: the same layout as the «Εκτύπωση» window (@decision Michael 25/11):
 * «Όσες χρειάζονται» unless the form has other saved settings.
 * @param saved the saved print settings of the form (the worker has no `meta.json`: the caller reads them)
 * @param fix the form has «Σταθερό μέγεθος γραμμάτων»
 * @param pages how many pages to render
 */
export async function renderReportPage(
  data: Buffer | Uint8Array,
  file: string,
  sheet: string,
  saved: Partial<PrintOpts> | undefined,
  fix: boolean,
  pages: number,
) {
  const book = await openBook(data);
  const su = await printSetup(book, file, saved, [sheet], fix, true);
  return renderOpen(book, { file, sheets: [sheet], layout: su.opts, refs: true, maxPages: pages });
}
