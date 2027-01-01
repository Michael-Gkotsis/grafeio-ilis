// What the handles of a sketch do: the chosen point of a line, and the actions on points and corners.
//
// Purpose: `useChosenPoint` = which point of the selected line is chosen; `lineActions` = the part of the editor's
//   actions for lines and corners.
// Does NOT: change the plan itself (core/plan/lines.ts, box.ts through handles.ts) or read keys (useEditorKeys.ts).
// Owner layer: renderer/shared/ui. Covering test: test/plan-sketch.test.ts.
import { useCallback, useState, type MutableRefObject } from 'react';
import type { Corner } from '../../../../core/plan/box';
import type { PlanEdit } from '../../../../core/plan/edit';
import { dropPoint, midsOf, pointsOf, setClosed } from '../../../../core/plan/lines';
import type { PieceDef, Plan, PlanItem } from '../../../../core/plan/types';
import { applyHandle, type Handle } from './grips';

// The step of an arrow key on a point or a corner (cm).
const STEP = 10;

/** The chosen point of the selected line, and how to choose one. It is forgotten with the selection. */
export function useChosenPoint<I extends PlanItem>(
  plan: Plan<I>,
  selected: string | null,
): [number | null, (i: number | null) => void] {
  const [chosen, setChosen] = useState<{ id: string; i: number } | null>(null);
  const count = plan.items.find((o) => o.id === selected)?.pts?.length ?? 0;
  const point = chosen && chosen.id === selected && chosen.i < count ? chosen.i : null;
  const choose = useCallback(
    (i: number | null) => setChosen(i === null || !selected ? null : { id: selected, i }),
    [selected],
  );
  return [point, choose];
}

/** What the line actions need from the editor. */
export interface LineDeps<I extends PlanItem> {
  plan: Plan<I>;
  pieces: readonly PieceDef[];
  selected: string | null;
  point: number | null;
  onPoint: (i: number | null) => void;
  /** Gives a new plan to the page, or shows why not; true when it was done. */
  take: (r: PlanEdit<I>) => r is Plan<I>;
  /** The element that takes the focus once it is drawn (a selector). */
  wanted: MutableRefObject<string | null>;
}

/** The actions on the points and corners of the selected piece. */
export interface LineActions {
  pull: (handle: Handle, x: number, y: number) => void;
  dropPoint: () => void;
  /** A new point in the middle of side `side`. */
  addMid: (side: number) => void;
  /** One arrow step (dx, dy: only the direction counts) of a point or a corner. */
  nudge: (handle: Handle, dx: number, dy: number) => void;
  close: (on: boolean) => void;
}

// Where the corner of a box is (cm).
const cornerAt = (i: PlanItem, c: Corner): [number, number] => [
  c === 'ne' || c === 'se' ? i.x + i.w : i.x,
  c === 'sw' || c === 'se' ? i.y + i.h : i.y,
];

/** The line actions for `deps.selected`. */
export function lineActions<I extends PlanItem>(d: LineDeps<I>): LineActions {
  const item = d.plan.items.find((o) => o.id === d.selected);
  const choose = (i: number) => {
    d.onPoint(i);
    d.wanted.current = `[data-plan-point="${i}"]`;
  };
  const pull: LineActions['pull'] = (handle, x, y) => {
    if (!item) return;
    const r = applyHandle(d.plan, d.pieces, item.id, handle, x, y);
    // why: with no new plan nothing is drawn again, and a wanted focus would stay and jump in later
    if (!d.take(r) || r === d.plan) return;
    if (handle.t === 'point') choose(handle.i);
    if (handle.t === 'mid') choose(handle.side + 1);
  };
  return {
    pull,
    dropPoint: () => {
      if (!item || d.point === null) return;
      // why: the next point stays chosen, so that a second Delete does not take the whole line
      if (d.take(dropPoint(d.plan, item.id, d.point))) choose(Math.min(d.point, (item.pts?.length ?? 2) - 2));
    },
    addMid: (side) => {
      const mid = item && midsOf(item)[side];
      if (mid) pull({ t: 'mid', side }, mid[0], mid[1]);
    },
    nudge: (handle, dx, dy) => {
      if (!item || handle.t === 'mid') return;
      const from = handle.t === 'point' ? pointsOf(item)[handle.i] : cornerAt(item, handle.c);
      if (from) pull(handle, from[0] + Math.sign(dx) * STEP, from[1] + Math.sign(dy) * STEP);
    },
    close: (on) => {
      if (item) d.take(setClosed(d.plan, item.id, on));
    },
  };
}
