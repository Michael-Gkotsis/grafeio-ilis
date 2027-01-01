// The list of pieces at the left of the editor.
//
// Purpose: `Palette`: press a piece to put it at the first free place, or drag it into the room.
// Does NOT: add anything itself (the caller).
// Owner layer: renderer/shared/ui. Covering test: test/plan-editor.test.ts.
import { useRef, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import type { PieceDef, PlanItem } from '../../../../core/plan/types';
import { lookFor, PieceShape, type PlanLook, type RenderItem } from './shapes';

const ICON = { w: 38, h: 28 };

/** The small picture of a kind: the same shape as in the room, without text. */
function PieceIcon<I extends PlanItem>({
  def,
  look,
  renderItem,
}: {
  def: PieceDef;
  look: PlanLook;
  renderItem?: RenderItem<I>;
}) {
  const S = Math.min((ICON.w - 4) / def.w, (ICON.h - 6) / def.h, look === 'door' ? 20 / def.w : 1);
  const item = {
    id: '',
    k: def.k,
    x: 0,
    y: 0,
    w: def.w,
    h: look === 'win' ? 10 : def.h,
    ...(look === 'door' ? { r: 180 } : {}),
    // why: a line shows as one slanted stroke
    ...(def.line
      ? {
          pts: [
            [0, def.h],
            [def.w, 0],
          ],
        }
      : {}),
  } as I;
  const h = look === 'door' ? -def.w * S : item.h * S;
  return (
    <svg className="fplan fplan--mini planed__icon" width={ICON.w} height={ICON.h} aria-hidden="true">
      <g transform={`translate(${(ICON.w - def.w * S) / 2} ${(ICON.h - h) / 2})`}>
        <PieceShape item={item} S={S} look={look} renderItem={renderItem} mini />
      </g>
    </svg>
  );
}

/** Props of `Palette`. */
export interface PaletteProps<I extends PlanItem> {
  pieces: readonly PieceDef[];
  look?: Readonly<Record<string, PlanLook>>;
  /** The page's own picture of a kind, in place of the tool's. */
  icon?: (def: PieceDef) => ReactNode;
  renderItem?: RenderItem<I>;
  /** A press: put one at the first free place. */
  onAdd: (def: PieceDef) => void;
  /** The pointer went down: a drag may start. */
  onDown: (e: PointerEvent, def: PieceDef) => void;
  /** True when that drag moved, so the click after it is not a press. */
  wasDrag: () => boolean;
}

/** The pieces as buttons. */
export function Palette<I extends PlanItem>(p: PaletteProps<I>) {
  const pointer = useRef(false);
  const click = (e: MouseEvent, def: PieceDef) => {
    // detail 0 = Enter or space: never the end of a drag
    const dragged = e.detail > 0 && pointer.current && p.wasDrag();
    pointer.current = false;
    if (!dragged) p.onAdd(def);
  };
  return (
    // biome-ignore lint/a11y/useSemanticElements: a plain named group, no form
    <div className="planed__palette" role="group" aria-label="Κομμάτια">
      {p.pieces.map((def) => (
        <button
          key={def.k}
          type="button"
          className="planed__piece"
          onPointerDown={(e) => {
            pointer.current = true;
            p.onDown(e, def);
          }}
          onClick={(e) => click(e, def)}
        >
          {p.icon?.(def) ?? <PieceIcon def={def} look={lookFor(p.look, def.k)} renderItem={p.renderItem} />}
          <span>{def.name}</span>
        </button>
      ))}
    </div>
  );
}
