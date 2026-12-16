// The picture of the new paper at the right of the wizard «Νέα ΗΚΑΙ»: the table of today as a plain HTML table.
//
// Purpose: `NewHkPaper` draws the title line «ΟΝΟΜΑ · ΤΡΙΤΗ 15/12/2026», the band row, the heads and the rows of an `HkGrid`
//   (total rows in bold, an empty cell blank). It grows with each tick of the user.
// Does NOT: count (core/hkai/hkTable.ts) or write a file; it is a picture, not the preview of the real file.
// Owner layer: renderer/pages/hkai. Why: PC.6d2 (mockup C15); a class on every cell, no rule on a bare element.
// Covering test: test/pc6d2-new-hk-ui.test.ts.
import type { HkGrid } from '../../../../../core/hkai/hkTable';

/** One cell of the band row for the column `i`: a band that starts here, or a blank. */
function bandRow(g: HkGrid) {
  const out: { key: number; text: string; span: number }[] = [];
  for (let i = 0; i < g.cols.length; ) {
    const b = g.bands.find((x) => x.from === i);
    out.push({ key: i, text: b ? b.text : '', span: b ? b.span : 1 });
    i += b ? b.span : 1;
  }
  return out;
}

/** Props of `NewHkPaper`: the table, the title line and whether the page is landscape. */
export interface NewHkPaperProps {
  grid: HkGrid;
  title: string;
  land: boolean;
}

/** The picture. */
export function NewHkPaper({ grid, title, land }: NewHkPaperProps) {
  const hasBands = grid.bands.length > 0;
  return (
    <div className="hknew__paper" data-land={land ? 'yes' : 'no'}>
      <div className="hknew__title">{title}</div>
      <table className="hknew__table">
        <thead>
          {hasBands && (
            <tr className="hknew__tr">
              <th className="hknew__th" />
              {bandRow(grid).map((b) => (
                <th key={b.key} className="hknew__th hknew__th--band" colSpan={b.span}>
                  {b.text}
                </th>
              ))}
            </tr>
          )}
          <tr className="hknew__tr">
            {grid.heads.map((h, i) => (
              // the heads are positions of the table, never reordered
              // biome-ignore lint/suspicious/noArrayIndexKey: fixed positions
              <th key={i} className="hknew__th">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.rows.map((r, j) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a label can repeat
            <tr key={j} className={'hknew__tr' + (r.total ? ' hknew__tr--total' : '')}>
              <td className="hknew__td hknew__td--label">{r.label}</td>
              {r.cells.map((c, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed positions
                <td key={i} className="hknew__td hknew__td--num">
                  {c === null ? '' : c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
