// The frame of the selected or dragged piece and the free distances around it.
//
// Purpose: `Marks` = blue frame (red when the place is taken) with the cm to the nearest thing on each side. `Ends` =
//   the two handles of a selected inner wall.
// Does NOT: compute the distances (core/plan/geometry.ts `gaps`) or handle a pointer.
// Owner layer: renderer/shared/ui. Covering test: test/plan-editor.test.ts.
import type { Gaps } from '../../../../core/plan/geometry';
import type { PlanItem } from '../../../../core/plan/types';
import { cx } from '../../lib/cx';

// A distance shorter than this on the screen has no room for its number (px).
const MIN_PX = 14;

interface Dim {
  side: string;
  cm: number;
  line: [number, number, number, number];
  text: [number, number];
}

function dimsOf(i: PlanItem, g: Gaps, S: number): Dim[] {
  const x = i.x * S;
  const y = i.y * S;
  const r = (i.x + i.w) * S;
  const b = (i.y + i.h) * S;
  const mx = (x + r) / 2;
  const my = (y + b) / 2;
  return [
    { side: 'left', cm: g.left, line: [x - g.left * S, my, x, my], text: [x - (g.left * S) / 2, my - 4] },
    { side: 'right', cm: g.right, line: [r, my, r + g.right * S, my], text: [r + (g.right * S) / 2, my - 4] },
    { side: 'top', cm: g.top, line: [mx, y - g.top * S, mx, y], text: [mx + 14, y - (g.top * S) / 2 + 4] },
    { side: 'bottom', cm: g.bottom, line: [mx, b, mx, b + g.bottom * S], text: [mx + 14, b + (g.bottom * S) / 2 + 4] },
  ];
}

/** Props of `Marks`. */
export interface MarksProps {
  item: PlanItem;
  S: number;
  /** Missing for a wall piece. */
  gaps?: Gaps;
  bad?: boolean;
}

/** The handles of an inner wall; a pointer on one stretches the wall (keyboard: the field «Μήκος»). */
export function Ends({ item, S }: { item: PlanItem; S: number }) {
  const across = (item.r ?? 0) % 180 === 0;
  const mx = (item.x + item.w / 2) * S;
  const my = (item.y + item.h / 2) * S;
  const at = across
    ? { start: [item.x * S, my], end: [(item.x + item.w) * S, my] }
    : { start: [mx, item.y * S], end: [mx, (item.y + item.h) * S] };
  return (
    <>
      {(['start', 'end'] as const).map((end) => (
        <circle
          key={end}
          className={cx('fplan__end', across ? 'fplan__end--x' : 'fplan__end--y')}
          data-plan-end={end}
          cx={at[end][0]}
          cy={at[end][1]}
          r={7}
        />
      ))}
    </>
  );
}

// Radius of the ring of a round piece (px of the screen: its mark does not scale).
const RING = 12;

/** The mark of a selected round piece: a ring, with no frame and no corners. */
export function Ring({ item, S, bad }: Pick<MarksProps, 'item' | 'S' | 'bad'>) {
  return (
    // biome-ignore lint/a11y/noAriaHiddenOnFocusable: a g with no tabIndex cannot take the focus
    <g className={cx('fplan__marks', bad && 'is-bad')} aria-hidden="true">
      <circle className="fplan__ring" cx={(item.x + item.w / 2) * S} cy={(item.y + item.h / 2) * S} r={RING} />
    </g>
  );
}

/** Frame and distances, over the plan. */
export function Marks({ item, S, gaps, bad }: MarksProps) {
  return (
    // biome-ignore lint/a11y/noAriaHiddenOnFocusable: a g with no tabIndex cannot take the focus
    <g className={cx('fplan__marks', bad && 'is-bad')} aria-hidden="true">
      <rect
        className="fplan__frame"
        x={item.x * S - 1.5}
        y={item.y * S - 1.5}
        width={item.w * S + 3}
        height={item.h * S + 3}
      />
      {gaps &&
        !bad &&
        dimsOf(item, gaps, S)
          .filter((d) => d.cm * S >= MIN_PX)
          .map((d) => (
            <g key={d.side}>
              <line className="fplan__dim" x1={d.line[0]} y1={d.line[1]} x2={d.line[2]} y2={d.line[3]} />
              <text className="fplan__cm" x={d.text[0]} y={d.text[1]}>
                {Math.round(d.cm)}
              </text>
            </g>
          ))}
    </g>
  );
}
