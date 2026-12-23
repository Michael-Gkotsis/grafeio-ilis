// The picture of a chart model: the kit's bars, columns, line, stack or pie, at a given width and height.
//
// Purpose: `Drawing` is used by the screen (ChartView) and by the picture of the file (paperSvg.tsx).
// Does NOT: choose a type, a column or a row (model/chart.ts), or draw its own SVG.
// Owner layer: renderer/pages/tableview. Why: one drawing, so the file shows what the screen shows. The colour of a
//   series follows its slot, so it stays when another series goes.
// Covering test: test/tableview-chart-screen.test.ts.
import { fmtCell } from '../../../../../core/tableview';
import {
  BarGroups,
  BarList,
  ColumnChart,
  LineChart,
  PieChart,
  niceTicks,
  type PickInfo,
} from '../../../../shared/ui/charts';
import type { Chart, ChartRow, ChartSeries } from '../../model/chart';

/** A chart that draws something. */
export type Drawn = Exclude<Chart, { kind: 'none' }>;
type Of<K extends Drawn['kind']> = Extract<Drawn, { kind: K }>;
type Plotted = Of<'columns' | 'line' | 'stack'>;

/** Opens the list behind a number: the row, the column and the name of the row. */
export type OpenNumber = (row: string, col: string, who: string) => void;

/** Props of `Drawing`. */
export interface DrawingProps {
  chart: Drawn;
  width: number;
  /** For the line, the columns and the pie; the bars grow with their rows. */
  height: number;
  label: string;
  /** Width of one letter of a label in px (the letters of the screen or of the paper). */
  letter: number;
  onOpen?: OpenNumber;
}
type With<C extends Drawn> = DrawingProps & { chart: C };

/** The widest column of «Στήλες», px. */
const COL_W = 36;
/** The biggest radius of the pie, px. */
const PIE_R = 130;

/** A number as the page writes it. */
const written = (c: Drawn) => (v: number) => fmtCell(v, c.dec, c.signed, c.pct);

const longest = (labels: string[]): number => labels.reduce((n, l) => Math.max(n, l.length), 0);

/** The keys in the order of the colours, so a series keeps its colour when another is left out. */
const slotKeys = (series: ChartSeries[]): string[] =>
  [1, 2, 3, 4].map((slot) => series.find((s) => s.slot === slot)?.id ?? 'free' + slot);

const seriesValues = (series: ChartSeries[], rows: ChartRow[]) =>
  series.map((s, i) => ({ key: s.id, name: s.name, values: rows.map((r) => r.values[i].value) }));

function Bars({ chart, width, label, letter, onOpen }: With<Of<'bars'>>) {
  const labelWidth = Math.max(
    36,
    Math.min(Math.round(width * 0.45), Math.round(longest(chart.rows.map((r) => r.label)) * letter) + 16),
  );
  const open = (row: number, series: number) =>
    onOpen?.(chart.rows[row].key, chart.series[series].id, chart.rows[row].who);
  if (chart.series.length > 1)
    return (
      <BarGroups
        ariaLabel={label}
        width={width}
        labelWidth={labelWidth}
        series={chart.series.map((s) => ({ key: s.id, name: s.name, slot: s.slot }))}
        rows={chart.rows.map((r) => ({
          key: r.key,
          label: r.label,
          values: r.values.map((v) => ({ value: v.value ?? 0, text: v.text, press: v.press })),
        }))}
        onPick={onOpen && open}
      />
    );
  return (
    <BarList
      bare
      ariaLabel={label}
      width={width}
      labelWidth={labelWidth}
      slot={chart.series[0].slot}
      average={chart.mean?.value}
      averageText={chart.mean?.text}
      onPick={onOpen && ((p: PickInfo) => open(p.index, 0))}
      rows={chart.rows.map((r) => ({
        key: r.key,
        label: r.label,
        value: r.values[0].value ?? 0,
        text: r.values[0].text,
        press: r.values[0].press,
      }))}
    />
  );
}

