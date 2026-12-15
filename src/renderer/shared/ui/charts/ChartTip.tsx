// The tooltip bubble of a chart.
// Purpose: draws the `TipState` of `useMarks`: a title and rows, each with a swatch in its series colour.
// Does NOT: decide when it shows (useChartTip.ts) or hold any colour (ChartFrame.css).
// Owner layer: renderer/shared/ui/charts. Why: one small bubble for every chart; `pointer-events: none` so it never
//   steals the hover from the mark under it.
// Covering test: test/charts-render.test.tsx.
import type { CSSProperties } from 'react';
import { cx } from '../../lib/cx';
import { slotClass } from './model/series';
import type { TipState } from './useChartTip';

/** The bubble; renders nothing when `tip` is null. Position through the CSS variables `--tx` and `--ty`. */
export function ChartTip({ tip }: { tip: TipState | null }) {
  if (!tip) return null;
  const at = { '--tx': `${Math.round(tip.x)}px`, '--ty': `${Math.round(tip.y)}px` } as CSSProperties;
  return (
    <div className={cx('chart__tip', tip.flip && 'chart__tip--left')} style={at} role="tooltip">
      <strong className="chart__tip-title">{tip.title}</strong>
      {tip.rows?.map((r) => (
        <div key={r.text} className="chart__tip-row">
          {r.slot && <i className={cx('chart__swatch', slotClass(r.slot))} />}
          {r.text}
        </div>
      ))}
    </div>
  );
}
