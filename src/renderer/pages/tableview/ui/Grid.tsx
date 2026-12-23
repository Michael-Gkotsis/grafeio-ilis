// The table: section row, heading row, rows, closing lines.
//
// Purpose: `Grid`, the normal (not turned) table. Heading row and closing lines stick to the box.
// Does NOT: handle presses (TableBox has the one click handler) or count.
// Owner layer: renderer/pages/tableview.
// Why: rows are memo components with plain props, so opening a panel does not draw 150 rows again.
// Covering test: test/tableview-screen.test.ts.
import { type CSSProperties, memo } from 'react';
import { MAX_COLS } from '../../../../core/tableview';
import type { GCol, GRow, Grid as Model } from '../model/grid';
import { NumberCell } from './Cell';
import { MoreRows } from './MoreRows';
import { RowName } from './RowName';
import { TurnButton } from './TurnButton';

/** «+ Γραμμή»: `off` = why it cannot be pressed. */
export interface AddRow {
  off?: string;
}

/** What the open meaning panel marks: its column, and the reference row. */
export interface Mark {
  col: string;
  row: string;
}

const rowClass = (r: GRow): string =>
  [
    'tv__r',
    r.tag === 'today' ? 'tv__r--today' : '',
    r.tag === 'holiday' || r.tag === 'weekend' ? 'tv__r--we' : '',
    r.future ? 'tv__r--future' : '',
    r.group ? 'tv__r--group' : '',
    r.mine ? 'tv__r--mine' : '',
  ]
    .filter(Boolean)
    .join(' ');

interface RowProps {
  row: GRow;
  cols: GCol[];
  y: number;
  marked: string;
  ticked?: boolean;
  plus: boolean;
}

const Row = memo(function Row({ row, cols, y, marked, ticked, plus }: RowProps) {
  return (
    <>
      {row.cut && (
        <tr className="tv__cut">
          <td colSpan={cols.length + 1 + (plus ? 1 : 0)}>
            <span className="tv__cutsay">Από αύριο: όσα είναι ήδη γραμμένα</span>
          </td>
        </tr>
      )}
      <tr className={rowClass(row)} data-key={row.key}>
        <th
          scope="row"
          className={'tv__rh' + (row.depth ? ' tv__rh--under' : '')}
          style={row.depth ? ({ '--tv-depth': row.depth } as CSSProperties) : undefined}
        >
          <RowName row={row} x={0} y={y} ticked={row.group ? undefined : ticked} />
        </th>
        {row.cells.map((c, x) => (
          <NumberCell
            key={cols[x].id}
            cell={c}
            row={row.key}
            col={cols[x].id}
            x={x + 1}
            y={y}
            words={cols[x].words}
            first={cols[x].first}
            marked={marked === cols[x].id}
            own={!!cols[x].own || !!row.mine}
            tone={stepTone(cols[x])}
          />
        ))}
        {plus && <td className="tv__pad" />}
      </tr>
    </>
  );
});

const SORTED = { up: 'ascending', down: 'descending' } as const;

/** The classes of a cell of a step column or of the pinned whole-period column. */
export const stepTone = (c: GCol): string =>
  [c.pin ? 'tv__c--pin' : '', c.step?.tag === 'today' ? 'tv__c--today' : '', c.step?.future ? 'tv__c--future' : '']
    .filter(Boolean)
    .join(' ');

/** The heading of a step: its first day or its month, the days in the tip. It has no menu. */
function StepHeading({ col }: { col: GCol }) {
  const step = col.step!;
  return (
    <th
      scope="col"
      className={'tv__h tv__h--step ' + stepTone(col)}
      data-tip={step.sub}
      aria-label={col.name}
    >
      {col.head}
    </th>
  );
}

