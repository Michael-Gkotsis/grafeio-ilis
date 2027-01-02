// How each kind of piece of the sketch of the camp looks.
//
// Purpose: `campRender({ names, plan })` = the inside of a piece for the drawing tool and `PlanView`; `screenNames` =
//   where the names of the buildings stand; `CAMP_LOOK` = every
//   kind is drawn by the page; `campIcon` = the picture of a kind in the list of pieces.
// Does NOT: move or hit-test pieces (shared/ui/plan) or say who is at a place (ui/CampDay.tsx).
// Owner layer: renderer/widgets/camp. Why: the editor, the day view and the paper of step 4 draw one picture.
// Covering test: test/camp-screen.test.ts.
import type { ReactNode } from 'react';
import { boxNames, type NameAt, type NameRule } from '../../../../core/camp/boxNames';
import { MARK_R, type Box } from '../../../../core/camp/labels';
import { CAMP_PIECES, CAMP_SIZE, isPlace, PLACE, spotOf } from '../../../../core/camp/pieces';
import type { CampItem } from '../../../../core/camp/types';
import { withPoints, type Point } from '../../../../core/plan/lines';
import { linePath, type PlanLook, type RenderItem } from '../../../shared/ui/plan';
import { widthOf } from './measure';
import type { PieceDef, Plan } from '../../../../core/plan/types';

/** Every kind of the sketch is drawn here. */
export const CAMP_LOOK: Readonly<Record<string, PlanLook>> = Object.fromEntries(
  CAMP_PIECES.map((def) => [def.k, 'own']),
);

// Sizes in px: the drawing scales, the words and the marks do not.
const TICK_STEP = 18;
const TICK = 4;

/** The px the letter size of the user («Εμφάνιση») adds to every font size (`--ls`, app/styles/base.css). */
export const letters = (): number =>
  typeof document === 'undefined'
    ? 0
    : Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ls')) || 0;

// Font sizes of a name in a box (camp.css), the largest first.
const NAME_SIZES = [12, 11, 10];
const NAME_WEIGHT = 400;
const SPOT_WEIGHT = 600;

/** Buildings and areas: their name stands in them or beside them. */
export const isArea = (item: CampItem): boolean => item.k === 'building' || item.k === 'yard';

const nameRule = (add: number): NameRule => ({
  sizes: NAME_SIZES,
  width: (text, size) => widthOf(text, size + add, NAME_WEIGHT),
  line: (size) => (size + add) * 1.15,
  pad: 4,
  // why more free space in a turned name: the mark of a place often stands on the short edge and would cover a letter
  padTurned: 18,
});

// The card of the name of a place or route beside its mark; at the left when the mark is near the right edge.
function cardOf(item: CampItem, S: number): Box {
  const spot = spotOf(item);
  const w = Math.ceil(widthOf(item.label ?? '', 12 + letters(), SPOT_WEIGHT)) + 14;
  const left = spot.x > CAMP_SIZE.w * 0.75;
  return { x: left ? spot.x * S - 12 - w : spot.x * S + 12, y: spot.y * S - 10, w, h: 20 };
}

/**
 * The names of the buildings and areas of a plan in sketch px (core/camp/boxNames).
 * @param cards the names of the places show beside their marks, so a name outside its box keeps clear of them
 */
export function screenNames(plan: Plan<CampItem>, S: number, cards: boolean): Record<string, NameAt> {
  const places = plan.items.filter(isPlace);
  const marks = places.map((i) => {
    const spot = spotOf(i);
    return { x: spot.x * S - MARK_R, y: spot.y * S - MARK_R, w: 2 * MARK_R, h: 2 * MARK_R };
  });
  const boxes = plan.items.filter(isArea).map((i) => ({
    id: i.id,
    text: i.label ?? '',
    box: { x: i.x * S, y: i.y * S, w: i.w * S, h: i.h * S },
  }));
  const avoid = cards ? [...marks, ...places.filter((i) => i.label).map((i) => cardOf(i, S))] : marks;
  return boxNames(boxes, avoid, { w: plan.w * S, h: plan.h * S }, nameRule(letters()));
}

