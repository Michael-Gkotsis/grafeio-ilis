// Columns by category, stacked or side by side, with the total on top of a stack.
// Purpose: `ColumnChart` for «how many per day / week / duty». Thin columns, 4 px rounded tops anchored to the baseline,
//   a 2 px surface gap between stacked fills, one y axis from 0.
// Does NOT: pick colours (the key order does: model/series.ts) or sort categories.
// Owner layer: renderer/shared/ui/charts. Why: part of the «Αναλύσεις» chart kit; a 5th series folds into «Άλλα».
// Covering test: test/charts-render.test.tsx.
import { ChartFrame, Legend } from './ChartFrame';
import { ChartTip } from './ChartTip';
import { type Band, bandLayout, fmtNum, linearMap, niceTicks, round1 } from './model/scale';
import { colourSeries, slotClass, type Coloured, type Series } from './model/series';
import { seriesTable } from './model/tables';
import { useMarks, type Marks, type PickInfo } from './useChartTip';

/** Props of `ColumnChart`. */
export interface ColumnChartProps {
  categories: string[];
  series: Series[];
  /** All series keys in their fixed order: the colours follow it, so a filter never repaints the others. */
  keys?: string[];
  /** Stack the series (default); false puts them side by side. */
  stacked?: boolean;
  title?: string;
  sub?: string;
  /** Starts on the table view (print, tests). */
  initialTable?: boolean;
  /** Words after a number in the tooltip («υπηρεσίες»). */
  unit?: string;
  /** Called with the category and series when the user presses a column. */
  onPick?: (info: PickInfo) => void;
  width?: number;
  height?: number;
}

const L = 34;
const T = 22;
const B = 26;
const COL = 24;

/** Path of a bar `w` wide and `h` tall with its top corners rounded 4 px (square when too short to round). */
function roundedTop(x: number, base: number, w: number, h: number): string {
  if (h < 8) return `M${x} ${base}v-${h}h${w}v${h}z`;
  return `M${x} ${base}v-${h - 4}a4 4 0 0 1 4 -4h${w - 8}a4 4 0 0 1 4 4v${h - 4}z`;
}

function Stack({ x, base, vals, y }: { x: number; base: number; vals: Coloured[]; y: (v: number) => number }) {
  const shown = vals.filter((s) => s.values[0] != null && (s.values[0] as number) > 0);
  let at = base;
  return (
    <>
      {shown.map((s, k) => {
        const h = y(s.values[0] as number);
        const top = k === shown.length - 1;
        // why: 2 px of surface between two stacked fills; the top fill keeps its whole height
        const draw = top ? h : Math.max(1, h - 2);
        const el = top ? (
          <path key={s.key} className={`chart__fill ${slotClass(s.slot)}`} d={roundedTop(x, at, COL, draw)} />
        ) : (
          <rect
            key={s.key}
            className={`chart__fill ${slotClass(s.slot)}`}
            x={x}
            y={round1(at - draw)}
            width={COL}
            height={round1(draw)}
          />
        );
        at -= h;
        return el;
      })}
    </>
  );
}

interface Geo {
  band: Band;
  base: number;
  ph: number;
  pw: number;
  y: (v: number) => number;
  /** Width of one column of a grouped chart. */
  sw: number;
  /** Show the label of every `every`-th category. */
  every: number;
}

interface ColumnProps {
  i: number;
  category: string;
  cs: Coloured[];
  sums: number[];
  stacked: boolean;
  unit: string;
  geo: Geo;
  mark: Marks['mark'];
  height: number;
}

