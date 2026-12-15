// «Αλλαγή από τις …»: signed columns, the change of each day from the first day.
//
// Purpose: `DeltaBars` draws up and down columns around a zero line; the colour says better / worse by `good`
//   (`tone`), and the last column carries its number («−8»).
// Does NOT: use the chart kit (its columns start at 0 and never go down) or make the numbers (`sinceFirst`).
// Owner layer: renderer/pages/analyses. Why: the scale is symmetric (±the biggest move, a round number), and the zero line
//   is always drawn, so a small move never looks big.
// Covering test: test/analyses-home-screen.test.ts.
import type { MeasureDef } from '../../../../core/analytics/defs';
import { fmtNum, linearMap, niceTicks } from '../../../shared/ui/charts';
import { tone, type Point } from '../model/measureView';

const W = 560;
const H = 130;
const L = 34;
const R = 28;
const T = 10;
const B = 20;

/** The columns for `points` (the change from the first day); `good` colours them. */
export function DeltaBars({ points, good }: { points: Point[]; good: MeasureDef['good'] }) {
  const top = niceTicks(Math.max(1, ...points.map((p) => Math.abs(p.v))), 2).max;
  const y = linearMap(-top, top, H - B, T);
  const slot = (W - L - R) / Math.max(1, points.length);
  const zero = y(0);
  const last = points[points.length - 1];
  return (
    <svg className="an__delta" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Αλλαγή από την πρώτη μέρα">
      {[top, 0, -top].map((t) => (
        <g key={t}>
          <line className={t === 0 ? 'an__delta-zero' : 'an__spark-grid'} x1={L} x2={W - R} y1={y(t)} y2={y(t)} />
          <text className="an__spark-tick" x={L - 6} y={y(t) + 4} textAnchor="end">
            {(t > 0 ? '+' : '') + fmtNum(t)}
          </text>
        </g>
      ))}
      {points.map((p, i) => (
        <rect
          key={p.key}
          className={'an__delta-bar is-' + tone(good, p.v)}
          x={L + slot * i + slot * 0.15}
          width={slot * 0.7}
          y={Math.min(zero, y(p.v))}
          height={Math.max(p.v === 0 ? 0 : 1, Math.abs(y(p.v) - zero))}
        />
      ))}
      {last && (
        <text className="an__spark-last" x={W - R + 4} y={y(last.v) + 4}>
          {(last.v > 0 ? '+' : '') + fmtNum(last.v)}
        </text>
      )}
      {[0, Math.floor((points.length - 1) / 2), points.length - 1].map((i) =>
        points[i] ? (
          <text key={i} className="an__spark-tick" x={L + slot * i + slot / 2} y={H - 4} textAnchor="middle">
            {points[i].label}
          </text>
        ) : null,
      )}
    </svg>
  );
}