// The name of a building or area, in the piece's own px.
function BoxName({ name, left, top }: { name: NameAt; left: number; top: number }) {
  const step = name.turned ? name.w / name.lines.length : name.h / name.lines.length;
  const move = `translate(${name.x - left} ${name.y - top})`;
  return (
    <g transform={name.turned ? `${move} rotate(-90)` : move}>
      {name.lines.map((line, i) => (
        <text
          key={i ? 'second' : 'first'}
          className={`camp__boxname camp__boxname--${name.size}${name.outside ? ' camp__boxname--out' : ''}`}
          y={(i - (name.lines.length - 1) / 2) * step}
          dominantBaseline="central"
        >
          {line}
        </text>
      ))}
    </g>
  );
}

// Short crosses on a line at equal distance.
function ticks(item: CampItem, S: number): string {
  const pts = (item.pts ?? []).map(([x, y]): Point => [x * S, y * S]);
  const ends = item.closed ? [...pts.slice(1), pts[0]!] : pts.slice(1);
  return ends
    .map((to, i) => {
      const from = pts[i]!;
      const dx = to[0] - from[0];
      const dy = to[1] - from[1];
      const len = Math.hypot(dx, dy);
      const n = Math.floor(len / TICK_STEP);
      return Array.from({ length: n }, (_, k) => {
        const at = (k + 0.5) / n;
        const x = from[0] + dx * at;
        const y = from[1] + dy * at;
        const ox = (-dy / len) * TICK;
        const oy = (dx / len) * TICK;
        return `M${x - ox} ${y - oy}L${x + ox} ${y + oy}`;
      }).join('');
    })
    .join('');
}

// Circles by the size of the box; the same picture each time.
const CROWNS: readonly (readonly [number, number, number])[] = [
  [0.3, 0.34, 0.3],
  [0.62, 0.55, 0.36],
  [0.8, 0.26, 0.2],
  [0.24, 0.72, 0.22],
];

function Trees({ w, h }: { w: number; h: number }) {
  const r = Math.min(w, h);
  return (
    <>
      <rect className="camp__hit" width={w} height={h} />
      {CROWNS.map(([x, y, size]) => (
        <circle key={x} className="camp__tree" cx={x * w} cy={y * h} r={size * r} />
      ))}
    </>
  );
}

// A gap in the fence with two posts.
function Gate({ w, h }: { w: number; h: number }) {
  const mid = h / 2;
  return (
    <>
      <rect className="camp__gap" y={mid - 5} width={w} height={10} />
      <rect className="camp__hit" width={w} height={h} />
      <path
        className="camp__post"
        d={`M0 ${mid - 8}V${mid + 8}M0 ${mid}H6M${w} ${mid - 8}V${mid + 8}M${w} ${mid}H${w - 6}`}
      />
    </>
  );
}

function North({ w, h }: { w: number; h: number }) {
  return (
    <>
      <rect className="camp__hit" width={w} height={h} />
      <path className="camp__north" d={`M${w / 2} 0L${w * 0.82} ${h}L${w / 2} ${h * 0.72}L${w * 0.18} ${h}Z`} />
    </>
  );
}

// The name of a place or route beside its mark, on a small card; at the left when the mark is near the right edge.
function SpotName({ text, card }: { text: string; card: Box }) {
  const { x, y, w } = card;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect className="camp__card" width={w} height={20} rx={3} />
      <text className="camp__spotname" x={w / 2} y={10} dominantBaseline="central">
        {text}
      </text>
    </g>
  );
}

function Mark({ item, S, names }: { item: CampItem; S: number; names: boolean }) {
  const spot = spotOf(item);
  const x = (spot.x - item.x) * S;
  const y = (spot.y - item.y) * S;
  const text = item.label ?? '';
  const card = cardOf(item, S);
  return (
    <>
      <circle className="camp__hit" cx={x} cy={y} r={13} />
      <circle className="camp__mark" cx={x} cy={y} r={7} />
      {names && text && <SpotName text={text} card={{ ...card, x: card.x - item.x * S, y: card.y - item.y * S }} />}
    </>
  );
}

function Road({ item, S }: { item: CampItem; S: number }) {
  const d = linePath(item, S);
  const width = Math.max(8, 55 * S);
  return (
    <>
      <path className="camp__road-edge" d={d} strokeWidth={width + 2} />
      <path className="camp__road" d={d} strokeWidth={width} />
    </>
  );
}

