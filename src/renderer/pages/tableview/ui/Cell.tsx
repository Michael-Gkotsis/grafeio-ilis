// One number cell of the table (both directions).
//
// Purpose: `NumberCell`: the text, and a button when there is a list of people behind it.
// Does NOT: handle the press: the table has one handler that reads the data attributes.
// Owner layer: renderer/pages/tableview.
// Why: hundreds of cells; one handler and no closure per cell keeps it light on the Atom PC.
// Covering test: test/tableview-screen.test.ts.
import type { GCell } from '../model/grid';

/** Props of `NumberCell`. */
export interface NumberCellProps {
  cell: GCell;
  row: string;
  col: string;
  /** Position for the arrows: column and line of the table. */
  x: number;
  y: number;
  words?: boolean;
  first?: boolean;
  /** The reference cell of the open meaning panel. */
  marked?: boolean;
}

/** The `<td>`. */
export function NumberCell({ cell, row, col, x, y, words, first, marked }: NumberCellProps) {
  const cls = [
    'tv__c',
    words ? 'tv__c--words' : '',
    first ? 'tv__c--sec' : '',
    cell.zero ? 'tv__c--zero' : '',
    marked ? 'tv__c--ref' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <td className={cls}>
      {cell.press ? (
        <button type="button" className="tv__num" tabIndex={-1} data-row={row} data-col={col} data-x={x} data-y={y}>
          {cell.text}
        </button>
      ) : (
        cell.text
      )}
    </td>
  );
}
