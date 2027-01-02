// The month grid: rows × days of one month with weekend and holiday shading, and a range pick inside one row.
// Purpose: `MonthGrid` draws the table, lets the person drag over the days of ONE row (or click and Shift+click) and shows the
//   menu the caller gives, next to the last picked day. Used by «Στελέχη › Πρόγραμμα αδειών», «Υπηρεσίες στελεχών» (Michael 17/11) and the «Ημερολόγιο μήνα».
//   PE.2 (Michael 15/12): the table scrolls in its own box (the day row and the name column stay), the dock sits at the bottom of the box, today has a frame.
// Does NOT: know cadre members or statuses (the caller draws each cell and the menu), or save anything. The rows are `memo`:
//   a drag redraws only the row of the pick, not the 60 × 31 cells.
// Owner layer: renderer/shared/ui. Why: the same grid is meant to be reused by other month plans. Covering test: test/cadre-leave-screens.test.ts.
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent, ReactNode, RefObject } from 'react';
import { cx } from '../lib/cx';
import { useFitBox } from './useFitBox';
import { RestRows, useParts } from './useParts';
import type { DayRange } from './useMonthHalves';
import { useFocusDay, useOnShift, useShownDays } from './monthGridDays';

/** One day column: `n` day of the month, `dow` the short weekday, `we` weekend, `hol` the name of a holiday. */
export interface GridDay {
  n: number;
  dow: string;
  we: boolean;
  hol?: string;
}

/** One cell: the text, a colour class, the tooltip, and `mark` for the small «✕» (does not want duty). */
export interface GridCell {
  text?: string;
  cls?: string;
  tip?: string;
  mark?: boolean;
}

/**
 * One row. Keep the same object while nothing in the row changes: the row is `memo`, so a new object redraws it.
 * `head` and `tail` go in the first and the last column; `tails` are more narrow columns at the end (Σ, Όριο, Μεταφ.).
 * `band`: a heading row of a group (one cell over the full width, no days, never picked).
 */
export interface GridRow {
  id: string;
  head: ReactNode;
  tail?: ReactNode;
  tails?: ReactNode[];
  cells: GridCell[];
  cls?: string;
  band?: ReactNode;
}

/** The picked range of one row. `from <= to` are day indexes (0 = the 1st of the month). */
export interface GridSel {
  row: string;
  from: number;
  to: number;
}

interface RowProps {
  row: GridRow;
  days: GridDay[];
  lo: number;
  hi: number;
  /** Number of columns of the table (for a band row). */
  wide: number;
  /** Day of the month (`GridDay.n`) of today, to frame its column; 0 = today is not in this month. */
  todayN: number;
  /** The day index of `days[0]`: a grid of half a month starts at 15; `cells`, `lo` and `hi` count from the 1st. */
  off: number;
}

const Row = memo(function Row({ row, days, lo, hi, wide, todayN, off }: RowProps) {
  if (row.band !== undefined)
    return (
      <tr className={cx('mg-band', row.cls)} data-band={row.id}>
        <th colSpan={wide} scope="colgroup">
          {/* the cell is as wide as the table, so only an inner box can stay at the left while the days scroll */}
          <span className="mg-band__t">{row.band}</span>
        </th>
      </tr>
    );
  return (
    <tr data-row={row.id} className={row.cls}>
      <th className="mg-name" scope="row">
        {row.head}
      </th>
      {days.map((d, at) => {
        const i = off + at;
        const cell: GridCell | undefined = row.cells[i];
        return (
          <td
            key={i}
            data-i={i}
            data-tip={cell?.tip || undefined}
            className={cx(
              'mg-c',
              d.hol ? 'is-hol' : d.we && 'is-we',
              d.n === todayN && 'is-today',
              cell?.cls,
              hi >= 0 && i >= lo && i <= hi && 'is-sel',
            )}
          >
            {cell?.text}
            {cell?.mark && (
              <i className="mg-x" role="img" aria-label="Δεν θέλει υπηρεσία">
                ✕
              </i>
            )}
          </td>
        );
      })}
      {row.tail !== undefined && <td className="mg-tail">{row.tail}</td>}
      {row.tails?.map((t, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the narrow columns have a fixed order; the place is the identity
        <td key={'t' + i} className="mg-tail mg-tail--n">
          {t}
        </td>
      ))}
    </tr>
  );
});

interface HeadProps {
  days: GridDay[];
  headLabel: string;
  tailLabel?: string;
  tailLabels?: string[];
  todayN: number;
}

const Head = memo(function Head({ days, headLabel, tailLabel, tailLabels, todayN }: HeadProps) {
  return (
    <thead>
      <tr>
        <th className="mg-name">{headLabel}</th>
        {days.map((d) => (
          <th
            key={d.n}
            data-tip={d.hol || undefined}
            className={cx('mg-d', d.hol ? 'is-hol' : d.we && 'is-we', d.n === todayN && 'is-today')}
          >
            <b>{d.n}</b>
            <span>{d.dow}</span>
          </th>
        ))}
        {tailLabel != null && <th className="mg-tail">{tailLabel}</th>}
        {tailLabels?.map((t, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the narrow columns have a fixed order; the place is the identity
          <th key={'t' + i} className="mg-tail mg-tail--n">
            {t}
          </th>
        ))}
      </tr>
    </thead>
  );
});

