// Day grids: people × days 1..31 with merged multi-day cells (`findGrids`).
//
// Does NOT: find lists or matrices.
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: ported from main (#343, «Μηχανή προσαρμογής 1/4»); the shape detector was one 1000-line file, split to meet the size rules.
// Covering test: test/shape-accuracy.test.ts.
import type { Grid } from './sheetModel';
import type { Lexicon } from './lexicon';
import { COL_KINDS, FIELD_KINDS, colInfo, dayNum, textsAt } from './shapeCols';
import type { ColInfo, GridRegion } from './shapeTypes';

export function findGrids(lex: Lexicon, g: Grid, scan: number, blocked: (r: number) => boolean): GridRegion[] {
  const out: GridRegion[] = [];
  for (let r = 0; r < Math.min(g.nRows, scan); r++) {
    if (blocked(r)) continue;
    const row = g.sheet.rows[r];
    if (!row) continue;
    // longest run 1,2,3… in adjacent columns
    let best: { c1: number; n: number } | null = null;
    for (let c = 0; c < row.length; c++) {
      if (dayNum(row[c]) !== 1) continue;
      let n = 1;
      while (dayNum(row[c + n]) === n + 1) n++;
      if (n >= 28 && (!best || n > best.n)) best = { c1: c, n };
    }
    if (!best) continue;
    const c1 = best.c1,
      c2 = best.c1 + best.n - 1;
    // weekday letters above or below
    let weekdayRow: number | undefined;
    for (const rr of [r - 1, r + 1]) {
      if (rr < 0) continue;
      let n = 0;
      for (let c = c1; c <= c2; c++) if (/^\p{L}{1,3}$/u.test(g.text(rr, c))) n++;
      if (n >= best.n * 0.6) weekdayRow = rr;
    }
    // header texts left and right of the days
    const hdrRows: [number, number] = [r, r];
    const left: ColInfo[] = [];
    for (let c = 0; c < c1; c++)
      if (textsAt(g, hdrRows, c).length) left.push(colInfo(lex, g, hdrRows, c, [...FIELD_KINDS, 'status']));
    const right: ColInfo[] = [];
    for (let c = c2 + 1; c < Math.min(g.nCols, c2 + 12); c++)
      if (g.text(r, c)) right.push(colInfo(lex, g, hdrRows, c, [...COL_KINDS, 'person']));
    // people rows
    let first = r + (weekdayRow === r + 1 ? 2 : 1);
    let last = first - 1;
    let gap = 0;
    let people = 0;
    for (let rr = first; rr < g.nRows; rr++) {
      let n = 0;
      for (let c = 0; c < c1; c++) if (g.text(rr, c)) n++;
      let d = 0;
      for (let c = c1; c <= c2; c++) if (g.text(rr, c)) d++;
      if (n >= 1 || d >= 1) {
        last = rr;
        gap = 0;
        if (n >= 1) people++;
      } else {
        gap++;
        if (gap >= 3) break;
      }
    }
    const spans = g.sheet.merges
      .filter((m) => m.r1 === m.r2 && m.r1 >= first && m.r1 <= last && m.c2 > m.c1 && m.c1 >= c1 && m.c2 <= c2)
      .map((m) => ({ r: m.r1, c1: m.c1, c2: m.c2, text: g.text(m.r1, m.c1) }));
    out.push({
      type: 'grid',
      r1: first,
      r2: last,
      c1: 0,
      c2: right.length ? right[right.length - 1].c : c2,
      headerRow: r,
      dayCols: [c1, c2],
      days: best.n,
      ...(weekdayRow != null ? { weekdayRow } : {}),
      left,
      right,
      spans,
      people,
    });
    r = Math.max(r, first);
  }
  return out;
}
