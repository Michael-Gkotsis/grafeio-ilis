// One pointer drag on the plan: a piece of the room, or a new piece from the list.
//
// Purpose: `useDrag` keeps where the dragged piece is and gives the place to the caller on the drop.
// Does NOT: change the plan (the caller does, once, on the drop: one drag = one undo step). No HTML5 drag.
// Owner layer: renderer/shared/ui. Why: pointer capture and `getScreenCTM` are the only way that stays right with the
//   page zoom of the window and the scale of the SVG. The state is local to the middle column, so a move draws only it.
// Covering test: test/plan-editor.test.ts.
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { clampIn, freeAt, isWall, onWall, snapTo } from '../../../../core/plan/geometry';
import type { PieceDef, Plan, PlanItem } from '../../../../core/plan/types';

/** A movement under this is a press, not a drag (screen px). */
const THRESHOLD = 4;

/** The piece under the pointer. `ok` = it may be dropped there; `isNew` = it comes from the list. */
export interface Drag<I extends PlanItem> {
  item: I;
  ok: boolean;
  isNew: boolean;
  /** Outside the room: a new piece is not shown and not placed. */
  out: boolean;
}

interface DragOpts<I extends PlanItem> {
  plan: Plan<I>;
  defs: readonly PieceDef[];
  S: number;
  svg: RefObject<SVGSVGElement>;
  onDrop: (drag: Drag<I>) => void;
}

/** Client px → px of the drawing (0,0 = the inner top left corner of the room). */
function toDrawing(svg: SVGSVGElement, x: number, y: number): { x: number; y: number } {
  const m = svg.getScreenCTM?.()?.inverse();
  return m ? { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f } : { x, y };
}

// Where the piece would go with the pointer at (px, py) cm; `hold` = the pointer inside the piece.
function place<I extends PlanItem>(o: DragOpts<I>, item: I, hold: { x: number; y: number }, px: number, py: number) {
  const x = px - hold.x;
  const y = py - hold.y;
  const next = isWall(o.defs, item.k)
    ? onWall(o.plan, item, x, y)
    : clampIn(o.plan, { ...item, ...snapTo(o.plan, item, x, y, o.defs) });
  const out = px < 0 || py < 0 || px > o.plan.w || py > o.plan.h;
  return { item: next, ok: freeAt(o.plan, next, o.defs), out };
}

/**
 * `start` is called on pointer down. Nothing is drawn until the pointer moves a little; then `drag` is set. The drop
 * calls `onDrop`; Esc or a lost pointer ends it with no change.
 */
export function useDrag<I extends PlanItem>(opts: DragOpts<I>) {
  const [drag, setDrag] = useState<Drag<I> | null>(null);
  const live = useRef(opts);
  live.current = opts;
  const end = useRef<(() => void) | null>(null);
  useEffect(() => () => end.current?.(), []);

  /** @param grab - the pointer inside the piece in cm; missing = its centre */
  const start = (e: ReactPointerEvent, item: I, isNew: boolean) => {
    if (e.button !== 0) return;
    end.current?.();
    const source = e.currentTarget as Element;
    const id = e.pointerId;
    source.setPointerCapture?.(id);
    const from = { x: e.clientX, y: e.clientY };
    let hold: { x: number; y: number } | null = null;
    let last: Drag<I> | null = null;
    const at = (cx: number, cy: number) => {
      const { svg, S } = live.current;
      if (!svg.current) return null;
      const p = toDrawing(svg.current, cx, cy);
      return { x: p.x / S, y: p.y / S };
    };
    const grabbed = at(from.x, from.y);
    if (!isNew && grabbed) hold = { x: grabbed.x - item.x, y: grabbed.y - item.y };
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      if (!last && Math.hypot(ev.clientX - from.x, ev.clientY - from.y) < THRESHOLD) return;
      const p = at(ev.clientX, ev.clientY);
      if (!p) return;
      const next = place(live.current, item, hold ?? { x: item.w / 2, y: item.h / 2 }, p.x, p.y);
      const same =
        last &&
        last.out === next.out &&
        last.item.x === next.item.x &&
        last.item.y === next.item.y &&
        last.item.r === next.item.r;
      if (same) return;
      last = { ...next, isNew };
      setDrag(last);
    };
    const stop = (drop: boolean) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', esc, true);
      if (source.hasPointerCapture?.(id)) source.releasePointerCapture(id);
      end.current = null;
      setDrag(null);
      if (drop && last) live.current.onDrop(last);
    };
    const up = (ev: PointerEvent) => ev.pointerId === id && stop(true);
    const cancel = (ev: PointerEvent) => ev.pointerId === id && stop(false);
    const esc = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return;
      ev.stopPropagation();
      stop(false);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', esc, true);
    end.current = () => stop(false);
  };
  return { drag, start };
}
