// Matrices: row labels × column headers of counts (ΗΚΑΙ / ΗΚΑΛ / ΔΚΤΗΣ) (`findMatrices`).
//
// Does NOT: find lists or grids (shapeLists.ts, shapeGrids.ts), or decide which region wins when two overlap (shape.ts).
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: ported from main (#343, «Μηχανή προσαρμογής 1/4»); the shape detector was one 1000-line file, split to meet the size rules.
// Covering test: test/shape-accuracy.test.ts.
import type { Grid } from './sheetModel';
import type { Lexicon, Match } from './lexicon';
import { COL_KINDS, ROW_KINDS, colInfo, isNum, spanTail, usable } from './shapeCols';
import type { Box, ColInfo, ListRegion, MatrixRegion, RowInfo } from './shapeTypes';

/** The row labels of column `c`: the text of every row that is not inside a list, with what the lexicon says. */
type LabelRow = { r: number; m: Match };

function hasNumbersOrFormula(g: Grid, r: number, c: number): boolean {
  for (let cc = c + 1; cc < Math.min(g.nCols, c + 30); cc++) {
    const v = g.value(r, cc);
    if (typeof v === 'number' || g.isFormula(r, cc)) return true;
  }
  return false;
}

const isTotal = (m: Match) => /^total:/.test(m.concept || '');

/** The run of rows that starts at hit `i`: its end row, how many hits it holds and the index of the next hit. */
function labelRun(g: Grid, c: number, lab: LabelRow[], hits: LabelRow[], i: number) {
  const startRow = hits[i].r;
  let endRow = startRow;
  let nh = 1;
  let j = i + 1;
  // extend while rows are contiguous (no empty label row)
  for (let r = startRow + 1; r < g.nRows; r++) {
    const t = g.textThrough(r, c);
    if (!t) break;
    const x = lab.find((y) => y.r === r);
    if (x && usable(x.m)) {
      endRow = r;
      if (!isTotal(x.m)) {
        nh++;
        if (j < hits.length && hits[j].r === r) j++;
      }
    } else if (r - endRow <= 1 && /^[\p{L}]/u.test(t) && t.length <= 40 && hasNumbersOrFormula(g, r, c)) endRow = r;
    else break;
  }
  return { startRow, endRow, nh, j };
}

/** The header band above a run: rows with ≥2 filled cells right of the label column (one sparse row between is allowed). */
function headerScan(g: Grid, c: number, startRow: number) {
  let top = startRow;
  let numbering: number | undefined;
  let lastDense = -1;
  let sparse = 0;
  for (let r = startRow - 1; r >= 0 && startRow - r <= 9; r--) {
    let n = 0;
    let ints = 0;
    for (let cc = c + 1; cc < g.nCols; cc++) {
      const t = g.textThrough(r, cc);
      if (t) {
        n++;
        if (/^\d{1,3}$/.test(t)) ints++;
      }
    }
    if (n < 2) {
      sparse++;
      if (sparse > 1) break;
      continue;
    }
    sparse = 0;
    if (lastDense < 0) lastDense = r;
    top = r;
    if (ints === n && n >= 5) numbering = r;
  }
  return { top, numbering, lastDense };
}

/** True when the band holds text in column `cc`. */
const filledIn = (g: Grid, band: [number, number], cc: number): boolean => {
  for (let r = band[0]; r <= band[1]; r++) if (g.textThrough(r, cc) !== '') return true;
  return false;
};

/**
 * After 2–4 blank columns: does the table go on? It does when the columns beyond are columns of the ΗΚΑΙ (a SURE column
 * word) with cells lined up in the same rows. Returns the first filled column beyond the gap, or -1.
 */
function continuesAfterGap(
  lex: Lexicon,
  g: Grid,
  from: number,
  cEnd: number,
  band: [number, number],
  textBand: [number, number],
  rows: [number, number],
): number {
  let nx = -1;
  for (let k = from; k < Math.min(g.nCols, cEnd + 6); k++)
    if (filledIn(g, band, k)) {
      nx = k;
      break;
    }
  if (nx < 0) return -1;
  let sureHk = 0;
  let any = 0;
  for (let k = nx; k < Math.min(g.nCols, nx + 4); k++) {
    if (!filledIn(g, band, k)) continue;
    const mm = colInfo(lex, g, textBand, k, COL_KINDS).match;
    if (usable(mm)) any++;
    if (/^hkcol:/.test(mm.concept || '') && mm.confidence === 'sure') sureHk++;
  }
  let rowsWith = 0;
  for (let r = rows[0]; r <= rows[1]; r++) {
    let b = false;
    for (let k = nx; k < Math.min(g.nCols, nx + 4); k++) if (g.value(r, k) != null || g.isFormula(r, k)) b = true;
    if (b) rowsWith++;
  }
  const ok = sureHk >= 2 || ((sureHk >= 1 || any >= 2) && rowsWith >= Math.max(2, (rows[1] - rows[0] + 1) * 0.3));
  return ok ? nx : -1;
}

/** The last data column: filled in the band, a single empty column inside is allowed (more only when the table goes on). */
function lastDataCol(
  lex: Lexicon,
  g: Grid,
  c: number,
  band: [number, number],
  textBand: [number, number],
  rows: [number, number],
): number {
  let cEnd = c;
  let gapc = 0;
  for (let cc = c + 1; cc < g.nCols; cc++) {
    if (filledIn(g, band, cc)) {
      cEnd = cc;
      gapc = 0;
      continue;
    }
    gapc++;
    if (gapc <= 1) continue;
    const nx = continuesAfterGap(lex, g, cc, cEnd, band, textBand, rows);
    if (nx < 0) break;
    cc = nx - 1;
    gapc = 0;
  }
  return cEnd;
}

/** The columns of the matrix. «Σύνολο» right after Τοποθετημένοι/Προσκολλημένοι is the force total. */
function matrixCols(lex: Lexicon, g: Grid, c: number, cEnd: number, textBand: [number, number]): ColInfo[] {
  const cols: ColInfo[] = [];
  for (let cc = c + 1; cc <= cEnd; cc++)
    if (!spanTail(g, textBand, cc)) cols.push(colInfo(lex, g, textBand, cc, COL_KINDS));
  for (const [k, x] of cols.entries())
    if (
      x.match.concept === 'hkcol:sum' &&
      x.match.confidence !== 'sure' &&
      k >= 2 &&
      cols[k - 1].match.concept === 'hkcol:attached' &&
      cols[k - 2].match.concept === 'hkcol:placed'
    )
      x.match = { ...x.match, confidence: 'sure', why: 'Σύνολο μετά από Τοποθετημένοι και Προσκολλημένοι' };
  return cols;
}

/** The matrix of the run `startRow`..`endRow` in label column `c`, or null when its header band or columns do not fit. */
function matrixAt(
  lex: Lexicon,
  g: Grid,
  c: number,
  startRow: number,
  endRow: number,
  hs: ReturnType<typeof headerScan>,
): MatrixRegion | null {
  const { top, numbering, lastDense } = hs;
  const band: [number, number] = [top, startRow - 1];
  // the number row sits at the bottom of the band: texts come from the rows above it
  const textBand: [number, number] =
    numbering != null && numbering === lastDense ? [band[0], lastDense - 1] : [band[0], lastDense];
  if (textBand[1] < textBand[0]) return null;
  const cEnd = lastDataCol(lex, g, c, band, textBand, [startRow, endRow]);
  const cols = matrixCols(lex, g, c, cEnd, textBand);
  if (cols.length < 4) return null; // a lookup list of rank words next to a table is not a matrix
  const rowsInfo: RowInfo[] = [];
  for (let r = startRow; r <= endRow; r++) {
    const t = g.textThrough(r, c);
    const m = lex.match(t, { kinds: ROW_KINDS });
    rowsInfo.push({ r, text: t, match: m, total: isTotal(m) });
  }
  return {
    type: 'matrix',
    r1: startRow,
    r2: endRow,
    c1: c + 1,
    c2: cEnd,
    labelCol: c,
    headerRows: band,
    cols,
    rows: rowsInfo,
    ...(numbering != null ? { numberingRow: numbering } : {}),
  };
}

/** The label rows of column `c` (rows outside the lists), and the ones the lexicon knows (not totals). */
function labelRows(lex: Lexicon, g: Grid, scan: number, c: number, inList: (r: number, c: number) => boolean) {
  const lab: LabelRow[] = [];
  for (let r = 0; r < Math.min(g.nRows, scan); r++) {
    if (inList(r, c)) continue;
    const t = g.text(r, c);
    if (!t || t.length > 40 || isNum(t)) continue;
    lab.push({ r, m: lex.match(t, { kinds: ROW_KINDS }) });
  }
  return { lab, hits: lab.filter((x) => usable(x.m) && !isTotal(x.m)) };
}

/** The matrices of the sheet: runs of ≥3 different rank rows in one of the first 14 columns, with a header band above. */
export function findMatrices(lex: Lexicon, g: Grid, scan: number, lists: ListRegion[]): MatrixRegion[] {
  const out: MatrixRegion[] = [];
  const inList = (r: number, c: number) =>
    lists.some((l) => r >= l.headerRows[0] && r <= l.r2 && c >= l.c1 && c <= l.c2);
  const taken: Box[] = [];
  for (let c = 0; c < Math.min(g.nCols, 14); c++) {
    const { lab, hits } = labelRows(lex, g, scan, c, inList);
    if (hits.length < 3) continue;
    // runs of rows: consecutive rows with a label (hit, total or unknown label) inside, starting at a hit
    let i = 0;
    while (i < hits.length) {
      const i0 = i;
      const { startRow, endRow, nh, j } = labelRun(g, c, lab, hits, i);
      i = Math.max(j, i + 1);
      const distinct = new Set(hits.filter((h) => h.r >= startRow && h.r <= endRow).map((h) => h.m.concept)).size;
      if (nh < 3 || distinct < 3 || distinct < nh * 0.7 || endRow - startRow > 80) continue;
      if (taken.some((b) => startRow >= b.r1 && startRow <= b.r2 && c >= b.c1 && c <= b.c2)) continue;
      const hs = headerScan(g, c, startRow);
      // a «ΒΑΘΜΟΙ» header cell is itself a hit: the table starts at the next hit
      if (hs.lastDense < 0) {
        if (/^group:/.test(hits[i0].m.concept || '')) i = i0 + 1;
        continue;
      }
      const reg = matrixAt(lex, g, c, startRow, endRow, hs);
      if (!reg) continue;
      out.push(reg);
      taken.push({ r1: hs.top, r2: endRow, c1: c, c2: reg.c2 });
    }
  }
  return out;
}
