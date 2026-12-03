// The rows under a merged cell of a number in the service list of ANOTHER unit (#419).
// Purpose: `addContRows` adds to a block the rows that the vertical merge of a number covers (B56:B57), also when they are empty: they
//   are the 2nd person of that number and not a separator, so the app can write there.
// Does NOT: read a file or decide which service a block is (listSvc.ts does).
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: ported from main (src/shared/unitLists.ts, #419); a new file because listSvc.ts keeps its size (rule 6). No import of listSvc.ts (no cycle).
// Covering test: test/svc-fit.test.ts.
import type { Grid } from './sheetModel';

interface ContRow {
  r: number;
  num: number | null;
  shift: string;
  cont?: boolean;
}

/** A row under a merged number cell belongs to the group of that number, even when it is empty. Marks it `cont` and returns the block rows with it, in order. */
export function addContRows<R extends ContRow>(rows: R[], g: Grid, numC: number, limit: number): R[] {
  const have = new Map(rows.map((x) => [x.r, x] as const));
  const extra: R[] = [];
  for (const x of rows) {
    if (x.num == null) continue;
    const m = g.mergeOf(x.r, numC);
    if (!m || m.r1 !== x.r || m.r2 <= x.r) continue;
    for (let r = x.r + 1; r <= Math.min(m.r2, limit - 1); r++) {
      const e = have.get(r);
      if (e) {
        e.cont = true;
        continue;
      }
      const nr = { r, num: null, shift: '', cont: true } as R;
      have.set(r, nr);
      extra.push(nr);
    }
  }
  return extra.length ? [...rows, ...extra].sort((a, c) => a.r - c.r) : rows;
}
