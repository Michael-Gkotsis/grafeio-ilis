// One small line chart for each series, all on the same y scale.
// Purpose: `SmallMultiples` to compare many series without a tangle of lines (three or more rooms, six duties).
// Does NOT: use different scales (that would lie), draw ticks, or fold series (each one has its own box).
// Owner layer: renderer/shared/ui/charts. Why: the same scale is the point; the colour follows the key like in LineChart.
// Covering test: test/charts-render.test.tsx.
import { useState, type MouseEvent, type SVGProps } from 'react';
import { ChartFrame } from './ChartFrame';
import { ChartTip } from './ChartTip';
import { fmtNum, linearMap, round1 } from './model/scale';
import { colourSeries, slotClass, type Coloured, type Series } from './model/series';
import { seriesTable } from './model/tables';
import { useMarks, type PickInfo } from './useChartTip';

/** Props of `SmallMultiples`. */
export interface SmallMultiplesProps {
  labels: string[];
  series: Series[];
  keys?: string[];
  title?: string;
  sub?: string;
  /** Starts on the table view (print, tests). */
  initialTable?: boolean;
  unit?: string;
  /** Shared scale; default: the smallest and the biggest value of all series. */
  yMin?: number;
  yMax?: number;
  /** Called with the day and series when the user presses a small chart. */
  onPick?: (info: PickInfo) => void;
  width?: number;
  height?: number;
}

const PAD = 4;
const END = 40;

interface MiniProps {
  s: Coloured;
  labels: string[];
  lo: number;
  hi: number;
  unit: string;
  width: number;
  height: number;
  onPick?: (info: PickInfo) => void;
}

function Mini({ s, labels, lo, hi, unit, width, height, onPick }: MiniProps) {
  const { ref, tip, showAt, hide } = useMarks(onPick);
  const [at, setAt] = useState<number | null>(null);
  const n = labels.length;
  const x = linearMap(0, Math.max(1, n - 1), PAD, width - END);
  const y = linearMap(lo, hi, height - 18, 8);
  const pts = s.values.map((v, i) => (v == null ? null : ([round1(x(i)), round1(y(v))] as const)));
  const d = pts
    .map((p, i) => (p ? `${i === 0 || !pts[i - 1] ? 'M' : 'L'}${p[0]} ${p[1]}` : ''))
    .filter(Boolean)
    .join(' ');
  const idx = s.values.reduce<number>((a, v, i) => (v == null ? a : i), -1);
  const base = round1(y(lo));
  const move = (e: MouseEvent<SVGRectElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    const i = n > 1 ? Math.max(0, Math.min(n - 1, Math.round(((e.clientX - b.left) / b.width) * (n - 1)))) : 0;
    setAt(i);
    showAt(e.clientX, e.clientY, {
      title: labels[i],
      rows: [{ text: `${s.name}: ${s.values[i] == null ? '–' : fmtNum(s.values[i] as number) + unit}`, slot: s.slot }],
    });
  };
  const stop = () => {
    setAt(null);
    hide();
  };
  const hit: SVGProps<SVGRectElement> = {
    tabIndex: 0,
    role: onPick ? 'button' : 'img',
    onMouseMove: move,
    onMouseLeave: stop,
    onClick: () => at != null && onPick?.({ category: labels[at], index: at, seriesKey: s.key, value: s.values[at] }),
  };
  return (
    <div className="smult__cell">
      <div className="smult__title">{s.name}</div>
      <div className="chart__plot" ref={ref}>
        <svg
          className={`chart__svg ${slotClass(s.slot)}`}
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          role="img"
          aria-label={`${s.name}: ${idx >= 0 ? fmtNum(s.values[idx] as number) + unit : '–'}`}
        >
          <line className="chart__axis" x1={PAD} x2={width - END + 6} y1={base} y2={base} />
          {d && <path className="chart__line" d={d} />}
          {at != null && pts[at] && (
            <line className="chart__cross" x1={pts[at]?.[0]} x2={pts[at]?.[0]} y1={8} y2={base} />
          )}
          {idx >= 0 && pts[idx] && (
            <>
              <circle className="chart__dot" cx={pts[idx]?.[0]} cy={pts[idx]?.[1]} r={4} />
              <text className="chart__lab chart__strong" x={(pts[idx]?.[0] ?? 0) + 8} y={(pts[idx]?.[1] ?? 0) + 4}>
                {fmtNum(s.values[idx] as number) + unit}
              </text>
            </>
          )}
          <text className="chart__tick" x={PAD} y={height - 2}>
            {labels[0]}
          </text>
          <text className="chart__tick" x={round1(width - END)} y={height - 2} textAnchor="end">
            {labels[n - 1]}
          </text>
          <rect
            className="chart__hit chart__hit--plot"
            x={PAD}
            y={4}
            width={width - END - PAD}
            height={height - 22}
            aria-label={`${s.name}: διάλεξε μέρα`}
            {...hit}
          />
        </svg>
        <ChartTip tip={tip} />
      </div>
    </div>
  );
}

/** The grid of small charts (three in a row on a wide screen). */
export function SmallMultiples({
  labels,
  series,
  keys,
  title,
  sub,
  initialTable,
  unit = '',
  yMin,
  yMax,
  onPick,
  width = 150,
  height = 80,
}: SmallMultiplesProps) {
  const cs = colourSeries(series, keys, 'mean');
  const all = cs.flatMap((s) => s.values).filter((v): v is number => v != null);
  const lo = yMin ?? Math.min(...all);
  const hi = yMax ?? Math.max(...all);
  return (
    <ChartFrame
      title={title}
      sub={sub}
      initialTable={initialTable}
      table={seriesTable('Μέρα', labels, cs, false, (v) => fmtNum(v) + unit)}
    >
      <div className="smult">
        {cs.map((s) => (
          <Mini
            key={s.key}
            s={s}
            labels={labels}
            lo={lo}
            hi={hi === lo ? lo + 1 : hi}
            unit={unit}
            width={width}
            height={height}
            onPick={onPick}
          />
        ))}
      </div>
    </ChartFrame>
  );
}
