// The middle column of the editor: the size of the room, and the room itself.
//
// Purpose: `Stage` draws the plan as large as its box allows and runs the pointer (press, drag, drop, also on the ends
//   of an inner wall). Its handle lets the list of pieces start a drag of a new piece.
// Does NOT: decide what a drop changes (the caller) or handle keys (useEditorKeys.ts).
// Owner layer: renderer/shared/ui. Why: the drag state lives here, so a move draws only this column.
// Covering test: test/plan-editor.test.ts.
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
import { gaps, isPart, isWall } from '../../../../core/plan/geometry';
import { carried, type PartEnd } from '../../../../core/plan/groups';
import type { PieceDef, Plan, PlanItem } from '../../../../core/plan/types';
import { Ends, Marks } from './Marks';
import { MetresField } from './fields';
import { piecePlace } from './names';
import { PAD, PAD_RULER, PlanView } from './PlanView';
import type { PlanLook, RenderItem } from './shapes';
import { useDrag, type Drag } from './useDrag';

// The smallest scale: below this the box scrolls instead (px for one cm).
const MIN_SCALE = 0.2;
const START_SCALE = 0.6;

/** The largest scale (px for one cm) at which a room of `w` x `h` cm fits the box; the box is measured when it changes. */
export function useScale(box: RefObject<HTMLDivElement>, w: number, h: number): number {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const seen = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    seen.observe(el);
    return () => seen.disconnect();
  }, [box]);
  if (!size?.w || !size.h) return START_SCALE;
  const fit = Math.min((size.w - PAD_RULER.left - PAD) / w, (size.h - PAD_RULER.top - PAD) / h);
  return Math.max(MIN_SCALE, Math.floor(fit * 1000) / 1000);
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
  nameOf: (item: I) => string;
  selected: string | null;
  tabId: string | null;
  summary?: ReactNode;
  note: string;
  onSelect: (id: string | null) => void;
  onDrop: (drag: Drag<I>) => void;
  onSize: (w: number, h: number) => boolean;
}

// The plan as the drag shows it: the moved piece and what goes with it at the new place, a new one on top.
function shownPlan<I extends PlanItem>(plan: Plan<I>, drag: Drag<I> | null, defs: readonly PieceDef[]): Plan<I> {
  if (!drag) return plan;
  if (drag.isNew) return drag.out ? plan : { ...plan, items: [...plan.items, drag.item] };
  const old = plan.items.find((i) => i.id === drag.item.id);
  if (!old) return plan;
  const changed = drag.end ? [drag.item] : carried(plan, old, drag.item, defs);
  const byId = new Map(changed.map((i) => [i.id, i]));
  return { ...plan, items: plan.items.map((i) => byId.get(i.id) ?? i) };
}

function marksOf<I extends PlanItem>(p: StageProps<I>, shown: Plan<I>, drag: Drag<I> | null, S: number) {
  const item = drag ? drag.item : p.plan.items.find((i) => i.id === p.selected);
  if (!item || (drag?.isNew && drag.out)) return null;
  const around = isWall(p.defs, item.k) ? undefined : gaps(shown, item, p.defs);
  return (
    <>
      <Marks item={item} S={S} gaps={around} bad={!!drag && !drag.ok} />
      {isPart(p.defs, item.k) && !drag?.isNew && <Ends item={item} S={S} />}
    </>
  );
}

function StageBase<I extends PlanItem>(p: StageProps<I>, ref: React.Ref<StageHandle<I>>) {
  const box = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const S = useScale(box, p.plan.w, p.plan.h);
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
  const { nameOf, defs, plan } = p;
  const label = useCallback((i: I) => `${nameOf(i)}, ${piecePlace(defs, i, plan)}`, [nameOf, defs, plan]);
  const shown = shownPlan(plan, drag, defs);
  const press = (e: PointerEvent) => {
    const handle = (e.target as Element).closest('[data-plan-end]');
    const held = handle && p.plan.items.find((i) => i.id === p.selected);
    if (held) {
      e.preventDefault();
      start(
        { ...e, currentTarget: handle } as unknown as PointerEvent,
        held,
        false,
        handle.getAttribute('data-plan-end') as PartEnd,
      );
      return;
    }
    const el = (e.target as Element).closest('[data-plan-item]') as SVGElement | null;
    const item = el && p.plan.items.find((i) => i.id === el.getAttribute('data-plan-item'));
    if (!el || !item) {
      p.onSelect(null);
      return;
    }
    // no text selection while dragging; the focus is then ours to give
    e.preventDefault();
    el.focus();
    p.onSelect(item.id);
    start({ ...e, currentTarget: el } as unknown as PointerEvent, item, false);
  };
  return (
    <div className="planed__stage">
      <div className="planed__bar">
        <MetresField label="Πλάτος" cm={p.plan.w} onCommit={(w) => p.onSize(w, p.plan.h)} />
        <MetresField label="Βάθος" cm={p.plan.h} onCommit={(h) => p.onSize(p.plan.w, h)} />
        <span className="planed__note" role="status">
          {p.note}
        </span>
        {p.summary && <span className="planed__sum">{p.summary}</span>}
      </div>
      <div ref={box} className="planed__canvas" onPointerDown={press}>
        <PlanView
          plan={shown}
          scale={S}
          look={p.look}
          renderItem={p.renderItem}
          label={label}
          grid
          rulers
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