/** One category: its hit rectangle, its stack or group of columns, the total and the label under it. */
function Column({ i, category, cs, sums, stacked, unit, geo, mark, height }: ColumnProps) {
  const { band, base, ph, y, sw } = geo;
  const total = stacked && cs.length > 1;
  const rows = cs.map((s) => ({
    text: `${s.name}: ${s.values[i] == null ? '–' : fmtNum(s.values[i] as number)}`,
    slot: s.slot,
  }));
  const u = unit ? ` ${unit}` : '';
  const label = `${category}: ${rows.map((r) => r.text).join(', ')}${total ? ` · σύνολο ${fmtNum(sums[i])}` : ''}${u}`;
  const info: PickInfo = { category, index: i, seriesKey: cs.length === 1 ? cs[0].key : undefined, value: sums[i] };
  const tip = { title: category, rows: total ? [...rows, { text: `Σύνολο: ${fmtNum(sums[i])}` }] : rows };
  return (
    <g className="chart__mark" {...mark(tip, label, info)}>
      <rect className="chart__hit" x={round1(band.start(i))} y={T} width={round1(band.slot)} height={ph} />
      {stacked ? (
        <Stack
          x={round1(band.center(i) - COL / 2)}
          base={base}
          y={y}
          vals={cs.map((s) => ({ ...s, values: [s.values[i]] }))}
        />
      ) : (
        cs.map((s, k) => {
          const v = s.values[i] ?? 0;
          const bx = band.center(i) - (cs.length * (sw + 2) - 2) / 2 + k * (sw + 2);
          const d = roundedTop(round1(bx), base, sw, y(v));
          return v > 0 ? <path key={s.key} className={`chart__fill ${slotClass(s.slot)}`} d={d} /> : null;
        })
      )}
      {stacked && (
        <text className="chart__val" x={round1(band.center(i))} y={round1(base - y(sums[i]) - 6)} textAnchor="middle">
          {fmtNum(sums[i])}
        </text>
      )}
      {i % geo.every === 0 && (
        <text className="chart__tick" x={round1(band.center(i))} y={height - 8} textAnchor="middle">
          {category}
        </text>
      )}
    </g>
  );
}

/** The y axis: a line for each tick (the 0 line is the baseline) and its number. */
function YAxis({ ticks, geo }: { ticks: number[]; geo: Geo }) {
  return (
    <>
      {ticks.map((t) => {
        const at = round1(geo.base - geo.y(t));
        return (
          <g key={t}>
            <line className={t === 0 ? 'chart__axis' : 'chart__grid'} x1={L} x2={L + geo.pw} y1={at} y2={at} />
            <text className="chart__tick" x={L - 6} y={round1(at + 4)} textAnchor="end">
              {fmtNum(t)}
            </text>
          </g>
        );
      })}
    </>
  );
}

/** Columns. With one series there is no legend; with two or more there is. */
export function ColumnChart({
  categories,
  series,
  keys,
  stacked = true,
  title,
  sub,
  initialTable,
  unit = '',
  onPick,
  width = 360,
  height = 220,
}: ColumnChartProps) {
  const { ref, tip, mark } = useMarks(onPick);
  const cs = colourSeries(series, keys, 'sum');
  const pw = width - L - 8;
  const ph = height - T - B;
  const sums = categories.map((_, i) => cs.reduce((a, s) => a + (s.values[i] ?? 0), 0));
  const biggest = stacked ? Math.max(0, ...sums) : Math.max(0, ...cs.flatMap((s) => s.values.map((v) => v ?? 0)));
  const { ticks, max } = niceTicks(biggest);
  const band = bandLayout(categories.length, pw, L);
  const geo: Geo = {
    band,
    base: T + ph,
    ph,
    pw,
    y: linearMap(0, max, 0, ph),
    sw: Math.max(6, Math.min(COL, (band.slot - 6) / Math.max(1, cs.length) - 2)),
    every: Math.max(1, Math.ceil(30 / Math.max(1, band.slot))),
  };
  return (
    <ChartFrame
      title={title}
      sub={sub}
      initialTable={initialTable}
      table={seriesTable('Κατηγορία', categories, cs, stacked && cs.length > 1)}
    >
      <Legend items={cs} />
      <div className="chart__plot" ref={ref}>
        <svg
          className="chart__svg"
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          role="img"
          aria-label={title ?? 'Στήλες'}
        >
          <YAxis ticks={ticks} geo={geo} />
          {categories.map((c, i) => (
            <Column
              key={c}
              i={i}
              category={c}
              cs={cs}
              sums={sums}
              stacked={stacked}
              unit={unit}
              geo={geo}
              mark={mark}
              height={height}
            />
          ))}
        </svg>
        <ChartTip tip={tip} />
      </div>
    </ChartFrame>
  );
}
