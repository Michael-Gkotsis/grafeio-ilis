// Lines over day labels: y ticks, x ticks every 7th label, names at the line ends, an optional reference line,
//   a crosshair with a tooltip on hover and with the arrow keys.
// Purpose: `LineChart` for «how did it go over the days». 2 px lines, 8 px end markers with a 2 px surface ring, ONE y axis.
// Does NOT: fill areas, mix two scales, or pick colours (the key order does: model/series.ts).
// Owner layer: renderer/shared/ui/charts. Why: end names (pushed apart by `spreadLabels`) replace a legend for up to four
//   lines; the legend is still drawn for two or more.
// Covering test: test/charts-render.test.tsx.
import { useState, type KeyboardEvent, type MouseEvent, type SVGProps } from 'react';
import { ChartFrame, Legend } from './ChartFrame';
import { ChartTip } from './ChartTip';
import { spreadLabels } from './model/labels';
import { fmtNum, lineDomain, linearMap, niceTicks, round1 } from './model/scale';
import { colourSeries, slotClass, type Coloured, type Series } from './model/series';
import { seriesTable } from './model/tables';
import { LoneDots, SeriesPath } from './lineSeries';
import { useMarks, type Marks, type PickInfo, type TipContent } from './useChartTip';

/** A horizontal reference line (a target, an average). */
export interface RefLine {
  value: number;
  label: string;
}

/** Props of `LineChart`. */
export interface LineChartProps {
  /** One label per point (a day: «05/12»). */
  labels: string[];
  series: Series[];
  /** All series keys in their fixed order: the colours follow it. */
  keys?: string[];
  title?: string;
  sub?: string;
  /** Starts on the table view (print, tests). */
  initialTable?: boolean;
  /** Written after a value: «%». */
  unit?: string;
  /** Bottom and top of the axis; default 0 and the biggest value. A line may start above 0, a bar never. */
  yMin?: number;
  yMax?: number;
  /** One series: the end label says the day of the last point instead of the series name. */
  endDay?: boolean;
  reference?: RefLine;
  /** Called with the day and series when the user presses the plot or presses Enter on it. */
  onPick?: (info: PickInfo) => void;
  width?: number;
  height?: number;
  /** The points after index `from` are drawn lighter; `mark` is written on a short line at `from`. */
  later?: { from: number; mark?: string };
  /** A point with no neighbour gets a dot (a line of one point draws nothing). */
  lone?: boolean;
  /** A value as the page writes it, in place of the number and `unit`. */
  format?: (v: number) => string;
  /** Without the card and its «Πίνακας» switch. */
  bare?: boolean;
  ariaLabel?: string;
  /** The end of a line says only its value: the legend says whose it is. */
  plainEnds?: boolean;
}

const L = 34;
const T = 12;
const B = 26;
const END_W = 110;

const lastIndex = (vs: (number | null)[]): number => vs.reduce<number>((a, v, i) => (v == null ? a : i), -1);

interface HoverIn {
  labels: string[];
  pw: number;
  x: (i: number) => number;
  content: (i: number) => TipContent;
  marks: Pick<Marks, 'showAt' | 'hide'>;
  onPick?: (info: PickInfo) => void;
}

/** Hover and keyboard on the plot: which day is under the pointer, the tooltip, and the props of the hit rectangle. */
function useDayHover({ labels, pw, x, content, marks, onPick }: HoverIn): {
  at: number | null;
  props: SVGProps<SVGRectElement>;
} {
  const [at, setAt] = useState<number | null>(null);
  const n = labels.length;
  const show = (i: number, cx: number, cy: number) => {
    setAt(i);
    marks.showAt(cx, cy, content(i));
  };
  const clear = () => {
    setAt(null);
    marks.hide();
  };
  const props: SVGProps<SVGRectElement> = {
    tabIndex: 0,
    role: onPick ? 'button' : 'img',
    onMouseLeave: clear,
    onBlur: clear,
    onMouseMove: (e: MouseEvent<SVGRectElement>) => {
      const b = e.currentTarget.getBoundingClientRect();
      const frac = (e.clientX - b.left) / b.width;
      show(n > 1 ? Math.max(0, Math.min(n - 1, Math.round(frac * (n - 1)))) : 0, e.clientX, e.clientY);
    },
    onFocus: (e) => {
      const b = e.currentTarget.getBoundingClientRect();
      show(n - 1, b.right, b.top);
    },
    onKeyDown: (e: KeyboardEvent<SVGRectElement>) => {
      const cur = at ?? n - 1;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const b = e.currentTarget.getBoundingClientRect();
        const i = Math.max(0, Math.min(n - 1, cur + (e.key === 'ArrowRight' ? 1 : -1)));
        show(i, b.left + ((x(i) - L) / pw) * b.width, b.top);
      } else if (onPick && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        onPick({ category: labels[cur], index: cur, value: null });
      }
    },
    onClick: () => at != null && onPick?.({ category: labels[at], index: at, value: null }),
  };
  return { at, props };
}

