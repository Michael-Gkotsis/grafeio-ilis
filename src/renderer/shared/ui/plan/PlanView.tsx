// One floor plan as one SVG: floor, grid, metre rulers, pieces, walls, and what the caller lays over it.
//
// Purpose: `PlanView` shows a plan on a screen, in a small card or on paper.
// Does NOT: measure anything or keep state (it renders with `renderToStaticMarkup`), move pieces (PlanEditor.tsx), or
//   know what a piece means: the inside of an own piece comes from `renderItem`.
// Owner layer: renderer/shared/ui. Why: the screen, the editor and the print use one drawing.
// Covering test: test/plan-editor.test.ts.
import { memo, type KeyboardEvent, type MouseEvent, type ReactNode, type Ref } from 'react';
import { hostOf, isLoose } from '../../../../core/plan/geometry';
import { drawOrder } from '../../../../core/plan/loose';
import type { PieceDef, Plan, PlanItem } from '../../../../core/plan/types';
import { cx } from '../../lib/cx';
import { lookFor, PieceShape, type PlanLook, type RenderItem } from './shapes';

/** Room around the floor for the walls, and for the metre numbers (px). */
export const PAD = 8;
export const PAD_RULER = { left: 24, top: 22 };
const GRID = 50;

/** Props of `PlanView`. */
export interface PlanViewProps<I extends PlanItem> {
  plan: Plan<I>;
  /** px for one cm (default 0.5). With `fit` it only sets the size of text against the room. */
  scale?: number;
  /** The SVG takes the size of its box and keeps the shape of the room. */
  fit?: boolean;
  /** The inside of a piece of look 'own', in px from its top left corner. Keep the function stable. */
  renderItem?: RenderItem<I>;
  /** Kind → how it is drawn. A kind that is not here is a plain box. */
  look?: Readonly<Record<string, PlanLook>>;
  grid?: boolean;
  rulers?: boolean;
  /** A small picture: thin walls, no names. */
  mini?: boolean;
  /** A sketch: a plain ground with a thin edge, no grid, no rulers, no walls of a room. */
  sketch?: boolean;
  /** The list of pieces of the page: with it, loose pieces lie over the others, by their layer. */
  pieces?: readonly PieceDef[];
  selected?: string | null;
  /** Extra SVG under the pieces, over the floor, in the same px; it takes no press. */
  under?: ReactNode;
  /** Extra SVG over the pieces and walls, in the same px (0,0 = the inner top left corner). */
  over?: ReactNode;
  /** Makes the pieces buttons: a click, Enter or space on a piece. */
  onItem?: (id: string, event: MouseEvent | KeyboardEvent) => void;
  /**
   * Places inside a piece are pressed on their own: the page's `renderItem` draws each as
   * `<g role="button" tabIndex={0} data-plan-place={i} aria-label={name}>` (Tab order = drawing order), and this gets the
   * piece and the place. A piece of look 'own' is then not a button itself; a press outside its places, and every other
   * piece, still goes to `onItem`.
   */
  onPlace?: (id: string, place: number, event: MouseEvent | KeyboardEvent) => void;
  /** With `onItem`: the pieces that are buttons (default: all). */
  pressable?: (item: I) => boolean;
  /** Name of a piece for assistive tech. Keep the function stable. */
  label?: (item: I) => string;
  /** The one piece that Tab reaches (the editor). With it, every piece can take the focus. */
  tabId?: string | null;
  svgRef?: Ref<SVGSVGElement>;
}

interface PieceProps<I extends PlanItem> {
  item: I;
  S: number;
  look: PlanLook;
  renderItem?: RenderItem<I>;
  mini?: boolean;
  inner?: boolean;
  selected: boolean;
  name?: string;
  tab?: number;
}

function PieceBase<I extends PlanItem>(p: PieceProps<I>) {
  const { item, S, look, renderItem, mini, inner, selected, name, tab } = p;
  return (
    <g
      className={cx('fplan__piece', selected && 'is-selected')}
      transform={`translate(${item.x * S} ${item.y * S})`}
      data-plan-item={item.id}
      tabIndex={tab}
      role={tab === undefined ? undefined : 'group'}
      aria-label={name}
    >
      <PieceShape item={item} S={S} look={look} renderItem={renderItem} mini={mini} inner={inner} />
    </g>
  );
}
// why: during a drag only the moving piece has a new object, so only it draws again.
const Piece = memo(PieceBase) as typeof PieceBase;

// Lines every 50 cm; a full metre is darker.
function Grid({ w, h, S }: { w: number; h: number; S: number }) {
  const path = (metre: boolean) =>
    [
      ...steps(w)
        .filter((x) => (x % 100 === 0) === metre)
        .map((x) => `M${x * S} 0V${h * S}`),
      ...steps(h)
        .filter((y) => (y % 100 === 0) === metre)
        .map((y) => `M0 ${y * S}H${w * S}`),
    ].join('');
  return (
    <>
      <path className="fplan__grid" d={path(false)} />
      <path className="fplan__grid fplan__grid--m" d={path(true)} />
    </>
  );
}
const steps = (length: number) => Array.from({ length: Math.ceil(length / GRID) - 1 }, (_, i) => (i + 1) * GRID);