/** A day cell found under an event target: the cell, the id of its row and its day index. */
interface CellAt {
  td: HTMLElement;
  row: string;
  i: number;
}

function cellOf(target: EventTarget | null): CellAt | null {
  const td = (target as Element | null)?.closest?.('td[data-i]') as HTMLElement | null;
  const tr = td?.parentElement as HTMLElement | null;
  return td && tr?.dataset.row != null ? { td, row: tr.dataset.row, i: Number(td.dataset.i) } : null;
}

/** Where the menu opens: next to the last picked day, above it when the page has no room below. */
interface MenuAt {
  x: number;
  y: number;
  up: boolean;
}

/**
 * A press outside the menu and the grid body, or Esc, closes the menu. The open list of a Select inside the menu
 * (e.g. «Άλλη κατάσταση…») is drawn at the end of the page, outside the menu: a press on it does not close the menu,
 * and Esc closes the list first.
 */
function useMenuDismiss(
  open: boolean,
  close: () => void,
  boxRef: RefObject<HTMLDivElement>,
  menuRef: RefObject<HTMLDivElement>,
): void {
  useEffect(() => {
    if (!open) return;
    const press = (e: MouseEvent) => {
      const t = e.target as Element;
      if (
        menuRef.current?.contains(t) ||
        boxRef.current?.querySelector('tbody')?.contains(t) ||
        t.closest?.('.ui-dd__pop')
      )
        return;
      close();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('.ui-dd__pop')) {
        e.stopPropagation();
        close();
      }
    };
    document.addEventListener('mousedown', press);
    document.addEventListener('keydown', key, true);
    return () => {
      document.removeEventListener('mousedown', press);
      document.removeEventListener('keydown', key, true);
    };
  }, [open, close, boxRef, menuRef]);
}

/**
 * The pick state: the drag, the picked range and the menu place. `a` is the day where the drag started. `off` is the
 * first day shown: when it changes, the menu closes and a Shift+click no longer starts from a hidden day.
 */
