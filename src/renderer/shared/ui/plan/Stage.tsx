// The middle column of the editor: the size of the room, and the room itself.
//
// Purpose: `Stage` draws the plan as large as its box allows and runs the pointer (press, drag, drop, also on the ends
//   of an inner wall and on the handles of a sketch). Its handle lets the list of pieces start a drag of a new piece.
// Does NOT: decide what a drop changes (the caller) or handle keys (useEditorKeys.ts).
// Owner layer: renderer/shared/ui. Why: the drag state lives here, so a move draws only this column.
// Covering test: test/plan-editor.test.ts, test/plan-sketch.test.ts.
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { gaps, isLoose, isPart, isWall } from '../../../../core/plan/geometry';
import { carried, type PartEnd } from '../../../../core/plan/groups';
import type { PieceDef, Plan, PlanItem } from '../../../../core/plan/types';
import { Ends, Marks, Ring } from './Marks';
import { MetresField } from './fields';
import { handleOf } from './grips';
import { CornerHandles, LineHandles } from './Handles';
import { piecePlace } from './names';
import { PAD, PAD_RULER, PlanView } from './PlanView';
import type { PlanLook, RenderItem } from './shapes';
import { useDrag, type Drag } from './useDrag';

// The smallest scale: below this the box scrolls instead (px for one cm).
const MIN_SCALE = 0.2;
const START_SCALE = 0.6;

/**
 * The largest scale (px for one cm) at which a room of `w` x `h` cm fits the box; the box is measured when it changes.
 * @param sketch - no rulers, and no smallest scale: the whole plan always fits
 */
export function useScale(box: RefObject<HTMLDivElement>, w: number, h: number, sketch?: boolean): number {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const seen = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    seen.observe(el);
    return () => seen.disconnect();
  }, [box]);
  if (!size?.w || !size.h) return START_SCALE;
  const around = sketch ? { left: PAD, top: PAD } : PAD_RULER;
  const fit = Math.min((size.w - around.left - PAD) / w, (size.h - around.top - PAD) / h);
  return sketch ? Math.floor(fit * 100000) / 100000 : Math.max(MIN_SCALE, Math.floor(fit * 1000) / 1000);
}

/** What the list of pieces needs from the room. */
export interface StageHandle<I extends PlanItem> {
  start: (e: PointerEvent, item: I) => void;
  /** True when the last `start` became a drag, so the click that follows it is not a press. */
  dragged: () => boolean;
}

/** Props of `Stage`. */
export interface StageProps<I extends PlanItem> {
  plan: Plan<I>;
  defs: readonly PieceDef[];
  look?: Readonly<Record<string, PlanLook>>;
  renderItem?: RenderItem<I>;
  under?: (plan: Plan<I>, S: number) => ReactNode;
  nameOf: (item: I) => string;
  selected: string | null;
  tabId: string | null;
  summary?: ReactNode;
  note: string;
  onSelect: (id: string | null) => void;
  onDrop: (drag: Drag<I>) => void;
  onSize: (w: number, h: number) => boolean;
  sketch?: boolean;
  /** The chosen point of the selected line. */
  point: number | null;
  onPoint: (i: number | null) => void;
}

// A press in the room: on a handle, on an end of a wall, on a piece, or on the empty floor.
function pressOn<I extends PlanItem>(
  e: PointerEvent,
  p: StageProps<I>,
  start: (
    e: PointerEvent,
    item: I,
    isNew: boolean,
    grip?: Parameters<ReturnType<typeof useDrag<I>>['start']>[3],
  ) => void,
) {
  const target = e.target as Element;
  const held = p.plan.items.find((i) => i.id === p.selected);
  const end = target.closest('[data-plan-end]');
  const handle = handleOf(target);
  if (held && (end || handle)) {
    e.preventDefault();
    if (handle) {
      (target.closest('[tabindex]') as SVGElement | null)?.focus();
      p.onPoint(handle.t === 'point' ? handle.i : null);
    }
    // why: the stage keeps the capture; a handle may be drawn again during the drag
    const source = handle ? e.currentTarget : end;
    const grip = handle ?? (end?.getAttribute('data-plan-end') as PartEnd);
    start({ ...e, currentTarget: source } as unknown as PointerEvent, held, false, grip);
    return;
  }
  const el = target.closest('[data-plan-item]') as SVGElement | null;
  const item = el && p.plan.items.find((i) => i.id === el.getAttribute('data-plan-item'));
  p.onPoint(null);
  if (!el || !item) {
    p.onSelect(null);
    return;
  }
  // no text selection while dragging; the focus is then ours to give
  e.preventDefault();
  el.focus();
  p.onSelect(item.id);
  start({ ...e, currentTarget: el } as unknown as PointerEvent, item, false);
}

