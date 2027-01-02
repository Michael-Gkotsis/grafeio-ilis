// The SVG of one piece that the tool draws itself: door, window, inner wall, area, plain box, line; and the empty frame
// of an own piece. `lookFor` says which of them a kind is.
//
// Purpose: `PieceShape` draws a piece at its own 0,0 in px (`S` = px for one cm).
// Does NOT: place it in the room (PlanView.tsx) or draw the inside of an own piece (the page's `renderItem`).
// Owner layer: renderer/shared/ui. Why: the room and the list of pieces draw the same shapes.
// Covering test: test/plan-editor.test.ts, test/plan-sketch.test.ts.
import type { ReactNode } from 'react';
import { PART_KIND } from '../../../../core/plan/geometry';
import type { PlanItem } from '../../../../core/plan/types';

/** How the tool draws a kind of piece. 'own' = the page draws the inside; a kind with no look is a 'box'. */
export type PlanLook = 'door' | 'win' | 'wall' | 'area' | 'box' | 'own';

/** The look of kind `k`. The inner wall is a wall in every list, whatever the page's map says. */
export const lookFor = (look: Readonly<Record<string, PlanLook>> | undefined, k: string): PlanLook =>
  k === PART_KIND ? 'wall' : (look?.[k] ?? 'box');

/** The inside of an own piece, in px from its top left corner. */
export type RenderItem<I extends PlanItem = PlanItem> = (item: I, S: number) => ReactNode;

// A door: a gap in the wall, the open leaf and its arc. Drawn for the bottom wall and turned for the others.
// why `inner`: an outer wall is drawn outside the piece, an inner wall is under it.
function Door({ item, S, inner }: { item: PlanItem; S: number; inner?: boolean }) {
  const wall = item.r ?? 0;
  const across = wall % 180 === 0;
  const len = (across ? item.w : item.h) * S;
  const depth = (across ? item.h : item.w) * S;
  const w = item.w * S;
  const h = item.h * S;
  const face = inner ? 0 : depth;
  return (
    <g transform={`translate(${w / 2} ${h / 2}) rotate(${wall - 180}) translate(${-len / 2} ${-depth / 2})`}>
      <rect className="fplan__gap" x={0} y={face - 0.5} width={len} height={inner ? depth + 1 : 7} />
      <path className="fplan__leaf" d={`M0 ${face} v${-len} A${len} ${len} 0 0 1 ${len} ${face}`} />
    </g>
  );
}

// A window: a blue line in the wall.
function Win({ item, S, inner }: { item: PlanItem; S: number; inner?: boolean }) {
  const wall = item.r ?? 0;
  const w = item.w * S;
  const h = item.h * S;
  const at = inner ? ((wall % 180 === 0 ? h : w) - 6) / 2 : { 0: -6, 90: w, 180: h, 270: -6 }[wall];
  return wall % 180 === 0 ? (
    <rect className="fplan__win" x={0} y={at} width={w} height={6} />
  ) : (
    <rect className="fplan__win" x={at} y={0} width={6} height={h} />
  );
}

// The smallest width of the place where a press takes an inner wall (px), and of the wall in a small picture.
const HIT = 12;
const MINI_WALL = 3;

// An inner wall: the colour of the outer wall, and a wider invisible strip to press on.
function Wall({ item, S, mini }: { item: PlanItem; S: number; mini?: boolean }) {
  const across = (item.r ?? 0) % 180 === 0;
  const w = item.w * S;
  const h = item.h * S;
  const strip = (thick: number) =>
    across
      ? { x: 0, y: (h - thick) / 2, width: w, height: thick }
      : { x: (w - thick) / 2, y: 0, width: thick, height: h };
  const thin = across ? h : w;
  return (
    <>
      <rect className="fplan__part" {...(mini ? strip(Math.max(thin, MINI_WALL)) : { width: w, height: h })} />
      {!mini && thin < HIT && <rect className="fplan__hit" {...strip(HIT)} />}
    </>
  );
}

// An area: a dashed frame with its name at the top left. The empty inside takes a press.
function Area({ item, S, mini }: { item: PlanItem; S: number; mini?: boolean }) {
  const w = item.w * S;
  const h = item.h * S;
  return (
    <>
      <rect className="fplan__area" width={w} height={h} />
      {!mini && item.label && w >= 40 && h >= 20 && (
        <text className="fplan__name" x={12} y={16}>
          {item.label}
        </text>
      )}
    </>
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

/** The SVG path of a line, in px from its top left corner; '' for a piece that is no line. */
export function linePath(item: PlanItem, S: number): string {
  const d = (item.pts ?? []).map(([x, y], i) => `${i ? 'L' : 'M'}${x * S} ${y * S}`).join('');
  return d && item.closed ? `${d}Z` : d;
}

// The width of the invisible stroke that takes a press on a line (px).
const LINE_HIT = 14;

// A line: the look of the page (or a plain stroke), and over it the only part that takes a press.
function Line<I extends PlanItem>({ item, S, renderItem, mini }: PieceShapeProps<I>) {
  const d = linePath(item, S);
  return (
    <>
      <g className="fplan__look">{renderItem ? renderItem(item, S) : <path className="fplan__line" d={d} />}</g>
      {!mini && <path className="fplan__stroke" d={d} fill="none" stroke="transparent" strokeWidth={LINE_HIT} />}
    </>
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
  /** A door or window on an inner wall. */
  inner?: boolean;
}

/** One piece at 0,0. */
export function PieceShape<I extends PlanItem>(p: PieceShapeProps<I>) {
  const { item, S, look, renderItem, mini, inner } = p;
  if (item.pts) return <Line {...p} />;
  if (look === 'door') return <Door item={item} S={S} inner={inner} />;
  if (look === 'win') return <Win item={item} S={S} inner={inner} />;
  if (look === 'wall') return <Wall item={item} S={S} mini={mini} />;
  if (look === 'area') return <Area item={item} S={S} mini={mini} />;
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