function Line({ chart, width, height, label, onOpen }: With<Plotted>) {
  const values = chart.rows.flatMap((r) => r.values.map((v) => v.value));
  const low = values.reduce<number>((m, v) => (v !== null && v < m ? v : m), 0);
  const t = chart.today;
  const later = t >= 0 && t < chart.rows.length - 1 ? { from: t, mark: 'σήμερα' } : undefined;
  const one = chart.series.length === 1;
  return (
    <LineChart
      bare
      ariaLabel={label}
      labels={chart.rows.map((r) => r.label)}
      series={seriesValues(chart.series, chart.rows)}
      keys={slotKeys(chart.series)}
      endDay={one}
      plainEnds={!one}
      lone
      later={later}
      format={written(chart)}
      unit={chart.pct ? '%' : ''}
      yMin={low < 0 ? -niceTicks(-low).max : undefined}
      width={width}
      height={height}
      onPick={
        onOpen &&
        ((p) => {
          // one press on a day: the first series that has a list there
          const row = chart.rows[p.index];
          const at = row?.values.findIndex((v) => v.press) ?? -1;
          if (at >= 0) onOpen(row.key, chart.series[at].id, row.who);
        })
      }
    />
  );
}

/** Up to this many columns they fit the box: they get narrower and a long name wraps. */
const FIT_COLS = 12;

/** A width that keeps every label of the columns: the box scrolls sideways when it must. */
const wideEnough = (width: number, labels: string[], letter: number): number =>
  Math.max(width, labels.length * (longest(labels) * letter + 8) + 48);

function Columns({ chart, width, height, label, letter, onOpen }: With<Plotted>) {
  const labels = chart.rows.map((r) => r.label);
  const stack = chart.kind === 'stack';
  const many = chart.series.length > 1;
  const at = (i: number, id?: string) => {
    const k = chart.series.findIndex((s) => s.id === id);
    return k < 0 ? chart.rows[i].total : chart.rows[i].values[k];
  };
  const col = (id?: string) => id ?? chart.head.chosen[0].id;
  return (
    <ColumnChart
      bare
      ariaLabel={label}
      categories={labels}
      series={seriesValues(chart.series, chart.rows)}
      keys={slotKeys(chart.series)}
      stacked={stack || !many}
      format={written(chart)}
      axisUnit={chart.pct ? '%' : ''}
      colWidth={COL_W}
      fit
      // days («01/12») are thinned by the chart; names must all stay
      width={
        labels.length <= FIT_COLS || labels.every((l) => l.length <= 5) ? width : wideEnough(width, labels, letter)
      }
      wrapLetter={labels.length <= FIT_COLS && labels.some((l) => l.length > 5) ? letter : undefined}
      height={height}
      pickSegments={stack || many}
      canPick={(i, id) => !!(stack ? at(i, id) : chart.rows[i].values[0])?.press}
      onPick={onOpen && ((p) => onOpen(chart.rows[p.index].key, col(p.seriesKey), chart.rows[p.index].who))}
    />
  );
}

function Pie({ chart, width, height, label, onOpen }: With<Of<'pie'>>) {
  const radius = Math.max(60, Math.min(PIE_R, Math.floor(height / 2) - 36));
  return (
    <PieChart
      bare
      ariaLabel={label}
      width={width}
      height={radius * 2 + 72}
      radius={radius}
      format={written(chart)}
      parts={chart.slices.map((s) => ({
        key: s.key,
        label: s.label,
        value: s.value ?? 0,
        slot: s.slot,
        press: s.press,
      }))}
      onPick={
        onOpen &&
        ((p) => {
          const s = chart.slices.find((x) => x.key === p.seriesKey);
          if (s) onOpen(s.row, s.col, s.who);
        })
      }
    />
  );
}

function Counted({ chart, width, height, label, letter }: With<Of<'count'>>) {
  const labels = chart.buckets.map((b) => b.label);
  return (
    <ColumnChart
      bare
      ariaLabel={label}
      categories={labels}
      series={[{ key: 'n', name: 'Στρατιώτες', values: chart.buckets.map((b) => b.n) }]}
      width={wideEnough(width, labels, letter)}
      height={height}
    />
  );
}

/** The chart of `props.chart`. */
export function Drawing(props: DrawingProps) {
  const { chart } = props;
  if (chart.kind === 'bars') return <Bars {...props} chart={chart} />;
  if (chart.kind === 'line') return <Line {...props} chart={chart} />;
  if (chart.kind === 'count') return <Counted {...props} chart={chart} />;
  if (chart.kind === 'pie') return <Pie {...props} chart={chart} />;
  return <Columns {...props} chart={chart} />;
}
