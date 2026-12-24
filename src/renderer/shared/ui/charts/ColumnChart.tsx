// Columns by category, stacked or side by side, with the total on top of a stack.
// Purpose: `ColumnChart` for «how many per day / week / duty». Thin columns, 4 px rounded tops anchored to the baseline,
//   a 2 px surface gap between stacked fills, one y axis from 0.
// Does NOT: pick colours (the key order does: model/series.ts) or sort categories.
// Owner layer: renderer/shared/ui/charts. Why: part of the «Αναλύσεις» chart kit; a 5th series folds into «Άλλα».
// Covering test: test/charts-render.test.ts, test/charts-kinds-render.test.ts.
import { ChartFrame, Legend } from './ChartFrame';
import { ChartTip } from './ChartTip';
import { ColumnLabel, labelLines, LINE } from './ColumnLabel';
import { type Band, bandLayout, fmtNum, linearMap, niceTicks, round1, roundedTop } from './model/scale';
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
  /** 100% stacks: every column is 100% of its own total; the axis says «%» and the note «Ποσοστά, όχι άτομα» (stacked only). */
  percent?: boolean;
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
  /** A number above a column or in the tooltip as the page writes it. */
  format?: (v: number) => string;
  /** Each stacked fill and each total is its own mark: `onPick` then says the series (the total has none). */
  pickSegments?: boolean;
  /** False for a segment (or, with no series, the total) that has no press. */
  canPick?: (index: number, seriesKey?: string) => boolean;
  /** Without the card and its «Πίνακας» switch. */
  bare?: boolean;
  ariaLabel?: string;
  /** The widest one column, px (default 24). */
  colWidth?: number;
  /** A value is written only where it has room; side by side columns then get their values too. */
  fit?: boolean;
  /** Written after each number of the y axis («%»). */
  axisUnit?: string;
  /** Width of one letter, px: each name under a column stays in its place, on up to three lines, then cut with «…». */
  wrapLetter?: number;
}

const L = 34;
const T = 22;
const B = 26;
const COL = 24;

interface StackProps {
  x: number;
  base: number;
  vals: Coloured[];
  y: (v: number) => number;
  /** The width of the column. */
  w: number;
  /** Props of one fill when each fill is its own mark. */
  wrap?: (s: Coloured) => ReturnType<Marks['mark']>;
}

function Stack({ x, base, vals, y, wrap, w }: StackProps) {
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
          <path key={s.key} className={`chart__fill ${slotClass(s.slot)}`} d={roundedTop(x, at, w, draw)} />
        ) : (
          <rect
            key={s.key}
            className={`chart__fill ${slotClass(s.slot)}`}
            x={x}
            y={round1(at - draw)}
            width={w}
            height={round1(draw)}
          />
        );
        at -= h;
        return wrap ? (
          <g key={s.key} className="chart__mark" {...wrap(s)}>
            {el}
          </g>
        ) : (
          el
        );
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
  /** Width of a stacked column. */
  cw: number;
  /** Show the label of every `every`-th category. */
  every: number;
  /** Lines kept for the names under the columns. */
  rows?: number;
}

interface ColumnProps {
  i: number;
  category: string;
  cs: Coloured[];
  /** The numbers behind the percents (a 100% stack only): the tooltip says both. */
  raw?: Coloured[];
  sums: number[];
  stacked: boolean;
  unit: string;
  geo: Geo;
  mark: Marks['mark'];
  height: number;
  format?: (v: number) => string;
  pickSegments?: boolean;
  canPick?: ColumnChartProps['canPick'];
  fit?: boolean;
  wrapLetter?: number;
}

/** Room a number needs, px for each letter. */
const LETTER = 7;
const fits = (text: string, room: number): boolean => text.length * LETTER <= room;

/** The mark props of one fill or total of a column whose parts are pressed one by one. */
function segmentProps(p: ColumnProps, s: Coloured | null) {
  const { i, category, sums, mark, format = fmtNum } = p;
  const v = s ? (s.values[0] as number) : sums[i];
  const name = s ? s.name : 'Σύνολο';
  const label = `${category} · ${name}: ${format(v)}`;
  const info = { category, index: i, seriesKey: s?.key, value: v };
  return mark(
    { title: category, rows: [{ text: `${name}: ${format(v)}`, slot: s?.slot }] },
    label,
    info,
    p.canPick?.(i, s?.key) ?? true,
  );
}

