// The bordered box of the table: it scrolls inside, one press handler for all of it.
//
// Purpose: `TableBox`: picks the normal or the turned table, keeps today in view, and reports what was pressed.
// Does NOT: open panels itself.
// Owner layer: renderer/pages/tableview.
// Why: one click handler and one key handler for the whole table (data attributes), so 1000 cells cost nothing.
// Covering test: test/tableview-screen.test.ts.
import { type MouseEvent, type RefObject, useLayoutEffect, useRef } from 'react';
import { rowTitle, type Grid as Model } from '../model/grid';
import { useDrawn } from '../model/longTable';
import { findBy, focusSoon } from '../model/tableFocus';
import { GridBody, type Mark } from './Grid';
import { TurnedBody } from './TurnedGrid';
import { useGridKeys } from './useGridKeys';

/** Rows of the table kept above today when it opens. */
const ABOVE = 5;

/** What a press in the table can land on. */
const PRESSED = '[data-head], [data-rowhead], [data-tick], [data-plus], [data-more], [data-row]';

/** A turned table with fewer columns than this keeps its own width: else the number stands far from its name. */
const FEW = 4;

/** The number (`row` and `col`) or the heading (`col`) a side panel speaks about. */
export interface Pressed {
  row?: string;
  col: string;
}

/** Props of `TableBox`. */
export interface TableBoxProps {
  grid: Model;
  turned: boolean;
  /** View and period: a new one scrolls to the start (or today) again. */
  viewKey: string;
  /** The table that is asked: a new one draws the first rows again. */
  question: string;
  busy: boolean;
  dim: boolean;
  label: string;
  mark: Mark | null;
  /** What the open side panel is about: the panel narrows the box, so it is brought back into view. */
  pressed?: Pressed;
  /** The id of a column to keep in view. */
  keep?: string;
  /** The ticked rows while «Διάλεξε γραμμές…» is on, else null. */
  ticked: ReadonlySet<string> | null;
  onHead: (col: string) => void;
  onRow: (row: string) => void;
  onTick: (row: string, shift: boolean) => void;
  onPlus: () => void;
  onNumber: (row: string, col: string, rowLabel: string) => void;
}

/** Scrolls sideways to an own column when it is past the right edge. */
function useShowColumn(box: RefObject<HTMLDivElement | null>, id: string | undefined, cols: string) {
  useLayoutEffect(() => {
    const scroller = box.current;
    const th = id ? findBy('head', id)?.closest('th') : null;
    if (!scroller || !th) return;
    const plus = scroller.querySelector<HTMLElement>('thead .tv__plus');
    const past = th.offsetLeft + th.offsetWidth + (plus?.offsetWidth ?? 0) - scroller.clientWidth;
    if (past > scroller.scrollLeft) scroller.scrollLeft = past;
  }, [id, cols]);
}

/** Brings the pressed number or heading into view; the page itself does not move when it is in sight. */
function useShowPressed(box: RefObject<HTMLDivElement | null>, pressed: Pressed | undefined) {
  const row = pressed?.row;
  const col = pressed?.col;
  useLayoutEffect(() => {
    if (!col) return;
    const el = row
      ? [...(box.current?.querySelectorAll<HTMLElement>('[data-row]') ?? [])].find(
          (x) => x.dataset.row === row && x.dataset.col === col,
        )
      : findBy('head', col);
    el?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [row, col]);
}

/** The box. */
export function TableBox(p: TableBoxProps) {
  const box = useRef<HTMLDivElement>(null);
  const table = useRef<HTMLTableElement>(null);
  const keys = useGridKeys(table);
  const { drawn, more } = useDrawn(p.question, p.grid.rows);
  useLayoutEffect(() => {
    const scroller = box.current;
    if (!scroller) return;
    const rows = [...scroller.querySelectorAll<HTMLElement>('tbody tr[data-key]')];
    const today = rows.findIndex((r) => r.classList.contains('tv__r--today'));
    const head = scroller.querySelector<HTMLElement>('thead');
    // the first row to see is a whole one; why scrollTop of the box only: scrollIntoView would move the page too
    const first = today < 0 ? undefined : rows[Math.max(0, today - ABOVE)];
    scroller.scrollTop = first ? Math.max(0, first.offsetTop - (head?.offsetHeight ?? 0)) : 0;
    scroller.scrollLeft = 0;
  }, [p.viewKey, p.grid.rows.length]);
  useShowColumn(box, p.keep, p.grid.cols.map((c) => c.id).join());
  useShowPressed(box, p.pressed);
  const press = (e: MouseEvent) => {
    const el = (e.target as Element).closest<HTMLElement>(PRESSED);
    if (!el) return;
    const { head, rowhead, tick, plus } = el.dataset;
    if (head) return p.onHead(head);
    if (rowhead) return p.onRow(rowhead);
    if (tick) return p.onTick(tick, e.shiftKey);
    if (plus) return p.onPlus();
    if (el.dataset.more) {
      // the button moves down or goes away: the focus goes to the first new row
      const next = p.grid.rows[drawn].key;
      more();
      return focusSoon(() => findBy('rowhead', next) ?? findBy('tick', next));
    }
    const row = el.dataset.row!;
    p.onNumber(row, el.dataset.col!, rowTitle(p.grid, row));
  };
  const shape = p.turned
    ? ' tv__t--turned' + (p.grid.rows.length < FEW ? ' tv__t--few' : '') + (p.grid.compared ? ' tv__t--cmp' : '')
    : '';
  return (
    <div className={'tv__box' + (p.dim ? ' tv__box--dim' : '')} ref={box} aria-busy={p.busy}>
      <table
        ref={table}
        className={'tv__t' + shape}
        aria-label={p.label}
        onClick={press}
        onKeyDown={keys.onKeyDown}
        onFocus={keys.onFocus}
      >
        {p.turned ? (
          <TurnedBody grid={p.grid} col={p.mark?.col ?? ''} ticked={p.ticked} drawn={drawn} />
        ) : (
          <GridBody grid={p.grid} mark={p.mark} ticked={p.ticked} drawn={drawn} />
        )}
      </table>
    </div>
  );
}
