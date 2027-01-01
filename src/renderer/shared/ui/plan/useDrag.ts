// One pointer drag on the plan: a piece of the room, or a new piece from the list.
//
// Purpose: `useDrag` keeps where the dragged piece is (or the dragged end of an inner wall, or a handle of a sketch)
//   and gives the place to the caller on the drop.
// Does NOT: change the plan (the caller does, once, on the drop: one drag = one undo step). No HTML5 drag.
// Owner layer: renderer/shared/ui. Why: pointer capture and `getScreenCTM` are the only way that stays right with the
//   page zoom of the window and the scale of the SVG. The state is local to the middle column, so a move draws only it.
// Covering test: test/plan-editor.test.ts, test/plan-sketch.test.ts.
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { isPlanError, moveItem, stretchItem } from '../../../../core/plan/edit';
import { clampIn, freeAt, isWall, onWall, snapAxis, snapTo } from '../../../../core/plan/geometry';
import { type PartEnd, stretched } from '../../../../core/plan/groups';
import { midsOf } from '../../../../core/plan/lines';
import type { PieceDef, Plan, PlanItem } from '../../../../core/plan/types';
import { applyHandle, type Handle } from './grips';

/** A movement under this is a press, not a drag (screen px). */
const THRESHOLD = 4;

/** The piece under the pointer. `ok` = it may be dropped there; `isNew` = it comes from the list. */
export interface Drag<I extends PlanItem> {
  item: I;
  ok: boolean;
  isNew: boolean;
  /** Outside the room: a new piece is not shown and not placed. */
  out: boolean;
  /** An end of an inner wall is dragged to `to` cm along it. */
  end?: PartEnd;
  to?: number;
  /** A handle of a sketch is pulled to `at` (cm). */
  handle?: Handle;
  at?: [number, number];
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

// The wall with its end at the pointer; the end sticks to the room and to the edges of the other pieces.
function stretch<I extends PlanItem>(o: DragOpts<I>, item: I, end: PartEnd, px: number, py: number) {
  const across = (item.r ?? 0) % 180 === 0;
  const edges = o.plan.items
    .filter((i) => i.id !== item.id && !isWall(o.defs, i.k))
    .flatMap((i) => (across ? [i.x, i.x + i.w] : [i.y, i.y + i.h]));
  const to = snapAxis(across ? px : py, [0, across ? o.plan.w : o.plan.h, ...edges]);
  const ok = !isPlanError(stretchItem(o.plan, item.id, end, to, o.defs));
  return { item: stretched(o.plan, item, end, to), ok, out: false, end, to };
}

// The piece with its handle at the pointer.
function pulled<I extends PlanItem>(o: DragOpts<I>, item: I, handle: Handle, px: number, py: number) {
  const r = applyHandle(o.plan, o.defs, item.id, handle, px, py);
  const next = isPlanError(r) ? undefined : r.items.find((i) => i.id === item.id);
  return { item: next ?? item, ok: !!next, out: false, handle, at: [px, py] as [number, number] };
}

// A press on a middle of a line that did not move: the new point goes to that middle.
function stillPress<I extends PlanItem>(item: I, grip: PartEnd | Handle | undefined): Drag<I> | null {
  if (typeof grip !== 'object' || grip.t !== 'mid') return null;
  const at = midsOf(item)[grip.side];
  return at ? { item, ok: true, isNew: false, out: false, handle: grip, at } : null;
}

// True when the two previews draw the same.
const sameLook = (a: PlanItem, b: PlanItem): boolean =>
  a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h && a.r === b.r && String(a.pts) === String(b.pts);

// The preview at (px, py) cm, for what the drag holds.
function preview<I extends PlanItem>(
  o: DragOpts<I>,
  item: I,
  grip: PartEnd | Handle | undefined,
  hold: { x: number; y: number } | null,
  px: number,
  py: number,
) {
  if (typeof grip === 'object') return pulled(o, item, grip, px, py);
  if (grip) return stretch(o, item, grip, px, py);
  return place(o, item, hold ?? { x: item.w / 2, y: item.h / 2 }, px, py);
}

// Where the piece would go with the pointer at (px, py) cm; `hold` = the pointer inside the piece.
function place<I extends PlanItem>(o: DragOpts<I>, item: I, hold: { x: number; y: number }, px: number, py: number) {
  const x = px - hold.x;
  const y = py - hold.y;
  const next = isWall(o.defs, item.k)
    ? onWall(o.plan, item, x, y, o.defs)
    : clampIn(o.plan, { ...item, ...snapTo(o.plan, item, x, y, o.defs) });
  const out = px < 0 || py < 0 || px > o.plan.w || py > o.plan.h;
  // a piece of the room moves with what goes with it, so the move itself says if the place is good
  const ok = o.plan.items.some((i) => i.id === item.id)
    ? !isPlanError(moveItem(o.plan, item.id, next.x, next.y, o.defs, next))
    : freeAt(o.plan, next, o.defs);
  return { item: next, ok, out };
}

/**
 * `start` is called on pointer down. Nothing is drawn until the pointer moves a little; then `drag` is set. The drop
 * calls `onDrop`; Esc or a lost pointer ends it with no change.
 */
export function useDrag<I extends PlanItem>(opts: DragOpts<I>) {
  const [drag, setDrag] = useState<Drag<I> | null>(null);
  const live = useRef(opts);
  live.current = opts;
  const running = useRef<(() => void) | null>(null);
  useEffect(() => () => running.current?.(), []);

  /** @param grip - the end of an inner wall or the handle that the drag pulls; missing = it moves the piece */
  const start = (e: ReactPointerEvent, item: I, isNew: boolean, grip?: PartEnd | Handle) => {
    if (e.button !== 0) return;
    running.current?.();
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
      const next = preview(live.current, item, grip, hold, p.x, p.y);
      if (last && last.out === next.out && sameLook(last.item, next.item)) return;
      last = { ...next, isNew };
      setDrag(last);
    };
    const stop = (drop: boolean) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', esc, true);
      if (source.hasPointerCapture?.(id)) source.releasePointerCapture(id);
      running.current = null;
      setDrag(null);
      const done = last ?? stillPress(item, grip);
      if (drop && done) live.current.onDrop(done);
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
    running.current = () => stop(false);
  };
  return { drag, start };
}
