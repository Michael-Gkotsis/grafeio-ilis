// The keys of the editor: everything can be done with no mouse.
//
// Purpose: Tab goes through the pieces, arrows move (10 cm, with Shift 1 cm), R turns, Ctrl+D copies, Delete removes,
//   Esc deselects, Ctrl+Z undoes the drawing.
// Does NOT: change the shortcuts of the app (app/shortcuts.ts): Ctrl+Z is taken only while the editor is on the screen
//   and stops here, so the app never undoes a stored action behind a drawing.
// Owner layer: renderer/shared/ui. Why: `e.code` for letters, so a Greek keyboard layout works.
// Covering test: test/plan-editor.test.ts.
import { useEffect, useRef, type KeyboardEvent } from 'react';
import type { PlanItem } from '../../../../core/plan/types';
import type { EditorActions } from './useEditorActions';

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
const STEP = 10;

/** Ctrl+Z (or Ζ) anywhere but in a text field, before the app sees it. */
function useUndoKey(onUndo?: () => void) {
  const undo = useRef(onUndo);
  undo.current = onUndo;
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.code !== 'KeyZ' || !(e.ctrlKey || e.metaKey) || e.shiftKey) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as Element).tagName)) return;
      e.preventDefault();
      e.stopPropagation();
      undo.current?.();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, []);
}

// Tab to the next or the previous piece; at the ends the browser leaves the room.
function tabTo(e: KeyboardEvent, items: readonly PlanItem[], id: string, focus: (id: string) => void) {
  const next = items[items.findIndex((i) => i.id === id) + (e.shiftKey ? -1 : 1)];
  if (!next) return false;
  focus(next.id);
  return true;
}

// The keys that act on the piece with the focus. True = used.
function onPiece(e: KeyboardEvent, a: EditorActions<PlanItem>, items: readonly PlanItem[], id: string): boolean {
  if (e.altKey) return false;
  const mod = e.ctrlKey || e.metaKey;
  if (mod) {
    if (e.code !== 'KeyD') return false;
    a.copy();
    return true;
  }
  if (e.key === 'Tab') return tabTo(e, items, id, a.focus);
  const arrow = ARROWS[e.key];
  if (arrow) {
    const step = e.shiftKey ? 1 : STEP;
    a.move(arrow[0] * step, arrow[1] * step);
  } else if (e.code === 'KeyR') a.turn();
  else if (e.key === 'Delete') a.drop();
  else return false;
  return true;
}

/** The `onKeyDown` of the editor root. */
export function useEditorKeys<I extends PlanItem>(o: {
  actions: EditorActions<I>;
  items: readonly I[];
  selected: string | null;
  onSelect: (id: string | null) => void;
  onUndo?: () => void;
}) {
  useUndoKey(o.onUndo);
  return (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      // with nothing selected the Esc goes on, to close a window around the editor
      if (!o.selected) return;
      o.onSelect(null);
    } else {
      const id = (e.target as Element).getAttribute('data-plan-item');
      if (!id || id !== o.selected) return;
      if (!onPiece(e, o.actions as unknown as EditorActions<PlanItem>, o.items, id)) return;
    }
    e.preventDefault();
    e.stopPropagation();
  };
}
