// The button row under a long table: it draws the next rows.
//
// Purpose: `MoreRows`, used by the normal and the turned table.
// Does NOT: handle the press: the table has one handler that reads the data attributes.
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-long.test.ts.
import { moreWords } from '../model/longTable';

/** Props of `MoreRows`. */
export interface MoreRowsProps {
  drawn: number;
  total: number;
  /** Cells the row spans. */
  span: number;
  /** Its line for the arrows. */
  y: number;
}

/** One table row with the button. */
export const MoreRows = ({ drawn, total, span, y }: MoreRowsProps) => (
  <tr className="tv__morerow">
    <td colSpan={span} className="tv__morecell">
      <button type="button" className="tv__link tv__morebtn" tabIndex={-1} data-more="1" data-x={0} data-y={y}>
        {moreWords(drawn, total)}
      </button>
    </td>
  </tr>
);
