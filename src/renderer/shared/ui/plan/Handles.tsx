// The handles of a selected piece of a sketch: the points of a line and the corners of a loose box.
//
// Purpose: `LineHandles` = the line in blue, a small circle on the middle of every side and a square on every point.
//   `CornerHandles` = a square on each corner.
// Does NOT: handle a pointer (Stage.tsx) or a key (useEditorKeys.ts).
// Owner layer: renderer/shared/ui. Why: the sizes are px of the screen (the sketch is drawn 1 : 1), not cm of the plan.
// Covering test: test/plan-sketch.test.ts.
import type { Corner } from '../../../../core/plan/box';
import { midsOf, pointsOf } from '../../../../core/plan/lines';
import type { PlanItem } from '../../../../core/plan/types';
import { cx } from '../../lib/cx';
import { linePath } from './shapes';

// Side of a square handle, radius of a middle circle and of the place around it that takes the press (px).
const SQUARE = 12;
const MID = 5;
const MID_HIT = 9;

/** The line in blue with its points and middles; `point` = the chosen one. */
export function LineHandles({ item, S, point }: { item: PlanItem; S: number; point: number | null }) {
  return (
    <g className="fplan__handles">
      <path className="fplan__chosen" transform={`translate(${item.x * S} ${item.y * S})`} d={linePath(item, S)} />
      {midsOf(item).map(([x, y], side) => (
        // biome-ignore lint/a11y/useSemanticElements: an SVG cannot hold a <button>
        <g
          // biome-ignore lint/suspicious/noArrayIndexKey: a side is its index
          key={side}
          className="fplan__mid"
          data-plan-mid={side}
          role="button"
          tabIndex={0}
          aria-label="Νέο σημείο"
        >
          <circle className="fplan__hit" cx={x * S} cy={y * S} r={MID_HIT} />
          <circle className="fplan__midring" cx={x * S} cy={y * S} r={MID} />
        </g>
      ))}
      {pointsOf(item).map(([x, y], i) => (
        // biome-ignore lint/a11y/useSemanticElements: an SVG cannot hold a <button>
        <rect
          // biome-ignore lint/suspicious/noArrayIndexKey: a point is its index
          key={i}
          className={cx('fplan__point', point === i && 'is-chosen')}
          data-plan-point={i}
          role="button"
          tabIndex={0}
          aria-label={`Σημείο ${i + 1}`}
          aria-pressed={point === i}
          x={x * S - SQUARE / 2}
          y={y * S - SQUARE / 2}
          width={SQUARE}
          height={SQUARE}
        />
      ))}
    </g>
  );
}

const CORNERS: [Corner, 0 | 1, 0 | 1, string][] = [
  ['nw', 0, 0, 'πάνω αριστερά'],
  ['ne', 1, 0, 'πάνω δεξιά'],
  ['se', 1, 1, 'κάτω δεξιά'],
  ['sw', 0, 1, 'κάτω αριστερά'],
];

/** The four corners of a loose box piece. */
export function CornerHandles({ item, S }: { item: PlanItem; S: number }) {
  return (
    <g className="fplan__handles">
      {CORNERS.map(([corner, right, low, where]) => (
        // biome-ignore lint/a11y/useSemanticElements: an SVG cannot hold a <button>
        <rect
          key={corner}
          className={cx('fplan__point', `fplan__point--${corner}`)}
          data-plan-corner={corner}
          role="button"
          tabIndex={0}
          aria-label={`Γωνία ${where}`}
          x={(item.x + right * item.w) * S - SQUARE / 2}
          y={(item.y + low * item.h) * S - SQUARE / 2}
          width={SQUARE}
          height={SQUARE}
        />
      ))}
    </g>
  );
}