/** The land inside each closed fence, under everything else: the fence lies high, its fill must not. */
export const campLand = (plan: Plan<CampItem>, S: number): ReactNode =>
  plan.items
    .filter((i) => i.k === 'fence' && i.closed)
    .map((i) => (
      <path key={i.id} className="camp__land" transform={`translate(${i.x * S} ${i.y * S})`} d={linePath(i, S)} />
    ));

// What one piece looks like, from its own 0,0.
function draw(item: CampItem, S: number, names: boolean, name?: NameAt): ReactNode {
  const w = item.w * S;
  const h = item.h * S;
  switch (item.k) {
    case 'fence':
      return (
        <>
          <path className="camp__fence" d={linePath(item, S)} />
          <path className="camp__fence camp__fence--tick" d={ticks(item, S)} />
        </>
      );
    case 'road':
      return <Road item={item} S={S} />;
    case 'route':
      return (
        <>
          <path className="camp__route" d={linePath(item, S)} />
          <Mark item={item} S={S} names={names} />
        </>
      );
    case PLACE:
      return <Mark item={item} S={S} names={names} />;
    case 'building':
    case 'yard':
      return (
        <>
          <rect className={'camp__' + item.k} width={w} height={h} />
          {name && <BoxName name={name} left={item.x * S} top={item.y * S} />}
        </>
      );
    case 'trees':
      return <Trees w={w} h={h} />;
    case 'gate':
      return <Gate w={w} h={h} />;
    case 'north':
      return <North w={w} h={h} />;
    case 'text':
      return (
        <>
          <rect className="camp__hit" width={w} height={h} />
          <text className="camp__word" x={w / 2} y={h / 2} dominantBaseline="central">
            {item.label}
          </text>
        </>
      );
    default:
      return <rect className="camp__building" width={w} height={h} />;
  }
}

/**
 * The inside of a piece. `names` = the name of a place or route beside its mark. The names of buildings and areas
 * depend on the other pieces, so the caller keeps one function for each `plan` (the tool draws again only then).
 */
export const campRender =
  ({ names, plan }: { names: boolean; plan: Plan<CampItem> }): RenderItem<CampItem> =>
  (item, S) => {
    if (!isArea(item)) return draw(item, S, names);
    // why: a piece that is dragged or new is not in the plan as it stands now
    const others = plan.items.filter((i) => i.id !== item.id);
    return draw(item, S, names, screenNames({ ...plan, items: [...others, item] }, S, names)[item.id]);
  };

const ICON = { w: 38, h: 28 };

// The sample of a kind for the list of pieces, in px.
function sample(def: PieceDef): CampItem {
  const line = (points: Point[]) => withPoints<CampItem>({ id: '', k: def.k, x: 0, y: 0, w: 0, h: 0 }, points);
  if (def.k === 'fence')
    return line([
      [3, 22],
      [16, 8],
      [35, 12],
    ]);
  if (def.k === 'road')
    return line([
      [3, 20],
      [16, 12],
      [35, 9],
    ]);
  if (def.k === 'route')
    return line([
      [3, 22],
      [18, 8],
      [35, 16],
    ]);
  const box = { yard: [26, 18], building: [28, 18], trees: [32, 24], gate: [26, 14], north: [14, 22] }[def.k] ?? [
    24, 18,
  ];
  return { id: '', k: def.k, x: (ICON.w - box[0]!) / 2, y: (ICON.h - box[1]!) / 2, w: box[0]!, h: box[1]! };
}

/** The small picture of a kind: the same shape as on the sketch. */
export function campIcon(def: PieceDef): ReactNode {
  const item = sample(def);
  return (
    <svg className="fplan fplan--mini planed__icon" width={ICON.w} height={ICON.h} aria-hidden="true">
      {def.k === 'text' ? (
        <text className="camp__word" x={ICON.w / 2} y={ICON.h / 2} dominantBaseline="central">
          Αα
        </text>
      ) : (
        <g transform={`translate(${item.x} ${item.y})`}>{iconShape(item)}</g>
      )}
    </svg>
  );
}

// A road has its own narrow width here and a route has no mark: at this size they would hide the shape.
function iconShape(item: CampItem): ReactNode {
  if (item.k === 'route') return <path className="camp__route" d={linePath(item, 1)} />;
  if (item.k !== 'road') return draw(item, 1, false);
  return (
    <>
      <path className="camp__road-edge" d={linePath(item, 1)} strokeWidth={10} />
      <path className="camp__road" d={linePath(item, 1)} strokeWidth={8} />
    </>
  );
}