/** The columns of one category side by side, each with its value when `fit` and it has room. */
function Grouped(p: ColumnProps) {
  const { i, cs, geo, format = fmtNum, pickSegments, fit } = p;
  const { band, base, y, sw } = geo;
  return (
    <>
      {cs.map((s, k) => {
        const v = s.values[i] ?? 0;
        if (v <= 0) return null;
        const bx = band.center(i) - (cs.length * (sw + 2) - 2) / 2 + k * (sw + 2);
        const el = (
          <>
            <path className={`chart__fill ${slotClass(s.slot)}`} d={roundedTop(round1(bx), base, sw, y(v))} />
            {fit && fits(format(v), sw + 4) && (
              <text className="chart__val" x={round1(bx + sw / 2)} y={round1(base - y(v) - 6)} textAnchor="middle">
                {format(v)}
              </text>
            )}
          </>
        );
        return pickSegments ? (
          <g key={s.key} className="chart__mark" {...segmentProps(p, { ...s, values: [v] })}>
            {el}
          </g>
        ) : (
          <g key={s.key}>{el}</g>
        );
      })}
    </>
  );
}

/** One category: its hit rectangle, its stack or group of columns, the total and the label under it. */
function Column(p: ColumnProps) {
  const { i, category, cs, raw, sums, stacked, unit, geo, mark, height, format = fmtNum, pickSegments } = p;
  const { band, base, ph, y, cw } = geo;
  const total = stacked && cs.length > 1 && !raw;
  const u = unit ? ` ${unit}` : '';
  const rows = cs.map((s, k) => {
    const v = s.values[i];
    // why: a 100% column says the share AND the number it was made from, so a 50% of 2 people is never read as a big group
    const more = raw ? ` (${fmtNum(raw[k].values[i] ?? 0)}${u})` : '';
    return { text: `${s.name}: ${v == null ? '–' : format(v) + (raw ? '%' : '')}${more}`, slot: s.slot };
  });
  const label = `${category}: ${rows.map((r) => r.text).join(', ')}${total ? ` · σύνολο ${fmtNum(sums[i])}` : ''}${raw ? '' : u}`;
  const info: PickInfo = { category, index: i, seriesKey: cs.length === 1 ? cs[0].key : undefined, value: sums[i] };
  const tip = { title: category, rows: total ? [...rows, { text: `Σύνολο: ${fmtNum(sums[i])}` }] : rows };
  return (
    <g
      className={pickSegments ? undefined : 'chart__mark'}
      {...(pickSegments ? {} : mark(tip, label, info, p.canPick?.(i, info.seriesKey) ?? true))}
    >
      <rect className="chart__hit" x={round1(band.start(i))} y={T} width={round1(band.slot)} height={ph} />
      {stacked ? (
        <Stack
          x={round1(band.center(i) - cw / 2)}
          w={cw}
          base={base}
          y={y}
          vals={cs.map((s) => ({ ...s, values: [s.values[i]] }))}
          wrap={pickSegments ? (s) => segmentProps(p, s) : undefined}
        />
      ) : (
        <Grouped {...p} />
      )}
      {stacked && !raw && (!p.fit || fits(format(sums[i]), band.slot)) && (
        <text
          className={pickSegments ? 'chart__val chart__mark' : 'chart__val'}
          x={round1(band.center(i))}
          y={round1(base - y(sums[i]) - 6)}
          textAnchor="middle"
          {...(pickSegments ? segmentProps(p, null) : {})}
        >
          {format(sums[i])}
        </text>
      )}
      {i % geo.every === 0 && (
        <ColumnLabel
          text={category}
          x={round1(band.center(i))}
          y={height - 8}
          letter={p.wrapLetter}
          room={band.slot * geo.every}
          rows={geo.rows}
        />
      )}
    </g>
  );
}

/** The y axis: a line for each tick (the 0 line is the baseline) and its number. */
function YAxis({ ticks, geo, suffix }: { ticks: number[]; geo: Geo; suffix: string }) {
  return (
    <>
      {ticks.map((t) => {
        const at = round1(geo.base - geo.y(t));
        return (
          <g key={t}>
            <line className={t === 0 ? 'chart__axis' : 'chart__grid'} x1={L} x2={L + geo.pw} y1={at} y2={at} />
            <text className="chart__tick" x={L - 6} y={round1(at + 4)} textAnchor="end">
              {fmtNum(t) + suffix}
            </text>
          </g>
        );
      })}
    </>
  );
}

