// What the buttons and keys of the editor do: one action of core/plan/edit.ts, then the selection, the focus and the
// message.
//
// Purpose: `useEditorActions` wraps the pure actions for the selected piece.
// Does NOT: hold the plan (controlled: `onChange` gives the new one to the page).
// Owner layer: renderer/shared/ui. Covering test: test/plan-editor.test.ts.
import { useEffect, useRef, useState, type RefObject } from 'react';
import * as edit from '../../../../core/plan/edit';
import type { PieceDef, Plan, PlanItem } from '../../../../core/plan/types';
import { lineActions, type LineActions } from './lineActions';
import { lookFor, type PlanLook } from './shapes';
import type { Drag } from './useDrag';

/** What the editor needs to act. */
export interface ActionDeps<I extends PlanItem> {
  plan: Plan<I>;
  pieces: readonly PieceDef[];
  make: edit.MakeItem<I>;
  look?: Readonly<Record<string, PlanLook>>;
  selected: string | null;
  onChange: (plan: Plan<I>) => void;
  onSelect: (id: string | null) => void;
  root: RefObject<HTMLDivElement>;
  /** The chosen point of the selected line (sketch). */
  point: number | null;
  onPoint: (i: number | null) => void;
}

/** The actions of the editor. The ones that return a boolean say false when refused. */
export interface EditorActions<I extends PlanItem> extends LineActions {
  /** Why the last action was refused, or what it did. */
  note: string;
  add: (def: PieceDef) => void;
  drop: () => void;
  turn: () => void;
  copy: () => void;
  row: (n: number, dir: edit.RowDir, gap: number) => void;
  move: (dx: number, dy: number) => void;
  onDrop: (drag: Drag<I>) => void;
  resize: (length: number, width: number) => boolean;
  rename: (label: string) => boolean;
  size: (w: number, h: number) => boolean;
  /** Give the focus to a piece once it is drawn. */
  focus: (id: string) => void;
}

// A plain piece keeps its list name on the drawing («Τραπέζι»); so do an area and an inner wall.
const labelOf = (def: PieceDef, look: ActionDeps<PlanItem>['look']) =>
  def.named || def.area || def.part || lookFor(look, def.k) === 'box' ? def.name.replace(/…$/, '') : undefined;

// The focus asked for while the piece was not drawn yet.
function useFocusLater(root: RefObject<HTMLDivElement>) {
  const wanted = useRef<string | null>(null);
  useEffect(() => {
    const target = wanted.current;
    if (target === null) return;
    // '' = the editor itself (no piece is left)
    const el = target ? root.current?.querySelector<HTMLElement>(target) : root.current;
    if (!el) return;
    wanted.current = null;
    el.focus();
    if (el instanceof HTMLInputElement) el.select();
  });
  return wanted;
}
const piece = (id: string) => `[data-plan-item="${CSS.escape(id)}"]`;

// One step of an arrow key. A door or window slides along its wall (R takes it to the next one); null = no step.
function moved<I extends PlanItem>(plan: Plan<I>, pieces: readonly PieceDef[], id: string, dx: number, dy: number) {
  const item = plan.items.find((i) => i.id === id);
  if (!item) return null;
  if (!pieces.find((d) => d.k === item.k)?.wall) return edit.moveItem(plan, id, item.x + dx, item.y + dy, pieces);
  const step = (item.r ?? 0) % 180 === 0 ? dx : dy;
  return step ? edit.slideItem(plan, id, step, pieces) : null;
}

// The end of a drag: one action for what was dragged.
function dropped<I extends PlanItem>(
  deps: ActionDeps<I>,
  take: (r: edit.PlanEdit<I>) => r is Plan<I>,
  choose: (next: Plan<I>, named?: boolean) => void,
  pull: LineActions['pull'],
) {
  const { plan, pieces, make } = deps;
  return ({ item, ok, isNew, out, end, to = 0, handle, at }: Drag<I>): void => {
    if (handle && at) {
      pull(handle, at[0], at[1]);
      return;
    }
    if (end) {
      if (ok) take(edit.stretchItem(plan, item.id, end, to, pieces));
      return;
    }
    if (isNew) {
      const def = pieces.find((d) => d.k === item.k);
      if (!def || out) return;
      const next = edit.addItem(plan, pieces, make, def.k, item, labelOf(def, deps.look));
      if (take(next)) choose(next, def.named);
      return;
    }
    if (ok) take(edit.moveItem(plan, item.id, item.x, item.y, pieces, item));
  };
}

/** The actions for `deps.selected`. */
export function useEditorActions<I extends PlanItem>(deps: ActionDeps<I>): EditorActions<I> {
  const { plan, pieces, make, selected, onChange, onSelect } = deps;
  const [note, setNote] = useState('');
  const wanted = useFocusLater(deps.root);
  // The new plan goes to the page, or the reason goes to the message line.
  const take = (r: edit.PlanEdit<I>): r is Plan<I> => {
    const ok = !edit.isPlanError(r);
    setNote(ok ? '' : r.error);
    if (ok && r !== plan) onChange(r);
    return ok;
  };
  const choose = (next: Plan<I>, named?: boolean) => {
    const id = next.items[next.items.length - 1].id;
    onSelect(id);
    wanted.current = named ? '[data-plan-field="label"]' : piece(id);
  };
  const withSelected = (run: (id: string) => void) => () => {
    if (selected) run(selected);
  };
  const lines = lineActions({ ...deps, take, wanted });
  return {
    ...lines,
    note,
    focus: (id) => {
      wanted.current = piece(id);
      onSelect(id);
    },
    add: (def) => {
      const next = edit.addItem(plan, pieces, make, def.k, undefined, labelOf(def, deps.look));
      if (take(next)) choose(next, def.named);
    },
    onDrop: dropped(deps, take, choose, lines.pull),
    drop: withSelected((id) => {
      const at = plan.items.findIndex((i) => i.id === id);
      const next = edit.dropItem(plan, id, pieces);
      if (!take(next)) return;
      // the next piece takes the focus, so that the keys stay inside the editor
      const near = next.items[Math.min(at, next.items.length - 1)];
      onSelect(near?.id ?? null);
      wanted.current = near ? piece(near.id) : '';
    }),
    turn: withSelected((id) => take(edit.turnItem(plan, id, pieces))),
    copy: withSelected((id) => {
      const next = edit.copyItem(plan, id, pieces, make);
      if (take(next)) choose(next);
    }),
    row: (n, dir, gap) =>
      withSelected((id) => {
        const r = edit.rowOf(plan, id, n, dir, gap, pieces, make);
        if (edit.isPlanError(r)) return setNote(r.error);
        onChange(r.plan);
        setNote(r.placed < n ? `Μπήκαν ${r.placed} από ${n}.` : '');
      })(),
    move: (dx, dy) =>
      withSelected((id) => {
        const next = moved(plan, pieces, id, dx, dy);
        if (next) take(next);
      })(),
    resize: (length, width) => !!selected && take(edit.resizeItem(plan, selected, length, width, pieces)),
    rename: (label) => {
      if (!label) return false;
      onChange({ ...plan, items: plan.items.map((i) => (i.id === selected ? { ...i, label } : i)) });
      return true;
    },
    size: (w, h) => take(edit.resizeRoom(plan, w, h, pieces)),
  };
}
