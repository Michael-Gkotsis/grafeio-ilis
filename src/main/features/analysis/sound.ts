// The check of what the screen sends to `exportAnalysis`.
//
// Purpose: `soundPart` = one sheet has the shape of `AnalysisSheet`; a number format is only one the screen makes.
// Does NOT: build or write the book (excelAnalysis.ts, exportIpc.ts).
// Owner layer: main, `features/analysis` (pure). Why: a format string goes into the file as it is, so its shape is checked.
// Covering test: test/tableview-print.test.ts.
import type { AnalysisSheet } from '../../../shared/ipc/analysis';

/** The most sheets of one book. */
export const MAX_PARTS = 40;

const isRow = (r: unknown): boolean =>
  Array.isArray(r) && r.every((v) => typeof v === 'string' || typeof v === 'number');
const isTexts = (r: unknown): boolean => Array.isArray(r) && r.every((v) => typeof v === 'string');

/**
 * '' = general, else what `formatOf` (renderer/pages/tableview/model/out.ts) makes: «0» or «#,##0», up to 2 decimals,
 * with or without «"%"»; a signed one is `"+"B;"−"B;B` with the same B three times.
 */
const FORMAT = /^(?:(?:#,##)?0(?:\.0{1,2})?(?:"%")?|"\+"((?:#,##)?0(?:\.0{1,2})?(?:"%")?);"−"\1;\1)?$/;
const isFormatRow = (r: unknown): boolean =>
  Array.isArray(r) && r.every((v) => typeof v === 'string' && FORMAT.test(v));
const isGrid = (g: unknown, row: (r: unknown) => boolean): boolean =>
  g === undefined || (Array.isArray(g) && g.every(row));

/** The largest picture: base64 letters and pixels a side. */
const MAX_PNG = 4_000_000;
const MAX_SIDE = 4096;

/** A picture is base64 of a PNG (its header) with a sensible size; missing = no picture. */
function isPicture(png: unknown): boolean {
  if (png === undefined) return true;
  if (typeof png !== 'string' || png.length > MAX_PNG || !/^[A-Za-z0-9+/]+={0,2}$/.test(png)) return false;
  const b = Buffer.from(png.slice(0, 48), 'base64');
  if (b.length < 24 || b.readUInt32BE(0) !== 0x89504e47) return false;
  const side = (n: number) => n > 0 && n <= MAX_SIDE;
  return side(b.readUInt32BE(16)) && side(b.readUInt32BE(20));
}

/** True when the sheet can be written. */
export const soundPart = (p: AnalysisSheet): boolean =>
  typeof p?.title === 'string' &&
  isPicture(p.png) &&
  isRow(p.heads) &&
  Array.isArray(p.rows) &&
  p.rows.every(isRow) &&
  (p.span === undefined || typeof p.span === 'string') &&
  (p.notes === undefined || isTexts(p.notes)) &&
  (p.totalFormats === undefined || isFormatRow(p.totalFormats)) &&
  isGrid(p.formats, isFormatRow) &&
  isGrid(p.meanings, isTexts);
