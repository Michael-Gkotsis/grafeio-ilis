// Lists: one row per person (Δυναμολόγιο, Παρουσιολόγιο, ΚΥ 1, weapons...) with 1–3 header rows (`findLists`).
//
// Does NOT: find matrices or grids (shapeMatrix.ts, shapeGrids.ts), or decide which region wins when two overlap (shape.ts).
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: ported from main (#343, «Μηχανή προσαρμογής 1/4»); the shape detector was one 1000-line file, split to meet the size rules.
// Covering test: test/shape-accuracy.test.ts.
import { valueText, type Grid } from './sheetModel';
import type { Lexicon } from './lexicon';
import { FIELD_KINDS, colInfo, isNum, spanTail, usable, valueProfile } from './shapeCols';
import type { Box, ColInfo, ListRegion } from './shapeTypes';

/** A run of filled header cells (columns `c1`..`c2`). */
interface Cluster {
  c1: number;
  c2: number;
}
/** Runs of filled header cells in row `r`; a single empty column inside does not split a table, two do. */
function clusters(g: Grid, r: number, nCols: number): Cluster[] {
  const out: Cluster[] = [];
  let cur: Cluster | null = null;
  let gap = 0;
  for (let c = 0; c < nCols; c++) {
    const filled = g.textThrough(r, c) !== '';
    if (filled) {
      if (cur && gap <= 1) cur.c2 = c;
      else {
        cur = { c1: c, c2: c };
        out.push(cur);
      }
      gap = 0;
    } else gap++;
  }
  return out;
}
/**
 * Two or more blank columns between the parts of one table («separator» columns): the right part alone is too small to be
 * a table (a few field headers), but its header sits in the same band and its cells line up with the rows of the left
 * part, so both are ONE table. Two valid tables side by side stay two.
 */
function mergeFar(lex: Lexicon, g: Grid, hr: number, cls: Cluster[], hitCols: number[]): Cluster[] {
  const out: Cluster[] = [];
  for (const cl of cls) {
    const prev = out[out.length - 1];
    const gap = prev ? cl.c1 - prev.c2 - 1 : 0;
    if (prev && gap >= 2 && gap <= 4) {
      const hits = hitCols.filter((c) => c >= cl.c1 && c <= cl.c2);
      const lHits = hitCols.filter((c) => c >= prev.c1 && c <= prev.c2);
      const sure = hits.filter((c) => lex.match(g.text(hr, c), { kinds: FIELD_KINDS }).confidence === 'sure').length;
      const alone = hits.length >= 3 || (hits.length >= 2 && sure >= 2);
      // the separator columns are empty under the header, and the right part has cells next to the rows of the left part
      let blank = true;
      let left = 0;
      let right = 0;
      for (let r = hr + 1; r <= hr + 12 && r < g.nRows; r++) {
        for (let c = prev.c2 + 1; c < cl.c1; c++) if (g.text(r, c) !== '' && g.text(r, c) !== '·') blank = false;
        let l = false;
        let rr = false;
        for (let c = prev.c1; c <= prev.c2; c++) if (g.text(r, c) !== '') l = true;
        for (let c = cl.c1; c <= cl.c2; c++) if (g.text(r, c) !== '') rr = true;
        if (l) left++;
        if (l && rr) right++;
      }
      if (!alone && lHits.length >= 3 && hits.length >= 1 && blank && left >= 2 && right >= left * 0.5) {
        prev.c2 = cl.c2;
        continue;
      }
    }
    out.push({ ...cl });
  }
  return out;
}
const anchorsIn = (g: Grid, r: number, c1: number, c2: number) => {
  let n = 0;
  const row = g.sheet.rows[r] || [];
  for (let c = c1; c <= c2; c++) if (valueText(row[c]) !== '') n++;
  return n;
};
const hasHMerge = (g: Grid, r: number, c1: number, c2: number) =>
  g.sheet.merges.some((m) => m.r1 <= r && m.r2 >= r && m.c2 > m.c1 && m.c1 <= c2 && m.c2 >= c1);

/** For every row, the columns whose text is a person or weapon field: the possible header cells. */
function headerHits(lex: Lexicon, g: Grid, scan: number): Map<number, number[]> {
  const rowHits = new Map<number, number[]>();
  for (let r = 0; r < Math.min(g.nRows, scan); r++) {
    const row = g.sheet.rows[r];
    if (!row) continue;
    const cs: number[] = [];
    for (let c = 0; c < row.length; c++) {
      const t = valueText(row[c]);
      if (!t || t.length > 48 || isNum(t)) continue;
      const m = lex.match(t, { kinds: FIELD_KINDS });
      if (usable(m)) cs.push(c);
    }
    if (cs.length) rowHits.set(r, cs);
  }
  return rowHits;
}

/** The group-header rows above the header row `hr` (merged cells over the columns of the table). */
function bandTop(g: Grid, rowHits: Map<number, number[]>, hr: number, cl: Cluster): number {
  let top = hr;
  for (let k = 0; k < 2 && top > 0; k++) {
    const above = top - 1;
    let filled = 0;
    for (let c = cl.c1; c <= cl.c2; c++) if (g.textThrough(above, c) !== '') filled++;
    if (
      filled >= 1 &&
      hasHMerge(g, above, cl.c1, cl.c2) &&
      anchorsIn(g, above, cl.c1, cl.c2) >= 2 &&
      !(rowHits.get(above) || []).some((c) => c >= cl.c1 && c <= cl.c2 && (rowHits.get(above) || []).length >= 3)
    )
      top = above;
    else break;
  }
  return top;
}

/** The last header row: vertical merges reach below `hr`, or a merged group in `hr` has sub-headers right under it. */
function bandBottom(lex: Lexicon, g: Grid, top: number, hr: number, cl: Cluster): number {
  let bottom = hr;
  for (const m of g.sheet.merges)
    if (m.r1 >= top && m.r1 <= hr && m.c1 >= cl.c1 && m.c1 <= cl.c2 && m.r2 > bottom && m.r2 <= hr + 2)
      bottom = Math.max(bottom, m.r2);
  if (bottom !== hr) return bottom;
  const grp = g.sheet.merges.some(
    (m) =>
      m.r1 === hr &&
      m.r2 === hr &&
      m.c2 > m.c1 &&
      m.c1 >= cl.c1 &&
      m.c2 <= cl.c2 &&
      !usable(lex.match(g.text(hr, m.c1), { kinds: FIELD_KINDS })),
  );
  if (!grp) return bottom;
  let sub = 0;
  for (let c = cl.c1; c <= cl.c2; c++) {
    const t = g.text(hr + 1, c);
    if (t && !isNum(t) && usable(lex.match(t, { kinds: FIELD_KINDS }))) sub++;
  }
  return sub >= 2 ? hr + 1 : bottom;
}

/** The data rows under the header: the first and the last row with data, and how many. */
interface DataRows {
  first: number;
  last: number;
  count: number;
}
/** A numbering row («1 2 3 …») right under the header is not data. */
function isNumbering(g: Grid, cl: Cluster, r: number): boolean {
  let n = 0;
  let t = 0;
  for (let c = cl.c1; c <= cl.c2; c++) {
    const x = g.text(r, c);
    if (!x) continue;
    t++;
    if (/^\d{1,2}$/.test(x)) n++;
  }
  return t >= 3 && n === t;
}
function dataRows(g: Grid, rowHits: Map<number, number[]>, cl: Cluster, bottom: number): DataRows {
  let r = bottom + 1;
  let first = -1;
  let last = -1;
  let gap = 0;
  let count = 0;
  if (isNumbering(g, cl, r) && g.sheet.rows[r]?.every((v) => typeof v !== 'string' || !v)) r++;
  for (; r < g.nRows; r++) {
    let nonEmpty = 0;
    for (let c = cl.c1; c <= cl.c2; c++) if (g.text(r, c) !== '' || g.isFormula(r, c)) nonEmpty++;
    // another header of the same kind starts here
    if (nonEmpty >= 3 && (rowHits.get(r) || []).filter((c) => c >= cl.c1 && c <= cl.c2).length >= 3) break;
    if (nonEmpty >= 2) {
      if (first < 0) first = r;
      last = r;
      gap = 0;
      count++;
    } else {
      gap++;
      if (gap >= 3) break;
    }
  }
  if (first < 0) {
    first = bottom + 1;
    last = bottom;
  }
  return { first, last, count };
}

/** The row of the total («ΣΥΝΟΛΟ») in the 2 rows after the data, if there is one. */
function totalRowOf(lex: Lexicon, g: Grid, cl: Cluster, last: number): number | undefined {
  let totalRow: number | undefined;
  for (let rr = last + 1; rr <= last + 2 && rr < g.nRows; rr++) {
    for (let c = cl.c1; c <= cl.c2; c++) {
      const t = g.text(rr, c);
      if (t && /^(total:)/.test(lex.match(t, { kinds: ['total'] }).concept || '')) totalRow = rr;
    }
    if (totalRow != null) break;
  }
  return totalRow;
}

/** Data columns next to the table that have no header of their own (a list of service names left of «ΒΑΘΜΟΣ»): widens `cl`. */
function widenCluster(g: Grid, cl: Cluster, hdr: [number, number], rows: DataRows, used: Set<number>): void {
  if (rows.first > rows.last) return;
  for (const dc of [-1, -2, cl.c2 + 1 - cl.c1]) {
    const c = cl.c1 + dc;
    if (c < 0 || c >= g.nCols) continue;
    if (c >= cl.c1 && c <= cl.c2) continue;
    if (g.textThrough(hdr[0], c) !== '' || (c < cl.c1 && c !== cl.c1 - 1 && !used.has(cl.c1 - 1))) continue;
    let n = 0;
    for (let rr = rows.first; rr <= rows.last; rr++) if (g.text(rr, c)) n++;
    if (n < Math.max(3, rows.count * 0.5)) continue;
    if (c < cl.c1) {
      cl.c1 = c;
      used.add(c);
    } else cl.c2 = c;
  }
}

/** The columns of the table; one with no known header is taken from what its values look like (phone, rank, status…). */
function listCols(lex: Lexicon, g: Grid, cl: Cluster, hdr: [number, number], rows: DataRows): ColInfo[] {
  const cols: ColInfo[] = [];
  for (let c = cl.c1; c <= cl.c2; c++) {
    if (spanTail(g, hdr, c)) continue;
    const ci = colInfo(lex, g, hdr, c, [...FIELD_KINDS, 'status']);
    if (!usable(ci.match) && rows.first <= rows.last) {
      const vp = valueProfile(lex, g, c, rows.first, rows.last);
      if (vp) ci.match = { ...vp, text: ci.leaf };
    }
    cols.push(ci);
  }
  return cols;
}

const subkindOf = (cols: ColInfo[]): ListRegion['subkind'] => {
  const names = cols.map((x) => x.match.concept);
  return names.some((n) => /^weapon:/.test(n || ''))
    ? 'weapons'
    : names.some((n) => n === 'person:name' || n === 'person:last')
      ? 'people'
      : 'other';
};

/**
 * The lists of the sheet. `skipRows`: rows of other regions (day grids) a header may not be on or next to.
 * Rule of the engine: prefer unknown to a wrong sure.
 */
export function findLists(lex: Lexicon, g: Grid, scan: number, skipRows: number[]): ListRegion[] {
  const out: ListRegion[] = [];
  const used: Box[] = [];
  const widened = new Set<number>();
  const inUsed = (r: number, c: number) => used.some((b) => r >= b.r1 && r <= b.r2 && c >= b.c1 && c <= b.c2);
  const rowHits = headerHits(lex, g, scan);
  for (const hr of [...rowHits.keys()].sort((a, b) => a - b)) {
    if (skipRows.includes(hr) || skipRows.includes(hr - 1) || skipRows.includes(hr + 1)) continue;
    if ((rowHits.get(hr) || []).length < 2) continue;
    // table clusters in this row; the hits inside each one
    for (const cl of mergeFar(lex, g, hr, clusters(g, hr, g.nCols), rowHits.get(hr) || [])) {
      if (inUsed(hr, cl.c1)) continue;
      const hits = (rowHits.get(hr) || []).filter((c) => c >= cl.c1 && c <= cl.c2);
      const sure = hits.filter((c) => lex.match(g.text(hr, c), { kinds: FIELD_KINDS }).confidence === 'sure').length;
      if (hits.length < 3 && !(hits.length >= 2 && sure >= 2)) continue;
      const top = bandTop(g, rowHits, hr, cl);
      const hdr: [number, number] = [top, bandBottom(lex, g, top, hr, cl)];
      const rows = dataRows(g, rowHits, cl, hdr[1]);
      const totalRow = totalRowOf(lex, g, cl, rows.last);
      widenCluster(g, cl, hdr, rows, widened);
      const cols = listCols(lex, g, cl, hdr, rows);
      if (cols.filter((x) => usable(x.match) && /^(person|weapon):/.test(x.match.concept || '')).length < 3) continue;
      out.push({
        type: 'list',
        r1: rows.first,
        r2: rows.last,
        c1: cl.c1,
        c2: cl.c2,
        headerRows: hdr,
        cols,
        count: rows.count,
        subkind: subkindOf(cols),
        ...(totalRow != null ? { totalRow } : {}),
      });
      used.push({ r1: top, r2: Math.max(rows.last, totalRow ?? rows.last), c1: cl.c1, c2: cl.c2 });
    }
  }
  return out;
}
