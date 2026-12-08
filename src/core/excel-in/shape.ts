// The shape detector: finds what a sheet contains, whatever the layout. Pure functions over the sheet model.
//   matrix   row labels × column headers of counts (ΗΚΑΙ / ΗΚΑΛ / ΔΚΤΗΣ)
//   list     one row per person (Δυναμολόγιο, Παρουσιολόγιο, ΚΥ 1, weapons...), 1–3 header rows
//   grid     people × days 1..31 (monthly duties), merged multi-day cells are one absence span
//   label    a word followed by its value («Λ/Υ:», «Αυλώνας, 25/09/26», «1. ΕΓΓΡΑΦΕΣ:»)
//   formulas cells that count another sheet (COUNTIF/COUNTIFS/SUMIF…): the data sheet, its columns and the words counted
// Every column/row/label carries a lexicon Match (concept + sure/suggest/unknown). Rule: prefer unknown to a wrong sure.
//
// Purpose: `detectSheet`, `detectBook` and `describeShape` (short text for people: logs, the real-file test); the finders
//   are in shapeLists.ts, shapeMatrix.ts, shapeGrids.ts, shapeLabels.ts and shapeFormulas.ts; the types in shapeTypes.ts.
// Does NOT: read a file (main/bookModel.ts makes the sheet model) or change anything.
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: ported from main (#343, «Μηχανή προσαρμογής 1/4»).
// Covering test: test/shape-accuracy.test.ts, test/real-templates.test.ts.
import { Grid, cellRef, colLetter, type SheetModel } from './sheetModel';
import { defaultLexicon, type Match } from './lexicon';
import { SCAN_ROWS } from './shapeCols';
import { condWord, findFormulas } from './shapeFormulas';
import { findGrids } from './shapeGrids';
import { findLabels } from './shapeLabels';
import { findLists } from './shapeLists';
import { findMatrices } from './shapeMatrix';
import type {
  BookShape,
  DetectOpts,
  FormulaSource,
  GridRegion,
  ListRegion,
  MatrixRegion,
  Region,
  SheetShape,
} from './shapeTypes';

export { parseCalls, parseRef } from './shapeFormulas';
export type * from './shapeTypes';

/** The first header row of a region: the order of regions in a sheet. */
const topOf = (x: Region): number => (x.type === 'grid' ? x.headerRow : x.headerRows[0]);

// a table whose first column holds ≥4 different ΗΚΑΙ rank rows is a matrix even when its header words made a list;
// a weaker matrix that overlaps a list gives way to the list (a roster's rank column is not a matrix)
const touch = (m: MatrixRegion, l: ListRegion) =>
  m.headerRows[0] <= l.r2 && l.headerRows[0] <= m.r2 && m.labelCol <= l.c2 && l.c1 <= m.c2;
const peopleCols = (l: ListRegion) =>
  l.cols.filter(
    (c) => c.match.confidence === 'sure' && /^person:(aa|name|last|first|father)$/.test(c.match.concept || ''),
  ).length;
const wins = (m: MatrixRegion, l: ListRegion) =>
  touch(m, l) &&
  m.labelCol === l.c1 &&
  peopleCols(l) === 0 &&
  new Set(
    m.rows
      .filter((x) => /^hkrow:/.test(x.match.concept || '') && x.match.confidence !== 'unknown')
      .map((x) => x.match.concept),
  ).size >= 4;

/** The lists, matrices and day grids of the sheet; where two overlap, one gives way. */
function findRegions(lex: ReturnType<typeof defaultLexicon>, g: Grid, scan: number): Region[] {
  // days 1..31 in a header row make a day grid (checked first: its left columns would look like a list); the «1 2 3…» numbering
  // row of a ΗΚΑΙ is not one, and a matrix wins over a grid that would use its header
  const grids0 = findGrids(lex, g, scan, () => false);
  const lists0 = findLists(
    lex,
    g,
    scan,
    grids0.map((x) => x.headerRow),
  );
  const matrices = findMatrices(lex, g, scan, []).filter((m) => !lists0.some((l) => touch(m, l) && !wins(m, l)));
  const lists = lists0.filter((l) => !matrices.some((m) => wins(m, l)));
  const grids = grids0.filter(
    (x) =>
      !matrices.some((m) => x.headerRow >= m.headerRows[0] && x.headerRow <= m.headerRows[1]) &&
      !lists.some((l) => x.headerRow >= l.headerRows[0] && x.headerRow <= l.r2),
  );
  return [...lists, ...matrices, ...grids].sort((a, b) => topOf(a) - topOf(b));
}

/** Is the cell inside a region? (A grid also covers its header row's day numbers one row up.) */
const coveredBy = (regions: Region[]) => (r: number, c: number) =>
  regions.some(
    (x) =>
      (x.type === 'grid' ? r >= x.headerRow - 1 && r <= x.r2 : r >= x.headerRows[0] && r <= x.r2) &&
      c >= (x.type === 'matrix' ? x.labelCol : x.c1) &&
      c <= x.c2,
  );

/** The same concept SURE in two columns of one table (a repeated header) is ambiguous: only the first stays sure. */
function demoteRepeated(regions: Region[]): void {
  for (const x of regions)
    for (const cs of x.type === 'grid' ? [x.left, x.right] : [x.cols]) {
      const seen = new Set<string>();
      for (const c of cs) {
        const k = c.match.concept;
        if (!k || c.match.confidence !== 'sure' || /^total:/.test(k)) continue;
        if (seen.has(k)) c.match = { ...c.match, confidence: 'suggest', why: 'ίδια στήλη δύο φορές' };
        else seen.add(k);
      }
    }
}

/** For each matrix cell, the word counted most often in the criteria column `col` (`k`: by row or by column). */
function votes(g: Grid, inside: FormulaSource['cells'], k: 'r' | 'c', col: number | undefined): Record<number, string> {
  const into: Record<number, string> = {};
  if (col == null) return into;
  const acc = new Map<number, Map<string, number>>();
  for (const x of inside) {
    const cd = x.conds.find((y) => y.col === col && condWord(g, y) != null);
    if (!cd) continue;
    const idx = k === 'r' ? x.r : x.c;
    const w = condWord(g, cd) as string;
    const mm = acc.get(idx) || new Map<string, number>();
    mm.set(w, (mm.get(w) || 0) + 1);
    acc.set(idx, mm);
  }
  for (const [idx, mm] of acc) into[idx] = [...mm.entries()].sort((a, b) => b[1] - a[1])[0][0];
  return into;
}

/** Matrices whose cells are counts of another sheet get `driven`: the data sheet, the criteria columns and the words. */
function attachDriven(g: Grid, regions: Region[], formulas: FormulaSource[]): void {
  for (const m of regions) {
    if (m.type !== 'matrix') continue;
    for (const f of formulas) {
      const inside = f.cells.filter((x) => x.r >= m.r1 && x.r <= m.r2 && x.c >= m.c1 && x.c <= m.c2);
      const area = (m.r2 - m.r1 + 1) * (m.c2 - m.c1 + 1);
      if (inside.length < Math.max(3, area * 0.15)) continue;
      const rankCol = f.critCols.find((x) => x.role === 'rank')?.col;
      const statusCol = f.critCols.find((x) => x.role === 'status')?.col;
      m.driven = {
        dataSheet: f.dataSheet,
        cells: inside.length,
        critCols: f.critCols,
        rowCrit: votes(g, inside, 'r', rankCol),
        colCrit: votes(g, inside, 'c', statusCol),
      };
      break;
    }
  }
}

const roleOf = (x: Region): string =>
  x.type === 'matrix'
    ? 'matrix' +
      (x.rows.filter((r) => /^hkrow:/.test(r.match.concept || '')).length >= 3 ? ':hk' : '') +
      (x.driven ? ':driven' : '')
    : x.type === 'list'
      ? 'list:' + x.subkind
      : 'grid';

/** What the sheet contains. `o.lexicon`: the names to know (default: the built-in ones); `o.scanRows`: how far down to look. */
export function detectSheet(sheet: SheetModel, o: DetectOpts = {}): SheetShape {
  const lex = o.lexicon || defaultLexicon();
  const scan = o.scanRows ?? SCAN_ROWS;
  const g = new Grid(sheet);
  const regions = findRegions(lex, g, scan);
  demoteRepeated(regions);
  const labels = findLabels(lex, g, scan, coveredBy(regions));
  const formulas = findFormulas(lex, g);
  attachDriven(g, regions, formulas);
  return { name: sheet.name, state: sheet.state, regions, labels, formulas, roles: regions.map(roleOf) };
}

/** The shape of every sheet of a book. */
export function detectBook(book: { sheets: SheetModel[] }, o: DetectOpts = {}): BookShape {
  return { sheets: book.sheets.map((s) => detectSheet(s, o)) };
}

const cf = (m: Match) =>
  m.confidence === 'unknown' ? '-' : (m.confidence === 'sure' ? 'SURE ' : 'suggest ') + m.concept;
const colsText = (cols: { c: number; leaf: string; match: Match }[]) =>
  cols.map((c) => colLetter(c.c) + ':' + (c.leaf || '·') + '→' + cf(c.match)).join(' | ');

const describeMatrix = (x: MatrixRegion): string =>
  '  matrix ' +
  cellRef(x.r1, x.labelCol) +
  ':' +
  cellRef(x.r2, x.c2) +
  ' rows=' +
  x.rows.length +
  ' cols=' +
  x.cols.length +
  (x.driven ? ' ← ' + x.driven.dataSheet : '') +
  '\n    cols: ' +
  colsText(x.cols) +
  '\n    rows: ' +
  x.rows.map((r) => r.text + '→' + cf(r.match)).join(' | ');

const describeList = (x: ListRegion): string =>
  '  list ' +
  cellRef(x.headerRows[0], x.c1) +
  ':' +
  cellRef(x.r2, x.c2) +
  ' rows=' +
  x.count +
  ' ' +
  x.subkind +
  '\n    cols: ' +
  colsText(x.cols);

const describeGrid = (x: GridRegion): string =>
  '  grid header row ' +
  (x.headerRow + 1) +
  ' days ' +
  colLetter(x.dayCols[0]) +
  '-' +
  colLetter(x.dayCols[1]) +
  ' people=' +
  x.people +
  ' spans=' +
  x.spans.length +
  '\n    left: ' +
  x.left.map((c) => c.leaf + '→' + cf(c.match)).join(' | ') +
  '\n    right: ' +
  x.right.map((c) => c.leaf + '→' + cf(c.match)).join(' | ');

const describeFormula = (f: FormulaSource): string =>
  '  counts «' +
  f.dataSheet +
  '» in ' +
  f.cells.length +
  ' cells; ' +
  f.critCols
    .map(
      (c) =>
        colLetter(c.col) +
        ' ' +
        c.role +
        ' [' +
        c.words
          .slice(0, 6)
          .map((w) => w.text)
          .join(', ') +
        ']',
    )
    .join(' ; ');

/** Short text for people (logs, the real-file test): the roles of the sheet, its regions, 30 labels and the counted sheets. */
export function describeShape(s: SheetShape): string {
  const lines: string[] = [
    (s.state !== 'visible' ? '[' + s.state + '] ' : '') + '«' + s.name + '»: ' + (s.roles.join(', ') || 'τίποτα'),
  ];
  for (const x of s.regions)
    lines.push(x.type === 'matrix' ? describeMatrix(x) : x.type === 'list' ? describeList(x) : describeGrid(x));
  for (const l of s.labels.slice(0, 30))
    lines.push(
      '  label ' +
        cellRef(l.r, l.c) +
        ' «' +
        l.text.slice(0, 40) +
        '» ' +
        l.match.confidence +
        ' ' +
        (l.match.concept || '?') +
        ' value ' +
        (l.value ? cellRef(l.value.r, l.value.c) : '-') +
        ' (' +
        l.side +
        ')',
    );
  for (const f of s.formulas) lines.push(describeFormula(f));
  return lines.join('\n');
}
