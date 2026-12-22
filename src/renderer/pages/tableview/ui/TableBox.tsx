// The bordered box of the table: it scrolls inside, one press handler for all of it.
//
// Purpose: `TableBox`: picks the normal or the turned table, keeps today in view, and reports what was pressed.
// Does NOT: open panels itself.
// Owner layer: renderer/pages/tableview.
// Why: one click handler and one key handler for the whole table (data attributes), so 1000 cells cost nothing.
// Covering test: test/tableview-screen.test.ts.
import { type MouseEvent, useLayoutEffect, useRef } from 'react';
import { rowTitle, type Grid as Model } from '../model/grid';
import { GridBody, type Mark } from './Grid';
import { TurnedBody } from './TurnedGrid';
import { useGridKeys } from './useGridKeys';

/** Rows of the table kept above today when it opens. */
const ABOVE = 5;

/** A turned table with fewer columns than this keeps its own width: else the number stands far from its name. */
const FEW = 4;

/** Props of `TableBox`. */
export interface TableBoxProps {
  grid: Model;
  turned: boolean;
  /** View and period: a new one scrolls to the start (or today) again. */
  viewKey: string;
  busy: boolean;
  dim: boolean;
  label: string;
  mark: Mark | null;
  onHead: (col: string) => void;
  onNumber: (row: string, col: string, rowLabel: string) => void;
}

/** The box. */
export function TableBox(p: TableBoxProps) {
  const box = useRef<HTMLDivElement>(null);
  const table = useRef<HTMLTableElement>(null);
  const keys = useGridKeys(table);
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
  const press = (e: MouseEvent) => {
    const el = (e.target as Element).closest<HTMLElement>('[data-head], [data-row]');
    if (!el) return;
    if (el.dataset.head) return p.onHead(el.dataset.head);
    const row = el.dataset.row!;
    p.onNumber(row, el.dataset.col!, rowTitle(p.grid, row));
  };
  const shape = p.turned ? ' tv__t--turned' + (p.grid.rows.length < FEW ? ' tv__t--few' : '') : '';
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
        {p.turned ? <TurnedBody grid={p.grid} col={p.mark?.col ?? ''} /> : <GridBody grid={p.grid} mark={p.mark} />}
      </table>
    </div>
  );
}
