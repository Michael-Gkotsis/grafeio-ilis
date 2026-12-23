// The marks of one series of `LineChart`: its line and the dots of points that stand alone.
//
// Purpose: `SeriesPath` and `LoneDots`.
// Does NOT: scale numbers or know the axes.
// Owner layer: renderer/shared/ui/charts. Why: a file apart, so LineChart.tsx stays under the size limit.
// Covering test: test/charts-render.test.tsx.
import { round1 } from './model/scale';
import { slotClass, type Coloured } from './model/series';

type Scale = (v: number) => number;

/** The path of a series: a gap (null) lifts the pen. */
function linePath(values: (number | null)[], x: (i: number) => number, y: (v: number) => number): string {
  return values
    .map((v, i) => (v == null ? '' : `${i === 0 || values[i - 1] == null ? 'M' : 'L'}${round1(x(i))} ${round1(y(v))}`))
    .filter(Boolean)
    .join(' ');
}

/** The line of one series; after `from` it is lighter. */
export function SeriesPath({ s, x, y, from }: { s: Coloured; x: Scale; y: Scale; from?: number }) {
  const cls = `chart__line ${slotClass(s.slot)}`;
  if (from === undefined) return <path className={cls} d={linePath(s.values, x, y)} />;
  return (
    <>
      <path
        className={cls}
        d={linePath(
          s.values.map((v, i) => (i > from ? null : v)),
          x,
          y,
        )}
      />
      <path
        className={`${cls} chart__line--later`}
        d={linePath(
          s.values.map((v, i) => (i < from ? null : v)),
          x,
          y,
        )}
      />
    </>
  );
}

/** Dots on the points that have no neighbour. */
export function LoneDots({ s, x, y }: { s: Coloured; x: Scale; y: Scale }) {
  return (
    <>
      {s.values.map((v, i) =>
        v == null || s.values[i - 1] != null || s.values[i + 1] != null ? null : (
          <circle key={x(i)} className={`chart__dot ${slotClass(s.slot)}`} cx={round1(x(i))} cy={round1(y(v))} r={3} />
        ),
      )}
    </>
  );
}