/** The geometry of the plot: `n` categories, `k` series, the top of the y axis `max`, the plot size in px. */
function geoOf(n: number, k: number, max: number, pw: number, ph: number, col: number): Geo {
  const band = bandLayout(n, pw, L);
  return {
    band,
    base: T + ph,
    ph,
    pw,
    y: linearMap(0, max, 0, ph),
    sw: Math.max(6, Math.min(col, (band.slot - 6) / Math.max(1, k) - 2)),
    cw: Math.max(6, Math.min(col, band.slot - 2)),
    every: Math.max(1, Math.ceil(30 / Math.max(1, band.slot))),
  };
}

/** Each value as a share (0-100) of the total of its column; an empty column stays empty, never a NaN. */
function toPercent(series: Coloured[], totals: number[]): Coloured[] {
  return series.map((s) => ({
    ...s,
    values: s.values.map((v, i) => (v == null ? null : totals[i] > 0 ? (v / totals[i]) * 100 : 0)),
  }));
}

/** A key for each column: two soldiers can have the same short name, so a repeat gets its count. */
function uniqueKeys(names: string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((n) => {
    const at = seen.get(n) ?? 0;
    seen.set(n, at + 1);
    return at ? `${n}#${at}` : n;
  });
}

/** What the columns draw: the series (as shares for a 100% stack), the total of each column and the top value. */
function columnData(categories: string[], counted: Coloured[], stacked: boolean, pct: boolean) {
  const totals = categories.map((_, i) => counted.reduce((a, s) => a + (s.values[i] ?? 0), 0));
  const cs = pct ? toPercent(counted, totals) : counted;
  const sums = pct ? totals.map((t) => (t > 0 ? 100 : 0)) : totals;
  const biggest = stacked ? Math.max(0, ...sums) : Math.max(0, ...cs.flatMap((s) => s.values.map((v) => v ?? 0)));
  const whole = cs.every((s) => s.values.every((v) => Number.isInteger(v ?? 0)));
  return { counted, cs, sums, biggest, whole, keyOf: uniqueKeys(categories) };
}

/** The numbers of the chart as a table. */
const tableOf = (categories: string[], cs: Coloured[], total: boolean, pct: boolean) =>
  seriesTable('Κατηγορία', categories, cs, total, pct ? (v) => `${fmtNum(v)}%` : fmtNum);

/** Columns. With one series there is no legend; with two or more there is. */
export function ColumnChart({
  categories,
  series,
  keys,
  stacked = true,
  percent = false,
  title,
  sub,
  initialTable,
  unit = '',
  onPick,
  width = 360,
  height = 220,
  format,
  pickSegments,
  canPick,
  bare,
  ariaLabel,
  colWidth = COL,
  fit,
  axisUnit = '',
  wrapLetter,
}: ColumnChartProps) {
  const { ref, tip, mark } = useMarks(onPick);
  const pct = percent && stacked;
  const data = columnData(categories, colourSeries(series, keys, 'sum'), stacked, pct);
  const { counted, cs, sums, keyOf } = data;
  const { ticks, max } = niceTicks(pct ? 100 : data.biggest, 4, 0, data.whole);
  const pw = width - L - 8;
  // why `wrapLetter`: more lines of names need their own room under the plot
  const rows = wrapLetter ? labelLines(categories, bandLayout(categories.length, pw, L).slot, wrapLetter) : 1;
  const ph = height - T - B - (rows - 1) * LINE;
  const geo = { ...geoOf(categories.length, cs.length, max, pw, ph, colWidth), rows };
  const table = tableOf(categories, cs, stacked && cs.length > 1 && !pct, pct);
  return (
    <ChartFrame title={title} sub={sub} initialTable={initialTable} bare={bare} table={table}>
      <Legend items={cs} />
      <div className="chart__plot" ref={ref}>
        <svg
          className="chart__svg"
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          role="img"
          aria-label={ariaLabel ?? title ?? 'Στήλες'}
        >
          <YAxis ticks={ticks} geo={geo} suffix={pct ? '%' : axisUnit} />
          {categories.map((c, i) => (
            <Column
              key={keyOf[i]}
              i={i}
              category={c}
              cs={cs}
              raw={pct ? counted : undefined}
              sums={sums}
              stacked={stacked}
              unit={unit}
              geo={geo}
              mark={mark}
              height={height}
              format={format}
              pickSegments={pickSegments}
              canPick={canPick}
              fit={fit}
              wrapLetter={wrapLetter}
            />
          ))}
        </svg>
        <ChartTip tip={tip} />
      </div>
      {pct && <p className="chart__note">Ποσοστά, όχι άτομα</p>}
    </ChartFrame>
  );
}
