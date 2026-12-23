// The first proposal of the «Εκτύπωση» window: a page the user can read.
//
// Purpose: `firstProposal` (pure: the settings the window starts with, from the measured sheets), `proposeFor` (the
//   same for the sheets of an opened book) and `fileBreaks` (the pages of the file itself).
// Does NOT: read what the user saved (printSetup does: a saved choice always wins), draw pages or print.
// Owner layer: main (architecture), `shared/print`. Pure number work on the measured sheets; no Electron, no fs.
// Why: the old start was often «1 page at 2,5 pt» (month papers, P-103 P-149) or «26 sheets in landscape» (a sheet per
//   room, P-138), and a form with its own page setup was printed with the choice made for another file (P-084).
//   @decision Michael 8/12 (PR 2.11): start with the page set-up of the file when it has one; else with the fewest
//   pages whose letters are 7 pt or more; never one page under 6 pt as the first proposal (the window still says so).
// Covering test: test/pr211-print-first-proposal.test.ts.
import type { PrintOpts } from './options';
import { planFile } from './plan';
import { planDoc } from './planFit';
import { wantedSheets } from './render';
import { geoOf } from './sheetGeo';
import type { Book } from './book';
import type { Geo } from './types';

/** The smallest letters (pt on paper) a first proposal may have, when more pages can fix it. */
export const READABLE_PT = 7;
/** The window offers at most this many pages per sheet as a number; more means «Όσες χρειάζονται» at 7 pt. */
const MAX_PAGES = 20;
/** Margin rounding: a file margin up to this (cm) is «Στενά», up to the next limit «Κανονικά», else «Φαρδιά». */
const NARROW_UP_TO_CM = 0.9;
const NORMAL_UP_TO_CM = 1.9;
/** The biggest letter size the window can ask for (`cleanOpts` allows 5 to 24 pt). */
const MAX_SIZE = 24;
/** Rounding room (pt) when the letters of a plan are compared with the target. */
const TOLERANCE = 0.05;

const minPt = (geos: Geo[], o: PrintOpts) => Math.min(...planDoc(geos, o).map((p) => p.pt));
const rowPagesOf = (o: PrintOpts, geos: Geo[]) =>
  Math.max(...planDoc(geos, o).map((p) => new Set(p.order.map(([rows]) => rows[0])).size));

/** True when the sheet says how it prints (an orientation or a paper size in its page setup). */
const hasPageSetup = (g: Geo) => /\b(orientation|paperSize|fitToWidth|fitToHeight)="/.test(g.ps);

/** The window settings that say the same as the page setup of the sheets: paper, orientation, margins, row pages. */
function fromFile(geos: Geo[], base: PrintOpts): PrintOpts {
  const plans = geos.map((g) => planFile(g));
  const land = plans.every((p) => p.landscape) ? 'l' : plans.some((p) => p.landscape) ? 'auto' : 'p';
  const left = Math.min(...plans.map((p) => (p.M.l / 96) * 2.54));
  const m = left <= NARROW_UP_TO_CM ? 'narrow' : left <= NORMAL_UP_TO_CM ? 'normal' : 'wide';
  const rowPages = Math.max(...plans.map((p) => new Set(p.order.map(([rows]) => rows[0])).size));
  return {
    ...base,
    or: land,
    paper: plans.some((p) => p.paper.name === 'A3') ? 'A3' : 'A4',
    m: base.m === 'normal' ? m : base.m,
    pages: Math.min(MAX_PAGES, Math.max(1, rowPages)),
  };
}

/**
 * The fewest pages (per sheet) with letters of `READABLE_PT` or more. A sheet that is too wide for the paper cannot reach
 * 7 pt with any number of pages: then the target is the biggest letters the width allows.
 */
function fewestReadable(geos: Geo[], base: PrintOpts): PrintOpts {
  const reach = minPt(geos, { ...base, pages: 'auto', size: MAX_SIZE });
  const target = Math.min(READABLE_PT, reach);
  const one = { ...base, pages: 1 };
  if (minPt(geos, one) >= target - TOLERANCE) return one;
  const need = rowPagesOf({ ...base, pages: 'auto', size: Math.max(5, target) }, geos);
  const n = { ...base, pages: Math.min(MAX_PAGES, Math.max(1, need)) };
  // «fewest pages» with the biggest letters those pages allow; a count the planner cannot reach keeps «Όσες χρειάζονται»
  if (need <= MAX_PAGES && minPt(geos, n) >= target - TOLERANCE) return n;
  return { ...base, pages: 'auto', size: Math.max(5, target) };
}

/**
 * The settings the window starts with when the user saved nothing.
 * @param geos the measured sheets that will be printed
 * @param base the defaults of the form (`printDefaults`): sides, page numbers and the special margins stay as they are
 * @returns the page set-up of the file when the letters stay readable (7 pt or more); else the fewest pages with
 *   letters of 7 pt or more. Several sheets (a sheet per room): each sheet gets its own pages with the same letters.
 */
export function firstProposal(geos: Geo[], base: PrintOpts): PrintOpts {
  if (!geos.length) return base;
  if (geos.every(hasPageSetup)) {
    const file = fromFile(geos, base);
    if (minPt(geos, file) >= READABLE_PT) return file;
  }
  return fewestReadable(geos, base);
}

/** True when the sheets `asked` can print on A4 (standing or lying) with letters of `READABLE_PT` or more. */
export async function readableOnA4(book: Book, asked: string[] | undefined, base: PrintOpts): Promise<boolean> {
  const geos = await geosOf(book, asked);
  const a4: PrintOpts = { ...base, paper: 'A4', or: 'auto', pages: 'auto', size: MAX_SIZE };
  return !geos.length || minPt(geos, a4) >= READABLE_PT - TOLERANCE;
}

/**
 * `firstProposal` for the sheets a render of `asked` would print.
 * @param asked the sheets asked for; without them, what the render picks
 */
export async function proposeFor(book: Book, asked: string[] | undefined, base: PrintOpts): Promise<PrintOpts> {
  return firstProposal(await geosOf(book, asked), base);
}

/**
 * The rows where the pages of the file itself start (its own scale and page breaks), for each sheet with 2+ pages. With
 * them as `breaks` the window shows the same rows on each page as the Excel file.
 */
export async function fileBreaks(book: Book, asked: string[] | undefined): Promise<Record<string, number[]>> {
  const geos = await geosOf(book, asked);
  const starts = geos.map((g): [string, number[]] => [
    g.sh.name,
    [...new Set(planFile(g).order.flatMap(([rows]) => rows.slice(0, 1)))].slice(1),
  ]);
  return Object.fromEntries(starts.filter(([, rows]) => rows.length));
}

async function geosOf(book: Book, asked: string[] | undefined): Promise<Geo[]> {
  const geos: Geo[] = [];
  // one at a time: the book loads its sheets on demand and the geometry cache is shared
  for (const name of wantedSheets(book, asked))
    geos.push(
      await geoOf(
        book,
        name,
        book.sheets.findIndex((x) => x.name === name),
      ),
    );
  return geos;
}
