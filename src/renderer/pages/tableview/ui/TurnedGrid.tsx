// The turned table: the columns of the view are the lines, its rows go across.
//
// Purpose: `TurnedBody` = the content of the `<table>` when the view is turned: a head for each row (soldier, day, room…),
//   one line for each column of the view under its section, and the closing lines as the last columns.
// Does NOT: count; the same model and the same data attributes as Grid. Draws only the first columns of a long table.
// Owner layer: renderer/pages/tableview.
// Why: a few numbers of many columns read better as lines, with what each one means under its name.
// Covering test: test/tableview-screen.test.ts, test/tableview-turn.test.ts.
import { DIFF_HEAD } from '../../../../core/tableview';
import type { GCol, GEnd, Grid, GRow } from '../model/grid';
import { moreWords, PAGE_COLS } from '../model/longTable';
import { turnedEnds } from '../model/sheet';
import { NumberCell } from './Cell';
import type { AddRow } from './Grid';
import { RowName } from './RowName';
import { TurnButton } from './TurnButton';

/** The look of the column of a row, the same marks as its line of the normal table. */
const tone = (r: GRow): string =>
  [
    r.tag === 'today' ? 'tv__tc--today' : '',
    r.tag === 'holiday' || r.tag === 'weekend' ? 'tv__tc--we' : '',
    r.future ? 'tv__tc--future' : '',
    r.cut ? 'tv__tc--cut' : '',
    r.group ? 'tv__tc--group' : '',
  ]
    .filter(Boolean)
    .join(' ');

/** What is drawn across: the rows, then the button for more, «Διαφορά» and the closing lines. */
interface Across {
  grid: Grid;
  rows: GRow[];
  ends: GEnd[];
  /** There are more rows than drawn. */
  long: boolean;
  /** «+ Στήλη» of an own row at the right; missing = not offered. */
  addRow?: AddRow;
}

/** The place of the last drawn column of rows: the rows, «Δείξε κι άλλα» and the own rows. */
const rowsEnd = ({ rows, long, grid }: Across): number => rows.length + (long ? 1 : 0) + (grid.mine?.length ?? 0);

interface HeadProps extends Across {
  ticked: ReadonlySet<string> | null;
  turn: boolean;
}

function TurnedHead({ grid, rows, ends, long, addRow, ticked, turn }: HeadProps) {
  const mine = grid.mine ?? [];
  const before = rows.length + (long ? 1 : 0);
  const after = rowsEnd({ grid, rows, ends, long }) + (grid.diff ? 1 : 0) + ends.length;
  return (
    <thead>
      <tr className="tv__heads">
        <td className="tv__rh tv__corner">{turn && <TurnButton on />}</td>
        {rows.map((r, x) => (
          <th key={r.key} scope="col" className={'tv__h ' + tone(r)}>
            {/* y = -1: the line above the first column of the view */}
            <RowName row={r} x={x + 1} y={-1} ticked={ticked ? ticked.has(r.key) : undefined} />
            {r.sub && !r.stepRow && <span className="tv__hsub">{r.sub}</span>}
          </th>
        ))}
        {long && (
          <td className="tv__morecol">
            <button
              type="button"
              className="tv__link"
              tabIndex={-1}
              data-more="1"
              data-x={rows.length + 1}
              data-y={-1}
            >
              {moreWords(rows.length, grid.rows.length, PAGE_COLS)}
            </button>
          </td>
        )}
        {mine.map((r, x) => (
          <th key={r.key} scope="col" className="tv__h tv__h--own">
            <RowName row={r} x={before + x + 1} y={-1} />
          </th>
        ))}
        {grid.diff && (
          <th scope="col" className="tv__h tv__diff">
            {DIFF_HEAD}
          </th>
        )}
        {ends.map((e, i) => (
          <th key={e.key} scope="col" className={'tv__h tv__endh' + (i ? '' : ' tv__total')}>
            {e.label}
          </th>
        ))}
        {addRow && (
          <td className="tv__plus">
            {addRow.off ? (
              <span className="tv__plusoff">{addRow.off}</span>
            ) : (
              <button
                type="button"
                className="tv__plusbtn"
                tabIndex={-1}
                data-plusrow="1"
                data-x={after + 1}
                data-y={-1}
              >
                + Στήλη
              </button>
            )}
          </td>
        )}
      </tr>
    </thead>
  );
}