interface AxesProps {
  ticks: number[];
  lo: number;
  max: number;
  labels: string[];
  unit: string;
  geo: { pw: number; ph: number; width: number; height: number };
  x: (i: number) => number;
  y: (v: number) => number;
  reference?: RefLine;
}

/** Grid, y ticks, x ticks (every 7th label and the last) and the reference line. */
function Axes({ ticks, lo, max, labels, unit, geo, x, y, reference }: AxesProps) {
  const n = labels.length;
  // why: the last label is always shown, so a multiple of 7 within 3 labels of it is left out (they would touch)
  const xs = labels.map((l, i) => ({ l, i })).filter(({ i }) => i === n - 1 || (i % 7 === 0 && n - 1 - i >= 3));
  const refY = reference ? round1(y(reference.value)) : 0;
  return (
    <>
      {ticks.map((t) => (
        <g key={t}>
          <line
            className={t === lo ? 'chart__axis' : 'chart__grid'}
            x1={L}
            x2={L + geo.pw}
            y1={round1(y(t))}
            y2={round1(y(t))}
          />
          <text className="chart__tick" x={L - 6} y={round1(y(t) + 4)} textAnchor="end">
            {fmtNum(t) + (t === max ? unit : '')}
          </text>
        </g>
      ))}
      {xs.map(({ l, i }) => (
        <text key={l + i} className="chart__tick" x={round1(x(i))} y={geo.height - 8} textAnchor="middle">
          {l}
        </text>
      ))}
      {reference && (
        <g>
          <line className="chart__ref" x1={L} x2={L + geo.pw} y1={refY} y2={refY} />
          <text className="chart__tick" x={L + geo.pw} y={refY - 4} textAnchor="end">
            {reference.label}
          </text>
        </g>
      )}
    </>
  );
}

interface LinesProps {
  cs: Coloured[];
  x: (i: number) => number;
  y: (v: number) => number;
  /** Index of the day under the pointer, or null. */
  at: number | null;
  geo: { ph: number; unit: string };
  /** The category labels: given = the end label is the day of the last point, not the series name. */
  endLabel?: string[];
  later?: { from: number; mark?: string };
  lone?: boolean;
  format?: (v: number) => string;
  plainEnds?: boolean;
}

/** The lines, the crosshair and its markers, and the name with the last value at the end of each line. */
function Lines({ cs, x, y, at, geo, endLabel, later, lone, format, plainEnds }: LinesProps) {
  const ends = cs
    .map((s) => ({ s, i: lastIndex(later ? s.values.slice(0, later.from + 1) : s.values) }))
    .filter((e) => e.i >= 0);
  const names = spreadLabels(
    ends.map((e) => y(e.s.values[e.i] as number) + 4),
    14,
    T + 8,
    T + geo.ph + 4,
  );
  return (
    <>
      {cs.map((s) => (
        <SeriesPath key={s.key} s={s} x={x} y={y} from={later?.from} />
      ))}
      {lone && cs.map((s) => <LoneDots key={s.key} s={s} x={x} y={y} />)}
      {later?.mark && (
        <g>
          <line className="chart__ref" x1={round1(x(later.from))} x2={round1(x(later.from))} y1={T} y2={T + geo.ph} />
          <text className="chart__tick" x={round1(x(later.from) + 4)} y={T + 10}>
            {later.mark}
          </text>
        </g>
      )}
      {at != null && <line className="chart__cross" x1={round1(x(at))} x2={round1(x(at))} y1={T} y2={T + geo.ph} />}
      {at != null &&
        cs.map((s) =>
          s.values[at] == null ? null : (
            <circle
              key={s.key}
              className={`chart__dot ${slotClass(s.slot)}`}
              cx={round1(x(at))}
              cy={round1(y(s.values[at] as number))}
              r={4}
            />
          ),
        )}
      {ends.map((e, k) => {
        const v = e.s.values[e.i] as number;
        return (
          <g key={e.s.key} className={slotClass(e.s.slot)}>
            <circle className="chart__dot" cx={round1(x(e.i))} cy={round1(y(v))} r={4} />
            <text
              className="chart__lab"
              x={round1(x(e.i) + (later ? -8 : 10))}
              y={round1(later ? Math.max(T + 8, names[k] - 14) : names[k])}
              textAnchor={later ? 'end' : undefined}
            >
              {plainEnds ? '' : (endLabel ? endLabel[e.i] + ':' : e.s.name) + ' '}
              <tspan className="chart__strong">{format ? format(v) : fmtNum(v) + geo.unit}</tspan>
            </text>
          </g>
        );
      })}
    </>
  );
}

