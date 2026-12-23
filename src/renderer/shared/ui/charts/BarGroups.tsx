// Ranked horizontal bars with up to four numbers on each row: a name, one bar per series and its value at the end.
//
// Purpose: `BarGroups`, the list of `BarList` when there is more than one series; a legend names the colours.
// Does NOT: sort the rows (the caller ranks them), draw an average or pick the colours (each series brings its slot).
// Owner layer: renderer/shared/ui/charts. Why: two or more numbers of the same unit side by side are read down the list.
// Covering test: test/tableview-chart-screen.test.ts.
import { barPath } from './BarList';
import { Legend } from './ChartFrame';
import { ChartTip } from './ChartTip';
import { linearMap, round1 } from './model/scale';
import { slotClass, type Slot } from './model/series';
import { useMarks, type Marks } from './useChartTip';

/** One row: its name and one value for each series. */
export interface BarGroup {
  key: string;
  label: string;
  values: { value: number; text: string; press?: boolean }[];
}

/** Props of `BarGroups`. */
export interface BarGroupsProps {
  rows: BarGroup[];
  series: { key: string; name: string; slot: Slot }[];
  /** Called with the places of the row and of the series when the user presses a bar. */
  onPick?: (row: number, series: number) => void;
  width?: number;
  labelWidth?: number;
  ariaLabel?: string;
}

const BAR = 12;
const STEP = 15;
const GAP = 12;
const VAL_W = 48;

interface GroupProps {
  group: BarGroup;
  y: number;
  series: BarGroupsProps['series'];
  geo: { labelWidth: number; zero: number; x: (v: number) => number };
  mark: Marks['mark'];
  index: number;
}

function Group({ group, y, series, geo, mark, index }: GroupProps) {
  const middle = y + (series.length * STEP) / 2;
  return (
    <g>
      <text className="chart__lab" x={geo.labelWidth - 8} y={round1(middle + 3)} textAnchor="end">
        {group.label}
      </text>
      {series.map((s, k) => {
        const n = group.values[k];
        const top = y + k * STEP;
        const left = n.value < 0;
        const w = n.value !== 0 ? Math.max(8, Math.abs(geo.x(n.value) - geo.x(0))) : 0;
        const label = `${group.label} · ${s.name}: ${n.text}`;
        const info = { category: group.label, index, seriesKey: s.key, value: n.value };
        const tip = { title: group.label, rows: [{ text: `${s.name}: ${n.text}`, slot: s.slot }] };
        return (
          <g key={s.key} className="chart__mark" {...mark(tip, label, info, n.press)}>
            <rect className="chart__hit" x={geo.labelWidth} y={top} width={VAL_W} height={STEP} />
            {w > 0 && <path className={`chart__fill ${slotClass(s.slot)}`} d={barPath(geo.zero, top, w, left, BAR)} />}
            <text
              className="chart__val"
              x={geo.zero + (left ? -w - 6 : w + 6)}
              y={top + BAR - 2}
              textAnchor={left ? 'end' : undefined}
            >
              {n.text}
            </text>
          </g>
        );
      })}
    </g>
  );
}

/** Rows → groups of bars. */
export function BarGroups({ rows, series, onPick, width = 520, labelWidth = 150, ariaLabel }: BarGroupsProps) {
  const { ref, tip, mark } = useMarks(
    onPick &&
      ((info) =>
        onPick(
          info.index,
          series.findIndex((s) => s.key === info.seriesKey),
        )),
  );
  const step = series.length * STEP + GAP;
  const h = rows.length * step + 4;
  const values = rows.flatMap((r) => r.values.map((v) => v.value));
  const top = values.reduce((m, v) => Math.max(m, v), 0);
  const bottom = values.reduce((m, v) => Math.min(m, v), 0);
  const x = linearMap(bottom, top || (bottom ? 0 : 1), bottom ? VAL_W : 0, width - labelWidth - VAL_W);
  const zero = labelWidth + round1(x(0));
  return (
    <div className="chart__bare">
      <Legend items={series} />
      <div className="chart__plot" ref={ref}>
        <svg
          className="chart__svg"
          viewBox={`0 0 ${width} ${h}`}
          width={width}
          role="img"
          aria-label={ariaLabel ?? 'Οριζόντιες ράβδοι'}
        >
          <line className="chart__axis" x1={zero} y1={2} x2={zero} y2={h - 2} />
          {rows.map((r, i) => (
            <Group
              key={r.key}
              group={r}
              index={i}
              y={6 + i * step}
              series={series}
              geo={{ labelWidth, zero, x }}
              mark={mark}
            />
          ))}
        </svg>
        <ChartTip tip={tip} />
      </div>
    </div>
  );
}