// The metre numbers above and at the left; every second one when they would touch.
function Rulers({ w, h, S }: { w: number; h: number; S: number }) {
  const every = S * 100 < 24 ? 2 : 1;
  const marks = (length: number) =>
    Array.from({ length: Math.floor(length / 100) + 1 }, (_, i) => i).filter((m) => m % every === 0);
  return (
    // biome-ignore lint/a11y/noAriaHiddenOnFocusable: a g with no tabIndex cannot take the focus
    <g className="fplan__ruler" aria-hidden="true">
      {marks(w).map((m) => (
        <text key={'x' + m} x={m * 100 * S} y={-10}>
          {m}
        </text>
      ))}
      {marks(h)
        .slice(1)
        .map((m) => (
          <text key={'y' + m} x={-15} y={m * 100 * S + 4}>
            {m}
          </text>
        ))}
    </g>
  );
}

// The pieces by layer, the lowest first; the loose ones of a sketch lie over the free ones.
function layersOf<I extends PlanItem>(items: readonly I[], defs: readonly PieceDef[], lookOf: (item: I) => PlanLook) {
  const fixed = items.filter((i) => !isLoose(defs, i.k));
  const looks = (...names: PlanLook[]) => fixed.filter((i) => names.includes(lookOf(i)));
  return {
    areas: looks('area'),
    free: fixed.filter((i) => !['door', 'win', 'area', 'wall'].includes(lookOf(i))),
    loose: drawOrder(
      items.filter((i) => isLoose(defs, i.k)),
      defs,
    ),
    inner: looks('wall'),
    doors: looks('door', 'win'),
  };
}

// A click or key on the drawing: on a place inside a piece, else on the piece.
function pressed(
  e: MouseEvent | KeyboardEvent,
  onItem: PlanViewProps<PlanItem>['onItem'],
  onPlace: PlanViewProps<PlanItem>['onPlace'],
) {
  const target = e.target as Element;
  const id = target.closest('[data-plan-item]')?.getAttribute('data-plan-item');
  if (!id) return;
  const place = onPlace && target.closest('[data-plan-place]')?.getAttribute('data-plan-place');
  if (place != null) {
    e.preventDefault();
    onPlace!(id, Number(place), e);
  } else if (onItem) {
    e.preventDefault();
    onItem(id, e);
  }
}

/** One plan. Walls are drawn outside the floor, so a piece at a wall is not covered. */
export function PlanView<I extends PlanItem>(p: PlanViewProps<I>) {
  const { plan, mini, sketch, onItem, onPlace } = p;
  const rulers = p.rulers && !sketch;
  const S = p.scale ?? 0.5;
  const W = plan.w * S;
  const H = plan.h * S;
  const left = rulers ? PAD_RULER.left : PAD;
  const top = rulers ? PAD_RULER.top : PAD;
  const size = { w: W + left + PAD, h: H + top + PAD };
  const lookOf = (item: I): PlanLook => lookFor(p.look, item.k);
  const tabOf = (item: I): number | undefined => {
    if (p.tabId !== undefined) return p.tabId === item.id ? 0 : -1;
    // why: with places the stops of Tab are the places, not the piece around them
    if (p.pressable && !p.pressable(item)) return undefined;
    return onItem && !(onPlace && lookOf(item) === 'own') ? 0 : undefined;
  };
  // why the layers: areas lie under all; wall pieces go after the walls, outer and inner: a door cuts them
  const inWall = (i: I) => lookOf(i) === 'door' || lookOf(i) === 'win';
  const { areas, free, loose, inner, doors } = layersOf(plan.items, p.pieces ?? [], lookOf);
  const piece = (item: I) => (
    <Piece
      key={item.id}
      item={item}
      S={S}
      look={lookOf(item)}
      renderItem={p.renderItem}
      mini={mini}
      inner={inWall(item) && !!hostOf(plan, item, inner)}
      selected={p.selected === item.id}
      name={p.label?.(item)}
      tab={tabOf(item)}
    />
  );
  const act = (e: MouseEvent | KeyboardEvent) => pressed(e, onItem, onPlace);
  const press = !!onItem || !!onPlace;
  const wall = mini ? 3 : 6;
  return (
    // biome-ignore lint/a11y/useSemanticElements: an SVG cannot be a <fieldset>
    <svg
      ref={p.svgRef}
      className={cx('fplan', mini && 'fplan--mini', p.fit && 'fplan--fit', press && 'fplan--press')}
      viewBox={`${-left} ${-top} ${size.w} ${size.h}`}
      width={p.fit ? '100%' : size.w}
      height={p.fit ? '100%' : size.h}
      role="group"
      aria-label={plan.name || 'Κάτοψη'}
      onClick={press ? act : undefined}
      onKeyDown={press ? (e) => (e.key === 'Enter' || e.key === ' ' ? act(e) : undefined) : undefined}
    >
      <rect className={cx('fplan__floor', sketch && 'fplan__floor--sketch')} width={W} height={H} />
      {p.grid && !sketch && <Grid w={plan.w} h={plan.h} S={S} />}
      {rulers && <Rulers w={plan.w} h={plan.h} S={S} />}
      {p.under && <g className="fplan__under">{p.under}</g>}
      {areas.map(piece)}
      {free.map(piece)}
      {loose.map(piece)}
      {!sketch && (
        <rect
          className="fplan__wall"
          x={-wall / 2}
          y={-wall / 2}
          width={W + wall}
          height={H + wall}
          strokeWidth={wall}
        />
      )}
      {inner.map(piece)}
      {doors.map(piece)}
      {p.over}
    </svg>
  );
}