function useMonthPick(onPick: ((row: string, i: number) => void) | undefined, off: number) {
  const [sel, setSel] = useState<(GridSel & { a: number }) | null>(null);
  const [at, setAt] = useState<MenuAt | null>(null);
  const drag = useRef(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const selRef = useRef(sel);
  selRef.current = sel;
  // PR 2.18 (P-265 f): the last picked day stays after the menu closes, so Shift+click makes a range from it
  const lastRef = useRef<{ row: string; i: number } | null>(null);
  const close = useCallback(() => {
    setAt(null);
    setSel(null);
    drag.current = false;
  }, []);
  useOnShift(off, () => {
    lastRef.current = null;
    close();
  });
  const down = (e: ReactMouseEvent<HTMLTableSectionElement>) => {
    if (e.button !== 0) return;
    const c = cellOf(e.target);
    if (!c) return;
    e.preventDefault();
    setAt(null);
    if (onPick) return onPick(c.row, c.i);
    const cur = selRef.current;
    // Shift+click extends from the day picked before, in the same row
    const last = lastRef.current;
    const a = e.shiftKey && cur && cur.row === c.row ? cur.a : e.shiftKey && last?.row === c.row ? last.i : c.i;
    lastRef.current = { row: c.row, i: a };
    drag.current = true;
    setSel({ row: c.row, a, from: Math.min(a, c.i), to: Math.max(a, c.i) });
  };
  const over = (e: ReactMouseEvent<HTMLTableSectionElement>) => {
    if (!drag.current) return;
    const c = cellOf(e.target);
    const cur = selRef.current;
    if (!c || !cur || c.row !== cur.row) return;
    const from = Math.min(cur.a, c.i);
    const to = Math.max(cur.a, c.i);
    if (from !== cur.from || to !== cur.to) setSel({ ...cur, from, to });
  };
  useEffect(() => {
    const up = (e: MouseEvent) => {
      if (!drag.current) return;
      drag.current = false;
      const cur = selRef.current;
      if (!cur) return;
      const c = cellOf(e.target);
      const found =
        c && c.row === cur.row
          ? c.td
          : boxRef.current?.querySelector(`tr[data-row="${CSS.escape(cur.row)}"] td[data-i="${cur.to}"]`);
      if (!found) return;
      const r = found.getBoundingClientRect();
      // why 260 and 280: the menu is about 260px tall; open upward only when it does not fit below and fits above
      const up2 = r.bottom + 260 > window.innerHeight && r.top > 280;
      setAt({ x: Math.max(8, Math.min(r.left, window.innerWidth - 268)), y: up2 ? r.top - 4 : r.bottom + 4, up: up2 });
    };
    document.addEventListener('mouseup', up);
    return () => document.removeEventListener('mouseup', up);
  }, []);
  useMenuDismiss(!!sel, close, boxRef, menuRef);
  return { sel, at, boxRef, menuRef, down, over, close };
}

/** Props of `MonthGrid`. */
export interface MonthGridProps {
  days: GridDay[];
  rows: GridRow[];
  /** Text of the first column heading. */
  headLabel: string;
  /** Text of the last column heading; no last column when absent. */
  tailLabel?: string;
  /** Headings of more narrow columns at the end (they match `GridRow.tails`). */
  tailLabels?: string[];
  /** Accessible name of the table. */
  label?: string;
  /** The menu for the picked range; it gets a function that closes it. None (a read-only office): no range pick at all. */
  menu?: (sel: GridSel, close: () => void) => ReactNode;
  /**
   * UX v2 step 5 (plan section 11): draw the menu as a bar under the grid («Τι κάνεις με αυτές τις μέρες;», word buttons
   * and «Κλείσε») in place of the small menu that floats next to the days. The same content, the same dismiss.
   */
  dock?: boolean;
  /**
   * PR 2.18 (P-255 h): the day index (0 = the 1st) that the grid scrolls to when it opens or when this value changes: its
   * column comes next to the sticky name column. Left out = no scroll.
   */
  focus?: number;
  /** PE.2: the day of the month (1–31) of today when the month shown holds it: its column gets a frame. */
  todayN?: number;
  /** «Ανταλλαγή» (main #436): when given, a click on a cell goes here and starts no range pick and no menu. */
  onPick?: (row: string, i: number) => void;
  /** The id of a row that must be drawn now (a jump to its cell): the rows are drawn in parts while the box is scrolled. */
  reach?: string;
  /** The height of a row in px when it is not the usual one (`.mg-table td` in legacy.css). */
  rowPx?: number;
  /**
   * Draw only these day columns (a narrow window, `useMonthHalves`). Rows, picks and `data-i` keep the day index of the
   * month, so the caller changes nothing else.
   */
  half?: DayRange;
}

/** Rows of one part. */
const STEP = 10;

/** The grid with its pick. The menu is drawn only after the mouse is released over a day. */
export function MonthGrid({
  days,
  rows,
  headLabel,
  tailLabel,
  tailLabels,
  label,
  menu,
  dock,
  focus,
  todayN = 0,
  onPick,
  reach,
  rowPx = 28,
  half,
}: MonthGridProps) {
  const need = reach != null ? rows.findIndex((r) => r.id === reach) + 1 : 0;
  const parts = useParts(rows.length, STEP, need, rowPx);
  const { shown, off } = useShownDays(days, half);
  const wide = shown.length + 1 + (tailLabel != null ? 1 : 0) + (tailLabels?.length || 0);
  const { sel, at, boxRef, menuRef, down, over, close } = useMonthPick(onPick, off);
  useFocusDay(boxRef, focus, off);
  useFitBox(boxRef);
  return (
    <div className={cx('mg mg--fit', onPick && 'mg--pick')} ref={boxRef}>
      <div className="mg__scroll" onScroll={parts.onScroll}>
        <table className="mg-table" aria-label={label}>
          <Head days={shown} headLabel={headLabel} tailLabel={tailLabel} tailLabels={tailLabels} todayN={todayN} />
          {/* biome-ignore lint/a11y/useKeyWithMouseEvents: a mouse pick over the day cells; the grid has no keyboard pick (the card of a member has the statuses as a list) */}
          <tbody onMouseDown={menu || onPick ? down : undefined} onMouseOver={over}>
            {rows.slice(0, parts.count).map((r) => (
              <Row
                key={r.id}
                row={r}
                days={shown}
                off={off}
                todayN={todayN}
                wide={wide}
                lo={sel && sel.row === r.id ? sel.from : -1}
                hi={sel && sel.row === r.id ? sel.to : -1}
              />
            ))}
          </tbody>
          <RestRows px={parts.rest} cols={wide} />
        </table>
      </div>
      {menu && sel && at && !dock && (
        <div
          className="mg-menu"
          ref={menuRef}
          style={{ left: at.x, top: at.y, transform: at.up ? 'translateY(-100%)' : undefined }}
          role="menu"
        >
          {menu({ row: sel.row, from: sel.from, to: sel.to }, close)}
        </div>
      )}
      {menu && sel && at && dock && (
        <div className="mg-dock" ref={menuRef}>
          <div className="mg-dock__body" role="menu" aria-label="Τι κάνεις με αυτές τις μέρες">
            {menu({ row: sel.row, from: sel.from, to: sel.to }, close)}
          </div>
          <button type="button" className="mg-dock__x" onClick={close}>
            Κλείσε
          </button>
        </div>
      )}
    </div>
  );
}

/** The day of the month of `today` ('YYYY-MM-DD') when `ym` ('YYYY-MM') is its month, else 0: the `todayN` of `MonthGrid`. */
export const todayNOf = (ym: string, today: string): number => (today.startsWith(ym) ? Number(today.slice(8, 10)) : 0);
