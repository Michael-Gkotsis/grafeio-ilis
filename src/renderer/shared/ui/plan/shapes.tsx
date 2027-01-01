// The SVG of one piece that the tool draws itself: door, window, plain box; and the empty frame of an own piece.
//
// Purpose: `PieceShape` draws a piece at its own 0,0 in px (`S` = px for one cm).
// Does NOT: place it in the room (PlanView.tsx) or draw the inside of an own piece (the page's `renderItem`).
// Owner layer: renderer/shared/ui. Why: the room and the list of pieces draw the same shapes.
// Covering test: test/plan-editor.test.ts.
import type { ReactNode } from 'react';
import type { PlanItem } from '../../../../core/plan/types';

/** How the tool draws a kind of piece. 'own' = the page draws the inside; a kind with no look is a 'box'. */
export type PlanLook = 'door' | 'win' | 'box' | 'own';

/** The inside of an own piece, in px from its top left corner. */
export type RenderItem<I extends PlanItem = PlanItem> = (item: I, S: number) => ReactNode;

// A door: a gap in the wall, the open leaf and its arc. Drawn for the bottom wall and turned for the others.
function Door({ item, S }: { item: PlanItem; S: number }) {
  const wall = item.r ?? 0;
  const across = wall % 180 === 0;
  const len = (across ? item.w : item.h) * S;
  const depth = (across ? item.h : item.w) * S;
  const w = item.w * S;
  const h = item.h * S;
  return (
    <g transform={`translate(${w / 2} ${h / 2}) rotate(${wall - 180}) translate(${-len / 2} ${-depth / 2})`}>
      <rect className="fplan__gap" x={0} y={depth - 0.5} width={len} height={7} />
      <path className="fplan__leaf" d={`M0 ${depth} v${-len} A${len} ${len} 0 0 1 ${len} ${depth}`} />
    </g>
  );
}

// A window: a blue line in the wall.
function Win({ item, S }: { item: PlanItem; S: number }) {
  const wall = item.r ?? 0;
  const w = item.w * S;
  const h = item.h * S;
  const at = { 0: -6, 90: w, 180: h, 270: -6 }[wall];
  return wall % 180 === 0 ? (
    <rect className="fplan__win" x={0} y={at} width={w} height={6} />
  ) : (
    <rect className="fplan__win" x={at} y={0} width={6} height={h} />
  );
}

// The name of a plain piece, only when it fits in it (turned for a tall one).
function BoxName({ text, w, h }: { text: string; w: number; h: number }) {
  const need = text.length * 7 + 4;
  if (need <= w && h >= 12)
    return (
      <text className="fplan__txt" x={w / 2} y={h / 2} dominantBaseline="central">
        {text}
      </text>
    );
  if (need > h || w < 12) return null;
  return (
    <text className="fplan__txt" transform={`translate(${w / 2} ${h / 2}) rotate(-90)`} dominantBaseline="central">
      {text}
    </text>
  );
}

/** Props of `PieceShape`. */
export interface PieceShapeProps<I extends PlanItem> {
  item: I;
  /** px for one cm. */
  S: number;
  look: PlanLook;
  renderItem?: RenderItem<I>;
  /** Small picture: no text. */
  mini?: boolean;
}

/** One piece at 0,0. */
export function PieceShape<I extends PlanItem>({ item, S, look, renderItem, mini }: PieceShapeProps<I>) {
  if (look === 'door') return <Door item={item} S={S} />;
  if (look === 'win') return <Win item={item} S={S} />;
  const w = item.w * S;
  const h = item.h * S;
  if (look === 'own' && renderItem) return <>{renderItem(item, S)}</>;
  return (
    <>
      <rect className={look === 'own' ? 'fplan__own' : 'fplan__box'} width={w} height={h} />
      {!mini && item.label && <BoxName text={item.label} w={w} h={h} />}
    </>
  );
}
