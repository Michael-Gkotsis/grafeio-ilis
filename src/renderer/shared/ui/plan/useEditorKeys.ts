// The keys of the editor: everything can be done with no mouse.
//
// Purpose: Tab goes through the pieces, arrows move (10 cm, with Shift 1 cm), R turns, Ctrl+D copies, Delete removes,
//   Esc deselects, Ctrl+Z undoes the drawing. In a sketch Tab goes on to the points of the selected line (or the corners
//   of a box); on a point the arrows move it and Delete takes it out, on a middle Enter or space makes a point.
// Does NOT: change the shortcuts of the app (app/shortcuts.ts): Ctrl+Z is taken only while the editor is on the screen
//   and stops here, so the app never undoes a stored action behind a drawing.
// Owner layer: renderer/shared/ui. Why: `e.code` for letters, so a Greek keyboard layout works.
// Covering test: test/plan-editor.test.ts, test/plan-sketch.test.ts.
import { useEffect, useRef, type KeyboardEvent } from 'react';
import type { PlanItem } from '../../../../core/plan/types';
import { HANDLES, type Handle, handleOf } from './grips';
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

// The handles in the order of Tab: points, then middles, then corners.
const handlesIn = (root: Element): HTMLElement[] =>
  HANDLES.split(', ').flatMap((one) => [...root.querySelectorAll<HTMLElement>(one)]);

interface KeyTarget {
  actions: EditorActions<PlanItem>;
  items: readonly PlanItem[];
  /** The selected piece. */
  id: string;
  /** The chosen point of the selected line. */
  point: number | null;
}

// The keys that act on the piece with the focus. True = used.
function onPiece(e: KeyboardEvent, t: KeyTarget, root: Element): boolean {
  const { actions: a, id, point } = t;
  if (e.altKey) return false;
  const mod = e.ctrlKey || e.metaKey;
  if (mod) {
    if (e.code !== 'KeyD') return false;
    a.copy();
    return true;
  }
  if (e.key === 'Tab') {
    const first = e.shiftKey ? undefined : handlesIn(root)[0];
    first?.focus();
    return first ? true : tabTo(e, t.items, id, a.focus);
  }
  const arrow = ARROWS[e.key];
  if (arrow) {
    const step = e.shiftKey ? 1 : STEP;
    if (point !== null) a.nudge({ t: 'point', i: point }, arrow[0], arrow[1]);
    else a.move(arrow[0] * step, arrow[1] * step);
  } else if (e.code === 'KeyR') a.turn();
  else if (e.key === 'Delete') (point === null ? a.drop : a.dropPoint)();
  else return false;
  return true;
}

// Tab among the handles; before the first it goes back to the piece, after the last to the next piece.
function tabHandle(e: KeyboardEvent, t: KeyTarget, root: Element): boolean {
  const all = handlesIn(root);
  const next = all[all.indexOf(e.target as HTMLElement) + (e.shiftKey ? -1 : 1)];
  if (next) next.focus();
  // why not `actions.focus`: the piece is drawn and selected already, so no new render would give it the focus
  else if (e.shiftKey) root.querySelector<HTMLElement>(`[data-plan-item="${CSS.escape(t.id)}"]`)?.focus();
  else return tabTo(e, t.items, t.id, t.actions.focus);
  return true;
}

// The keys of a handle with the focus; the others act as on its piece. True = used.
function onHandle(e: KeyboardEvent, handle: Handle, t: KeyTarget, root: Element): boolean {
  if (e.key === 'Tab') return tabHandle(e, t, root);
  const arrow = ARROWS[e.key];
  if (arrow) {
    t.actions.nudge(handle, arrow[0], arrow[1]);
    return handle.t !== 'mid';
  }
  if (handle.t === 'mid' && (e.key === 'Enter' || e.key === ' ')) {
    t.actions.addMid(handle.side);
    return true;
  }
  return onPiece(e, { ...t, point: handle.t === 'point' ? handle.i : null }, root);
}

/** The `onKeyDown` of the editor root. */
export function useEditorKeys<I extends PlanItem>(o: {
  actions: EditorActions<I>;
  items: readonly I[];
  selected: string | null;
  point: number | null;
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
      const target = e.target as Element;
      const handle = handleOf(target);
      const id = handle ? o.selected : target.getAttribute('data-plan-item');
      if (!id || id !== o.selected) return;
      const t = { actions: o.actions as unknown as EditorActions<PlanItem>, items: o.items, id, point: o.point };
      if (!(handle ? onHandle(e, handle, t, e.currentTarget) : onPiece(e, t, e.currentTarget))) return;
    }
    e.preventDefault();
    e.stopPropagation();
  };
}