/** The y domain and the two scales of the plot. */
function lineScales(
  cs: Coloured[],
  n: number,
  o: Pick<LineChartProps, 'yMax' | 'reference' | 'later'> & { lo: number; unit: string; width: number; height: number },
) {
  const all = cs.flatMap((s) => s.values).filter((v): v is number => v != null);
  const { ticks, max } =
    o.yMax == null ? lineDomain([o.reference?.value ?? 0, ...all], o.unit, o.lo) : niceTicks(o.yMax, 4, o.lo);
  // room right of the last day for the name and value of each line; with `later` they stand left of their point
  const pw = o.width - L - (o.later ? 20 : END_W);
  const ph = o.height - T - B;
  const x = n > 1 ? linearMap(0, n - 1, L, L + pw) : () => L + pw / 2;
  return { ticks, max, pw, ph, x, y: linearMap(o.lo, max, T + ph, T) };
}

/** The tooltip of one day: every series with its value. */
const dayContent =
  (labels: string[], cs: Coloured[], text: (v: number) => string) =>
  (i: number): TipContent => ({
    title: labels[i],
    rows: cs.map((s) => ({
      text: `${s.name}: ${s.values[i] == null ? '–' : text(s.values[i] as number)}`,
      slot: s.slot,
    })),
  });

/** The whole plot takes the pointer and the arrow keys. */
function PlotHit({ width, height, label, ...rest }: SVGProps<SVGRectElement> & { label: string }) {
  return (
    <rect
      className="chart__hit chart__hit--plot"
      x={L}
      y={T}
      width={width}
      height={height}
      aria-label={label}
      {...rest}
    />
  );
}

/** Lines. With one point per series it draws only the markers. */
export function LineChart({
  labels,
  series,
  keys,
  title,
  sub,
  initialTable,
  unit = '',
  yMin,
  yMax,
  endDay,
  reference,
  onPick,
  width = 560,
  height = 220,
  later,
  lone,
  format,
  bare,
  ariaLabel,
  plainEnds,
}: LineChartProps) {
  const marks = useMarks(onPick);
  const cs = colourSeries(series, keys, 'mean');
  const lo = yMin ?? 0;
  const size = { width, height };
  const { ticks, max, pw, ph, x, y } = lineScales(cs, labels.length, { lo, yMax, unit, reference, later, ...size });
  const content = dayContent(labels, cs, (v) => (format ? format(v) : fmtNum(v) + unit));
  const hover = useDayHover({ labels, pw, x, content, marks, onPick });
  const at = hover.at;
  return (
    <ChartFrame
      title={title}
      sub={sub}
      initialTable={initialTable}
      bare={bare}
      table={seriesTable('Μέρα', labels, cs, false, (v) => fmtNum(v) + unit)}
    >
      <Legend items={cs} />
      <div className="chart__plot" ref={marks.ref}>
        <svg
          className="chart__svg"
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          role="img"
          aria-label={ariaLabel ?? title ?? 'Γραμμές ανά μέρα'}
        >
          <Axes
            ticks={ticks}
            lo={lo}
            max={max}
            labels={labels}
            unit={unit}
            geo={{ pw, ph, width, height }}
            x={x}
            y={y}
            reference={reference}
          />
          <Lines
            cs={cs}
            x={x}
            y={y}
            at={at}
            geo={{ ph, unit }}
            endLabel={endDay ? labels : undefined}
            later={later}
            lone={lone}
            format={format}
            plainEnds={plainEnds}
          />
          <PlotHit width={pw} height={ph} label={`${title ?? 'Γραμμές'}: διάλεξε μέρα με τα βέλη`} {...hover.props} />
        </svg>
        <ChartTip tip={marks.tip} />
      </div>
    </ChartFrame>
  );
}