function Heads({ grid, col, plus, turn }: { grid: Model; col: string; plus: boolean; turn: boolean }) {
  return (
    <thead>
      <tr className="tv__secs">
        <td className="tv__rh tv__corner">{turn && <TurnButton on={false} />}</td>
        {grid.sections.map((s, i) => (
          <th
            key={grid.cols[grid.sections.slice(0, i).reduce((n, o) => n + o.span, 0)].id}
            scope="colgroup"
            colSpan={s.span}
            className={'tv__sec' + (s.split ? ' tv__sec--split' : '')}
          >
            {s.split ? <span className="tv__secsay">{s.label}</span> : s.label}
          </th>
        ))}
        {plus && <td className="tv__plus" />}
      </tr>
      <tr className="tv__heads">
        <th scope="col" className="tv__rh">
          {grid.rowHead}
        </th>
        {grid.cols.map((c, x) =>
          c.step ? (
            <StepHeading key={c.id} col={c} />
          ) : (
          <th
            key={c.id}
            scope="col"
            aria-sort={c.sorted && SORTED[c.sorted]}
            className={
              'tv__h' +
              (c.words ? ' tv__c--words' : '') +
              (c.first ? ' tv__c--sec' : '') +
              (c.own ? ' tv__h--own' : '') +
              (c.id === col ? ' tv__h--on' : '') +
              (c.pin ? ' tv__c--pin' : '')
            }
          >
            <button
              type="button"
              className={'tv__headbtn' + (c.sorted ? ' tv__headbtn--' + c.sorted : '')}
              aria-haspopup="menu"
              tabIndex={-1}
              data-head={c.id}
              data-x={x + 1}
              data-y={0}
            >
              {c.head ?? c.name}
            </button>
          </th>
          ),
        )}
        {plus && (
          // a td, not a th: it is an action and not a heading of a column
          <td className="tv__plus">
            <button
              type="button"
              className="tv__plusbtn"
              tabIndex={-1}
              data-plus="1"
              data-x={grid.cols.length + 1}
              data-y={0}
            >
              + Στήλη
            </button>
          </td>
        )}
      </tr>
    </thead>
  );
}

/** Props of `GridBody`. */
export interface GridBodyProps {
  grid: Model;
  mark: Mark | null;
  /** The ticked rows while «Διάλεξε γραμμές…» is on, else null. */
  ticked: ReadonlySet<string> | null;
  /** How many rows are drawn (a long table is drawn in steps); all when missing. */
  drawn?: number;
  /** The corner has the button that turns the table. */
  turn?: boolean;
  /** The line «+ Γραμμή» after the rows; missing = not offered. */
  addRow?: AddRow;
}

/** The line that opens «Δική μου γραμμή», under the last row. */
function AddRowLine({ add, y, span }: { add: AddRow; y: number; span: number }) {
  return (
    <tr className="tv__plusrow">
      <td className="tv__rh tv__plusrh">
        {add.off ? (
          <span className="tv__plusoff">{add.off}</span>
        ) : (
          <button type="button" className="tv__plusbtn" tabIndex={-1} data-plusrow="1" data-x={0} data-y={y}>
            + Γραμμή
          </button>
        )}
      </td>
      <td colSpan={span} />
    </tr>
  );
}

/** The content of the `<table>`. */
export function GridBody({ grid, mark, ticked, drawn = grid.rows.length, turn = false, addRow }: GridBodyProps) {
  const col = mark?.col ?? '';
  const plus = grid.cols.length < MAX_COLS;
  const long = drawn < grid.rows.length;
  const mine = grid.mine ?? [];
  // the lines under the rows: «Δείξε κι άλλα», the own rows and «+ Γραμμή»; the closing lines come under them
  const under = drawn + (long ? 1 : 0);
  const last = under + mine.length + (addRow && !addRow.off ? 1 : 0);
  return (
    <>
      <Heads grid={grid} col={col} plus={plus} turn={turn} />
      <tbody>
        {(long ? grid.rows.slice(0, drawn) : grid.rows).map((r, i) => (
          <Row
            key={r.key}
            row={r}
            cols={grid.cols}
            y={i + 1}
            marked={mark?.row === r.key ? col : ''}
            ticked={ticked ? ticked.has(r.key) : undefined}
            plus={plus}
          />
        ))}
        {long && (
          <MoreRows drawn={drawn} total={grid.rows.length} span={grid.cols.length + 1 + (plus ? 1 : 0)} y={drawn + 1} />
        )}
        {mine.map((r, i) => (
          <Row
            key={r.key}
            row={r}
            cols={grid.cols}
            y={under + i + 1}
            marked={mark?.row === r.key ? col : ''}
            plus={plus}
          />
        ))}
        {addRow && <AddRowLine add={addRow} y={under + mine.length + 1} span={grid.cols.length + (plus ? 1 : 0)} />}
      </tbody>
      {grid.ends.length > 0 && (
        <tfoot>
          {grid.ends.map((e, i) => (
            <tr key={e.key} className="tv__end">
              <th scope="row" className="tv__rh">
                {e.label}
              </th>
              {e.cells.map((c, x) => (
                <NumberCell
                  key={grid.cols[x].id}
                  cell={c}
                  row={e.key}
                  col={grid.cols[x].id}
                  x={x + 1}
                  y={last + i + 1}
                  words={grid.cols[x].words}
                  first={grid.cols[x].first}
                  marked={mark?.row === e.key && col === grid.cols[x].id}
                  own={!!grid.cols[x].own}
                  tone={stepTone(grid.cols[x])}
                />
              ))}
              {plus && <td className="tv__pad" />}
            </tr>
          ))}
        </tfoot>
      )}
    </>
  );
}
