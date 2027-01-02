// The sketch of the camp with a mark and a label on each duty place.
//
// Purpose: `PlanPicture`: the drawing fitted to its box, the places as buttons with a label placed by `placeLabels`.
// Does NOT: say what a label holds (model/dayWords.ts) or keep the selection.
// Owner layer: renderer/widgets/camp. Why: the sizes of marks and texts are screen px, whatever the size of the sketch.
// Covering test: test/camp-day-screen.test.ts.
import { useMemo, useRef, type KeyboardEvent } from 'react';
import { atHour, type PlaceDay, type PlaceState, type Span } from '../../../../../core/camp/day';
import type { NameAt } from '../../../../../core/camp/boxNames';
import { MARK_R, placeLabels, type Box, type LabelAt, type Mark } from '../../../../../core/camp/labels';
import { CAMP_PIECES, spotOf } from '../../../../../core/camp/pieces';
import type { CampPlan } from '../../../../../core/camp/types';
import { PlanView, useScale } from '../../../../shared/ui/plan';
import { labelOf, spokenOf } from '../../model/dayWords';
import { fitted, useFontsReady, widthOf } from '../measure';
import { CAMP_LOOK, campLand, campRender, letters, screenNames } from '../pieces';

// Font sizes (px) and weights of campDay.css.
const NAME_PX = 12;
const TEXT_PX = 13;
const NAME_WEIGHT = 400;
const TEXT_WEIGHT = 700;
const OFF_WEIGHT = 500;
const MAX_TEXT = 190;
const PAD_X = 7;

/** One place as it is drawn; all sizes in screen px. */
interface Pin {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  name: string;
  text: string;
  state: PlaceState;
  spoken: string;
}

function pinOf(place: PlaceDay, cut: Span | null, S: number, add: number): Pin {
  const label = labelOf(place, cut);
  const namePx = NAME_PX + add;
  const textPx = TEXT_PX + add;
  const weight = label.state === 'off' ? OFF_WEIGHT : TEXT_WEIGHT;
  const max = (MAX_TEXT * textPx) / TEXT_PX;
  const name = fitted(place.name, max, namePx, NAME_WEIGHT);
  const men = cut ? atHour(place, cut).rows.length : 0;
  // why: a name cut in the middle says nothing; with two men or more the label says how many
  const text =
    label.state === 'on' && men > 1 && widthOf(label.text, textPx, weight) > max
      ? `${men} άτομα`
      : fitted(label.text, max, textPx, weight);
  const spot = spotOf(place.item);
  return {
    id: place.item.id,
    x: spot.x * S,
    y: spot.y * S,
    w: Math.ceil(Math.max(widthOf(name, namePx, NAME_WEIGHT), widthOf(text, textPx, weight))) + 2 * PAD_X,
    h: Math.ceil((text ? namePx + textPx : namePx) * 1.25) + 5,
    name,
    text,
    state: label.state,
    spoken: spokenOf(place, label),
  };
}

// The places the names of the buildings take: a label should not cover one inside its box and never one outside it.
// The words of the sketch are not cut and stand where they are, so a label keeps off them too.
function namesOf(plan: CampPlan, S: number, add: number): { keep: Box[]; block: Box[] } {
  const names = Object.values(screenNames(plan, S, false));
  const box = (n: NameAt): Box => ({ x: n.x - n.w / 2, y: n.y - n.h / 2, w: n.w, h: n.h });
  const words = plan.items
    .filter((i) => i.k === 'text' && i.label)
    .map((i) => {
      const w = widthOf(i.label!, TEXT_PX + add, TEXT_WEIGHT);
      const h = (TEXT_PX + add) * 1.25;
      return { x: (i.x + i.w / 2) * S - w / 2, y: (i.y + i.h / 2) * S - h / 2, w, h };
    });
  return {
    keep: [...names.filter((n) => !n.outside).map(box), ...words],
    block: names.filter((n) => n.outside).map(box),
  };
}

export interface PlanPictureProps {
  plan: CampPlan;
  places: readonly PlaceDay[];
  /** null = the whole day. */
  cut: Span | null;
  selected: string | null;
  onPress: (id: string) => void;
}

export function PlanPicture({ plan, places, cut, selected, onPress }: PlanPictureProps) {
  const box = useRef<HTMLDivElement>(null);
  const S = useScale(box, plan.w, plan.h, true);
  const add = letters();
  const fonts = useFontsReady();
  const inside = useMemo(() => campRender({ names: false, plan }), [plan, add, fonts]);
  const pins = useMemo(() => places.map((p) => pinOf(p, cut, S, add)), [places, cut, S, add, fonts]);
  const at = useMemo(
    () => placeLabels({ marks: pins as Mark[], ...namesOf(plan, S, add), width: plan.w * S, height: plan.h * S }),
    [pins, plan, S, add],
  );
  return (
    <div className="campday__pic" ref={box}>
      <PlanView
        plan={plan}
        scale={S}
        fit
        sketch
        pieces={CAMP_PIECES}
        look={CAMP_LOOK}
        renderItem={inside}
        under={campLand(plan, S)}
        over={
          <g className="campday__over">
            {pins.map((pin) => {
              const line = at[pin.id]!.line;
              return (
                line && (
                  <line key={pin.id} className="campday__lead" x1={line[0]} y1={line[1]} x2={line[2]} y2={line[3]} />
                )
              );
            })}
            {pins.map((pin) => (
              <PinMark key={pin.id} pin={pin} at={at[pin.id]!} add={add} on={selected === pin.id} onPress={onPress} />
            ))}
          </g>
        }
      />
    </div>
  );
}

interface PinProps {
  pin: Pin;
  at: LabelAt;
  add: number;
  on: boolean;
  onPress: (id: string) => void;
}

function PinMark({ pin, at, add, on, onPress }: PinProps) {
  const keys = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    onPress(pin.id);
  };
  const first = at.y + NAME_PX + add + 3;
  return (
    // biome-ignore lint/a11y/useSemanticElements: an SVG group cannot be a <button>
    <g
      className={`campday__pl campday__pl--${pin.state}${on ? ' is-selected' : ''}`}
      role="button"
      tabIndex={0}
      aria-label={pin.spoken}
      aria-pressed={on}
      data-place={pin.id}
      onClick={() => onPress(pin.id)}
      onKeyDown={keys}
    >
      <circle className="campday__pin" cx={pin.x} cy={pin.y} r={MARK_R - 2} />
      <circle className="campday__hit" cx={pin.x} cy={pin.y} r={MARK_R + 4} />
      <rect className="campday__tag" x={at.x} y={at.y} width={pin.w} height={pin.h} rx="4" />
      <text className="campday__name" x={at.x + PAD_X} y={first}>
        {pin.name}
      </text>
      {pin.text && (
        <text className="campday__who" x={at.x + PAD_X} y={first + (TEXT_PX + add) * 1.25}>
          {pin.text}
        </text>
      )}
    </g>
  );
}