// The plan as the drag shows it: the moved piece and what goes with it at the new place, a new one on top.
function shownPlan<I extends PlanItem>(plan: Plan<I>, drag: Drag<I> | null, defs: readonly PieceDef[]): Plan<I> {
  if (!drag) return plan;
  if (drag.isNew) return drag.out ? plan : { ...plan, items: [...plan.items, drag.item] };
  const old = plan.items.find((i) => i.id === drag.item.id);
  if (!old) return plan;
  const changed = drag.end || drag.handle ? [drag.item] : carried(plan, old, drag.item, defs);
  const byId = new Map(changed.map((i) => [i.id, i]));
  return { ...plan, items: plan.items.map((i) => byId.get(i.id) ?? i) };
}

function marksOf<I extends PlanItem>(p: StageProps<I>, shown: Plan<I>, drag: Drag<I> | null, S: number) {
  const item = drag ? drag.item : p.plan.items.find((i) => i.id === p.selected);
  if (!item || (drag?.isNew && drag.out)) return null;
  const point = drag?.handle?.t === 'mid' ? drag.handle.side + 1 : p.point;
  if (item.pts) return <LineHandles item={item} S={S} point={point} />;
  if (p.defs.find((d) => d.k === item.k)?.round) return <Ring item={item} S={S} bad={!!drag && !drag.ok} />;
  const loose = isLoose(p.defs, item.k);
  const around = loose || p.sketch || isWall(p.defs, item.k) ? undefined : gaps(shown, item, p.defs);
  return (
    <>
      <Marks item={item} S={S} gaps={around} bad={!!drag && !drag.ok} />
      {loose && !drag?.isNew && <CornerHandles item={item} S={S} />}
      {isPart(p.defs, item.k) && !drag?.isNew && <Ends item={item} S={S} />}
    </>
  );
}

function StageBase<I extends PlanItem>(p: StageProps<I>, ref: React.Ref<StageHandle<I>>) {
  const box = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const S = useScale(box, p.plan.w, p.plan.h, p.sketch);
  const moved = useRef(false);
  const { drag, start } = useDrag<I>({ plan: p.plan, defs: p.defs, S, svg, onDrop: p.onDrop });
  if (drag) moved.current = true;
  useImperativeHandle(ref, () => ({
    start: (e, item) => {
      moved.current = false;
      start(e, item, true);
    },
    dragged: () => moved.current,
  }));
  const { nameOf, defs, plan, sketch } = p;
  // why: a sketch has no metres, so a piece is only its name
  const label = useCallback(
    (i: I) => (sketch ? nameOf(i) : `${nameOf(i)}, ${piecePlace(defs, i, plan)}`),
    [nameOf, defs, plan, sketch],
  );
  const shown = shownPlan(plan, drag, defs);
  return (
    <div className="planed__stage">
      <div className={p.sketch ? 'planed__over' : 'planed__bar'}>
        {!p.sketch && <MetresField label="Πλάτος" cm={p.plan.w} onCommit={(w) => p.onSize(w, p.plan.h)} />}
        {!p.sketch && <MetresField label="Βάθος" cm={p.plan.h} onCommit={(h) => p.onSize(p.plan.w, h)} />}
        <span className="planed__note" role="status">
          {p.note}
        </span>
        {p.summary && <span className="planed__sum">{p.summary}</span>}
      </div>
      <div
        ref={box}
        className={p.sketch ? 'planed__canvas planed__canvas--sketch' : 'planed__canvas'}
        onPointerDown={(e) => pressOn(e, p, start)}
      >
        <PlanView
          plan={shown}
          scale={S}
          look={p.look}
          renderItem={p.renderItem}
          label={label}
          pieces={defs}
          sketch={p.sketch}
          grid
          rulers
          under={p.under?.(shown, S)}
          selected={p.selected}
          tabId={p.tabId}
          over={marksOf(p, shown, drag, S)}
          svgRef={svg}
        />
      </div>
    </div>
  );
}

/** The room with its size fields. */
export const Stage = forwardRef(StageBase) as <I extends PlanItem>(
  props: StageProps<I> & { ref?: React.Ref<StageHandle<I>> },
) => ReturnType<typeof StageBase>;
