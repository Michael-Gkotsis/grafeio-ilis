// A stat tile: label, one big number, a change line and a tiny sparkline.
// Purpose: `StatTile` for the top of an «Αναλύσεις» page. The number is the main thing; the sparkline is context only.
// Does NOT: judge the number: the status (✓ / ⚠ with a tone) comes from the caller. Colour alone never says good or bad.
// Owner layer: renderer/shared/ui/charts. Why: the status colours (ok/warn/bad) are only for status, and always go with
//   a ✓ or ⚠ so they read without colour.
// Covering test: test/charts-render.test.tsx.
import { cx } from '../../lib/cx';
import { linearMap } from './model/scale';

/** Status of a tile: `tone` picks the colour, the mark (✓ or ⚠) is added by the tile. */
export interface TileStatus {
  tone: 'ok' | 'warn' | 'bad';
}

/** Props of `StatTile`. */
export interface StatTileProps {
  label: string;
  /** The big number as text, already in Greek style («93%», «5,3»). */
  value: string;
  /** Change line, e.g. «+6 από την περασμένη εβδομάδα». */
  change?: string;
  /** With a status the change line gets ✓ or ⚠ and the colour of the tone. */
  status?: TileStatus;
  /** Small note under the line. */
  note?: string;
  /** Last values for the sparkline, oldest first (two or more). */
  spark?: number[];
  /**
   * PA.2: draw the sparkline from 0 (the low end of the line is 0, not the smallest value), so a small change of a count
   * does not look like a big one. Default false = the line runs from the smallest to the biggest value, as before.
   */
  sparkZero?: boolean;
  className?: string;
}

const SW = 120;
const SH = 34;

function Spark({ values, zero }: { values: number[]; zero: boolean }) {
  const lo = zero ? 0 : Math.min(...values);
  const hi = Math.max(...values);
  const x = linearMap(0, values.length - 1, 2, SW - 6);
  const y = linearMap(lo, hi === lo ? lo + 1 : hi, SH - 4, 4);
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const last = values.length - 1;
  return (
    <svg className="stile__spark" viewBox={`0 0 ${SW} ${SH}`} aria-hidden="true">
      <path className="stile__spark-line" d={d} />
      <circle className="stile__spark-end" cx={x(last).toFixed(1)} cy={y(values[last]).toFixed(1)} r={4} />
    </svg>
  );
}

/** One tile. The sparkline needs two values or more, else it is left out. */
export function StatTile({ label, value, change, status, note, spark, sparkZero = false, className }: StatTileProps) {
  const mark = status ? (status.tone === 'ok' ? '✓ ' : '⚠ ') : '';
  return (
    <div className={cx('stile', className)}>
      <div className="stile__label">{label}</div>
      <div className="stile__value">{value}</div>
      {change && <div className={cx('stile__change', status && `stile__change--${status.tone}`)}>{mark + change}</div>}
      {spark && spark.length > 1 && <Spark values={spark} zero={sparkZero} />}
      {note && <div className="stile__note">{note}</div>}
    </div>
  );
}