interface LineProps extends Across {
  c: GCol;
  y: number;
  marked: boolean;
}

/** One column of the view as a line. */
function TurnedLine({ grid, rows, ends, long, addRow, c, y, marked }: LineProps) {
  const mine = grid.mine ?? [];
  const before = rows.length + (long ? 1 : 0);
  const lead = rowsEnd({ grid, rows, ends, long }) + (grid.diff ? 1 : 0);
  const diff = grid.diff?.[y];
  return (
    <tr
      className={
        'tv__r' +
        (c.step ? ' tv__sl' : '') +
        (c.step?.tag === 'today' ? ' tv__sl--today' : '') +
        (c.step?.future ? ' tv__sl--future' : '')
      }
      data-key={c.id}
    >
      <th
        scope="row"
        aria-sort={c.sorted && (c.sorted === 'up' ? 'ascending' : 'descending')}
        className={'tv__rh tv__rh--col' + (c.own ? ' tv__h--own' : '') + (marked ? ' tv__h--on' : '')}
      >
        {c.step ? (
          <span className="tv__stepname" data-tip={c.step.sub}>
            {c.head}
            {c.step.sub && <span className="tv__hsub">{c.step.sub}</span>}
          </span>
        ) : (
          <button
            type="button"
            className={'tv__headbtn' + (c.sorted ? ' tv__headbtn--' + c.sorted : '')}
            aria-haspopup="menu"
            tabIndex={-1}
            data-head={c.id}
            data-x={0}
            data-y={y}
          >
            {c.head ?? c.name}
          </button>
        )}
        {!c.step && <span className="tv__means">{c.means}</span>}
      </th>
      {rows.map((r, x) => (
        <NumberCell
          key={r.key}
          cell={r.cells[y]}
          row={r.key}
          col={c.id}
          x={x + 1}
          y={y}
          own={!!c.own}
          tone={tone(r)}
        />
      ))}
      {long && <td className="tv__morecol" />}
      {mine.map((r, x) => (
        <NumberCell key={r.key} cell={r.cells[y]} row={r.key} col={c.id} x={before + x + 1} y={y} own />
      ))}
      {diff && (
        <td className="tv__c tv__diff">
          {diff.text}
          {diff.pct && <span className="tv__pct">{diff.pct.text}</span>}
        </td>
      )}
      {ends.map((e, i) => (
        <NumberCell
          key={e.key}
          cell={e.cells[y]}
          row={e.key}
          col={c.id}
          x={lead + i + 1}
          y={y}
          own={!!c.own}
          tone={'tv__endc' + (i ? '' : ' tv__total')}
        />
      ))}
      {addRow && <td className="tv__pad" />}
    </tr>
  );
}

/** Props of `TurnedBody`. */
export interface TurnedBodyProps {
  grid: Grid;
  col: string;
  ticked: ReadonlySet<string> | null;
  /** How many rows (here: columns of the screen) are drawn. */
  drawn: number;
  /** The corner has the button that turns the table back. */
  turn?: boolean;
  addRow?: AddRow;
}

/** The content of the `<table>`. */
export function TurnedBody({ grid, col, ticked, drawn, turn = false, addRow }: TurnedBodyProps) {
  const long = drawn < grid.rows.length;
  const across: Across = {
    grid,
    rows: long ? grid.rows.slice(0, drawn) : grid.rows,
    ends: turnedEnds(grid),
    long,
    addRow,
  };
  const width = 1 + rowsEnd(across) + (grid.diff ? 1 : 0) + across.ends.length + (addRow ? 1 : 0);
  const starts = grid.sections.map((_, i) => grid.sections.slice(0, i).reduce((n, s) => n + s.span, 0));
  return (
    <>
      <TurnedHead {...across} ticked={ticked} turn={turn} />
      {grid.sections.map((s, i) => (
        <tbody key={starts[i]}>
          {s.label && (
            <tr className="tv__secs">
              <th scope="rowgroup" colSpan={width} className="tv__sec">
                <span>{s.label}</span>
              </th>
            </tr>
          )}
          {grid.cols.slice(starts[i], starts[i] + s.span).map((c, k) => (
            <TurnedLine key={c.id} {...across} c={c} y={starts[i] + k} marked={c.id === col} />
          ))}
        </tbody>
      ))}
    </>
  );
}
