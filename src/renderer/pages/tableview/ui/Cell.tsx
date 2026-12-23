// One number cell of the table (both directions).
//
// Purpose: `NumberCell`: the text, and a button when there is a list of people behind it.
// Does NOT: handle the press: the table has one handler that reads the data attributes.
// Owner layer: renderer/pages/tableview.
// Why: hundreds of cells; one handler and no closure per cell keeps it light on the Atom PC.
// Covering test: test/tableview-screen.test.ts.
import type { CSSProperties } from 'react';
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
  /** A column the user made. */
  own?: boolean;
  /** One more class: the look of the column of a turned table (today, weekend, group). */
  tone?: string;
}

/** The `<td>`. */
export function NumberCell({ cell, row, col, x, y, words, first, marked, own, tone }: NumberCellProps) {
  const cls = [
    'tv__c',
    words ? 'tv__c--words' : '',
    first ? 'tv__c--sec' : '',
    cell.zero ? 'tv__c--zero' : '',
    marked ? 'tv__c--ref' : '',
    cell.bar ? 'tv__c--bar' : '',
    own ? 'tv__c--own' : '',
    cell.pct ? 'tv__c--pct' : '',
    tone ?? '',
  ]
    .filter(Boolean)
    .join(' ');
  const number = cell.press ? (
    <button type="button" className="tv__num" tabIndex={-1} data-row={row} data-col={col} data-x={x} data-y={y}>
      {cell.text}
    </button>
  ) : (
    cell.text
  );
  // why: the percentage keeps its own width also when empty, so the numbers of a column stay under each other
  const value = cell.pct ? (
    <>
      {number}
      <span className="tv__pct">{cell.pct.quiet ? '' : cell.pct.text}</span>
    </>
  ) : (
    number
  );
  return (
    <td className={cls}>
      {cell.bar ? (
        <>
          <span
            className={'tv__bar' + (cell.neg ? ' tv__bar--neg' : '')}
            style={{ '--tv-bar': cell.bar / 100 } as CSSProperties}
            aria-hidden="true"
          />
          <span className="tv__barval">{value}</span>
        </>
      ) : (
        value
      )}
    </td>
  );
}
