// The lines of a tree of offices on the screen: which are open.
//
// Purpose: `openLines(grid, open)` = the grid with only the lines whose line above is open; `firstLevel(grid)`.
// Does NOT: count or draw.
// Owner layer: renderer/pages/tableview (pure).
// Why: the screen, the Excel and the print show the same lines; a turned table, the chart and a form only the first
//   level. A table with no tree comes back as it is.
// Covering test: test/tableview-tree-screen.test.ts.
import type { GRow, Grid } from './grid';

const isTree = (grid: Grid): boolean => grid.rows.some((r) => r.opens || r.depth);

/**
 * The lines to show: the first level, and under each open line its lines.
 * @param open - the keys of the open lines
 * @param turned - a turned table has the first level only, with no «▸»
 */
export function openLines(grid: Grid, open: ReadonlySet<string>, turned = false): Grid {
  if (!isTree(grid)) return grid;
  if (turned) return firstLevel(grid);
  const seen = new Set<string>();
  const rows = grid.rows.flatMap((r): GRow[] => {
    if (r.depth && !(r.up && seen.has(r.up) && open.has(r.up))) return [];
    seen.add(r.key);
    return [{ ...r, tree: true, ...(r.opens ? { open: open.has(r.key) } : {}) }];
  });
  return { ...grid, rows };
}

/** The first level only, as plain lines: for a turned table, the chart and a form. */
export function firstLevel(grid: Grid): Grid {
  if (!isTree(grid)) return grid;
  const rows = grid.rows.flatMap((r): GRow[] => {
    if (r.depth) return [];
    const { opens: _opens, ...row } = r;
    return [row];
  });
  return { ...grid, rows };
}
