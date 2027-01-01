// The keys, the paste and the scroll of «Συμπλήρωση σε πίνακα…».
//
// Purpose: `useTableKeys(m)`: the handlers of the grid (Enter and arrows = next row, Tab = next column, Delete clears,
//   Esc leaves the cell, Ctrl+V from Excel) and the scroll that keeps the active cell in view.
// Does NOT: hold the rules of the cells (model/table.ts).
// Owner layer: renderer/features/own-fields.
// Covering test: test/own-fields-many.test.ts.
import { type ClipboardEvent, type KeyboardEvent, useEffect, useRef } from 'react';
import { typeOf } from '../../../../core/people/ownFields';
import { editText, moveCursor, parseTsv, pasteCells } from './table';
import type { OwnTableModel } from './useOwnTable';

/** Sizes in px, the same as ui/ownTable.css. */
export const TABLE = { row: 34, head: 56, name: 230, col: 170 } as const;

const MOVES = ['Tab', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
/** Cells that are plain text until a key or a press opens them. */
export const opensLater = (type: string): boolean => ['one', 'yes', 'many', 'long'].includes(type);

// Esc: first back to what the cell held, then out of the cell; the window never gets it from a cell.
function onEscape(m: OwnTableModel, leave: () => void): void {
  const { cur, at } = m;
  if (!cur || !at) return;
  if (cur.open) {
    m.setCur({ ...cur, open: false });
    return;
  }
  const before = cur.before ?? editText(at.f, at.row.ref);
  if (m.rawOf(at.f, at.row) !== before) {
    m.write(at.f, at.row.ref, before);
    m.setCur({ ...cur, live: false });
    return;
  }
  m.setCur(null);
  leave();
}

// A key that starts the work in a cell that shows plain text.
function openOrClear(e: KeyboardEvent, m: OwnTableModel): void {
  const { cur, at } = m;
  if (!cur || !at || cur.open) return;
  const plain = opensLater(typeOf(at.f)) && !cur.free;
  if (e.key === 'F2') {
    e.preventDefault();
    m.setCur({ ...cur, live: true, open: plain });
  } else if (plain && (e.key === 'Delete' || e.key === 'Backspace')) {
    e.preventDefault();
    m.write(at.f, at.row.ref, '');
  } else if (plain && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    m.setCur({ ...cur, open: true });
  }
}

export function useTableKeys(m: OwnTableModel, leave: () => void) {
  const box = useRef<HTMLDivElement>(null);
  const onKeyDown = (e: KeyboardEvent) => {
    const { cur } = m;
    if (!cur) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      return onEscape(m, leave);
    }
    // why: an open list (a portal, but its keys still come through here) has already used the key
    if (e.defaultPrevented || (cur.open && e.key !== 'Tab')) return;
    const free = !cur.live && !cur.free;
    const moves = MOVES.includes(e.key) && (free || !['ArrowLeft', 'ArrowRight'].includes(e.key));
    if (!moves) return openOrClear(e, m);
    const next = moveCursor(cur, e.key, e.shiftKey, { rows: m.rows.length, cols: m.cols.length }, free);
    if (!next) return;
    e.preventDefault();
    if (next.r !== cur.r || next.c !== cur.c) m.go(next);
  };
  const onPaste = (e: ClipboardEvent) => {
    const { cur, at } = m;
    if (!cur || !at) return;
    const text = e.clipboardData.getData('text/plain');
    const one = !/[\t\n]/.test(text.replace(/[\r\n]+$/, ''));
    // why: one value into a box the user writes in is an ordinary paste of text
    if (one && e.target instanceof HTMLInputElement) return;
    e.preventDefault();
    const put = pasteCells(m.draft, parseTsv(text), cur, m.rows, m.cols);
    m.setDraft(put.draft);
    m.setCur({ ...cur, live: false, open: false });
    m.setNote(put.count === 1 ? 'Επικολλήθηκε 1 τιμή' : `Επικολλήθηκαν ${put.count} τιμές`);
  };
  // why: only the rows in view exist, so the box must scroll before the cell can be drawn and take the focus
  useEffect(() => {
    const el = box.current;
    const cur = m.cur;
    if (!el || !cur) return;
    const top = cur.r * TABLE.row;
    const room = el.clientHeight - TABLE.head;
    if (top < el.scrollTop) el.scrollTop = top;
    else if (room > 0 && top + TABLE.row > el.scrollTop + room) el.scrollTop = top + TABLE.row - room;
    const left = cur.c * TABLE.col;
    const right = TABLE.name + left + TABLE.col;
    if (left < el.scrollLeft) el.scrollLeft = left;
    else if (el.clientWidth && right > el.scrollLeft + el.clientWidth) el.scrollLeft = right - el.clientWidth;
  }, [m.cur?.r, m.cur?.c]);
  return { box, onKeyDown, onPaste };
}
