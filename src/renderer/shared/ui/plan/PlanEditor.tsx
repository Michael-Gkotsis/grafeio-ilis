// The drawing tool: the pieces at the left, the room in the middle, the selected piece at the right.
//
// Purpose: `PlanEditor` = a controlled editor of one `Plan`. The page gives the list of pieces, how a piece looks
//   inside, its own part of the right column and the hook `make` for a new piece.
// Does NOT: save, undo by itself (`usePlanDraft` + `onUndo`), or know what a piece means (beds, weapon racks).
// Owner layer: renderer/shared/ui. Why: the θάλαμοι and the weapon racks draw with one tool.
// @decision Michael 1/1/2027: he draws the plan himself.
// Covering test: test/plan-editor.test.ts, test/plan-sketch.test.ts.
import { useCallback, useRef, type ReactNode } from 'react';
import type { MakeItem } from '../../../../core/plan/edit';
import { drawOrder } from '../../../../core/plan/loose';
import type { PieceDef, Plan, PlanItem } from '../../../../core/plan/types';
import { handleOf } from './grips';
import { useChosenPoint } from './lineActions';
import { pieceName } from './names';
import { Palette } from './Palette';
import { SidePanel } from './SidePanel';
import type { PlanLook, RenderItem } from './shapes';
import { Stage, type StageHandle } from './Stage';
import { useEditorActions } from './useEditorActions';
import { useEditorKeys } from './useEditorKeys';

/** Props of `PlanEditor`. */
export interface PlanEditorProps<I extends PlanItem> {
  plan: Plan<I>;
  /** One call for each action; a drag is one call, on the drop. */
  onChange: (plan: Plan<I>) => void;
  pieces: readonly PieceDef[];
  /** A new id for a new or copied piece, with the page's own fields reset. */
  make: MakeItem<I>;
  selected: string | null;
  onSelect: (id: string | null) => void;
  /** Ctrl+Z. */
  onUndo?: () => void;
  /** Kind → how it is drawn; a kind that is not here is a plain box with its name. */
  look?: Readonly<Record<string, PlanLook>>;
  /** The inside of an own piece. Keep the function stable (a drag then draws one piece). */
  renderItem?: RenderItem<I>;
  /** SVG under the pieces (`PlanView` `under`), for the plan as shown now, also during a drag. */
  under?: (plan: Plan<I>, S: number) => ReactNode;
  /** The name of a piece («Κουκέτα 3»). Keep it stable. Default: its list name and number. */
  label?: (item: I) => string;
  /** The page's part of the right column, under the common fields and buttons. */
  panel?: (item: I) => ReactNode;
  /** The page's fields above and below the size fields. */
  lead?: (item: I) => ReactNode;
  fields?: (item: I) => ReactNode;
  /** The label of the name field of a sketch piece (default «Όνομα»). */
  nameLabel?: (item: I) => string;
  /** The right column with nothing selected. */
  empty?: ReactNode;
  /** Right of the size fields («19 κρεβάτια · 16 φοριαμοί»). */
  summary?: ReactNode;
  /** The page's picture of a kind in the list. */
  icon?: (def: PieceDef) => ReactNode;
  /**
   * A sketch: a plain ground that always fits its box, no metres, grid, rulers or walls, no sizes or rows of copies in
   * the right column.
   */
  sketch?: boolean;
}

/** The three columns. Its height is `--planed-h` (default: the window less the top bar and a page title). */
export function PlanEditor<I extends PlanItem>(p: PlanEditorProps<I>) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<StageHandle<I>>(null);
  const { plan, pieces, selected, onSelect, label } = p;
  const nameOf = useCallback((i: I) => label?.(i) ?? pieceName(pieces, i), [label, pieces]);
  const [point, setPoint] = useChosenPoint(plan, selected);
  const actions = useEditorActions({ ...p, root, point, onPoint: setPoint });
  // Tab goes through the pieces in the order they are drawn
  const ordered = drawOrder(plan.items, pieces);
  const onKeyDown = useEditorKeys({ actions, items: ordered, selected, point, onSelect, onUndo: p.onUndo });
  const item = plan.items.find((i) => i.id === selected);
  const ghost = (def: PieceDef): I =>
    p.make({ id: '', k: def.k, x: 0, y: 0, w: def.w, h: def.h, label: def.name.replace(/…$/, '') } as PlanItem &
      Partial<I>);
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the keys of the pieces come up to here
    <div
      ref={root}
      className="planed"
      data-plan-root=""
      tabIndex={-1}
      onKeyDown={onKeyDown}
      onFocus={(e) => {
        const id = (e.target as Element).getAttribute('data-plan-item');
        const handle = handleOf(e.target as Element);
        if (id) onSelect(id);
        // why: the point with the focus is the chosen one
        if (id || handle) setPoint(handle?.t === 'point' ? handle.i : null);
      }}
    >
      <Palette
        pieces={pieces}
        look={p.look}
        icon={p.icon}
        renderItem={p.renderItem}
        onAdd={actions.add}
        onDown={(e, def) => stage.current?.start(e, { ...ghost(def), id: '' })}
        wasDrag={() => !!stage.current?.dragged()}
      />
      <Stage<I>
        ref={stage}
        plan={plan}
        defs={pieces}
        look={p.look}
        renderItem={p.renderItem}
        under={p.under}
        nameOf={nameOf}
        selected={selected}
        tabId={item?.id ?? ordered[0]?.id ?? null}
        summary={p.summary}
        note={actions.note}
        onSelect={onSelect}
        onDrop={actions.onDrop}
        onSize={actions.size}
        sketch={p.sketch}
        point={point}
        onPoint={setPoint}
      />
      <SidePanel
        item={item}
        defs={pieces}
        look={p.look}
        name={item ? nameOf(item) : ''}
        actions={actions}
        panel={p.panel}
        lead={p.lead}
        fields={p.fields}
        nameLabel={p.nameLabel}
        empty={p.empty}
        sketch={p.sketch}
        point={point}
      />
    </div>
  );
}
