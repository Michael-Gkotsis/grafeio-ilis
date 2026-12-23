// The picture of a chart model: the kit's bars, line or columns, at a given width and height.
//
// Purpose: `Drawing` is used by the screen (ChartView) and by the picture of the file (paperSvg.tsx).
// Does NOT: choose a column or count (model/chart.ts), or draw its own SVG.
// Owner layer: renderer/pages/tableview. Why: one drawing, so the file shows what the screen shows.
// Covering test: test/tableview-chart-screen.test.ts.
import { fmtCell } from '../../../../../core/tableview';
import { BarList, ColumnChart, LineChart, niceTicks, type PickInfo } from '../../../../shared/ui/charts';
import type { Chart } from '../../model/chart';

/** A chart that draws something. */
export type Drawn = Exclude<Chart, { kind: 'none' }>;

/** Opens the list behind a number: the row, the column and the name of the row. */
export type OpenNumber = (row: string, col: string, who: string) => void;

/** Props of `Drawing`. */
export interface DrawingProps {
  chart: Drawn;
  width: number;
  /** For the line and the columns; the bars grow with their rows. */
  height: number;
  label: string;
  /** Width of one letter of a label in px (the letters of the screen or of the paper). */
  letter: number;
  onOpen?: OpenNumber;
}

/** A number as the page writes it. */
const written = (c: Drawn) => (v: number) => fmtCell(v, c.dec, c.signed, c.pct);

const longest = (labels: string[]): number => labels.reduce((n, l) => Math.max(n, l.length), 0);

function Bars({ chart, width, label, letter, onOpen }: DrawingProps & { chart: Extract<Drawn, { kind: 'bars' }> }) {
  const labelWidth = Math.min(
    Math.round(width * 0.45),
    Math.round(longest(chart.bars.map((b) => b.label)) * letter) + 16,
  );
  const pick = (p: PickInfo) => {
    const bar = chart.bars.find((b) => b.key === p.seriesKey);
    if (bar) onOpen?.(bar.key, chart.col.id, bar.who);
  };
  return (
    <BarList
      bare
      ariaLabel={label}
      width={width}
      labelWidth={Math.max(36, labelWidth)}
      average={chart.mean?.value}
      averageText={chart.mean?.text}
      onPick={onOpen ? pick : undefined}
      rows={chart.bars.map((b) => ({ key: b.key, label: b.label, value: b.value ?? 0, text: b.text, press: b.press }))}
    />
  );
}

function Line({ chart, width, height, label, onOpen }: DrawingProps & { chart: Extract<Drawn, { kind: 'line' }> }) {
  const values = chart.points.map((p) => p.value);
  const low = values.reduce<number>((m, v) => (v !== null && v < m ? v : m), 0);
  const t = chart.today;
  const later = t >= 0 && t < chart.points.length - 1 ? { from: t, mark: 'σήμερα' } : undefined;
  return (
    <LineChart
      bare
      ariaLabel={label}
      labels={chart.points.map((p) => p.label)}
      series={[{ key: chart.col.id, name: chart.col.name, values }]}
      endDay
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
          const point = chart.points[p.index];
          if (point?.press) onOpen(point.key, chart.col.id, point.who);
        })
      }
    />
  );
}

/** A width that keeps every label of the columns: the box scrolls sideways when it must. */
const wideEnough = (width: number, labels: string[], letter: number): number =>
  Math.max(width, labels.length * (longest(labels) * letter + 8) + 48);

function Counted({ chart, width, height, label, letter }: DrawingProps & { chart: Extract<Drawn, { kind: 'count' }> }) {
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

function Parts({
  chart,
  width,
  height,
  label,
  letter,
  onOpen,
}: DrawingProps & { chart: Extract<Drawn, { kind: 'parts' }> }) {
  const labels = chart.rows.map((r) => r.label);
  const at = (i: number, series?: string) => {
    const k = chart.parts.findIndex((p) => p.id === series);
    return k < 0 ? chart.rows[i] : chart.rows[i].parts[k];
  };
  return (
    <ColumnChart
      bare
      ariaLabel={label}
      categories={labels}
      series={chart.parts.map((p, k) => ({ key: p.id, name: p.name, values: chart.rows.map((r) => r.parts[k].value) }))}
      keys={chart.parts.map((p) => p.id)}
      format={written(chart)}
      width={wideEnough(width, labels, letter)}
      height={height}
      pickSegments
      canPick={(i, series) => at(i, series).press}
      onPick={onOpen && ((p) => onOpen(chart.rows[p.index].key, p.seriesKey ?? chart.col.id, chart.rows[p.index].who))}
    />
  );
}

/** The chart of `props.chart`. */
export function Drawing(props: DrawingProps) {
  const { chart } = props;
  if (chart.kind === 'bars') return <Bars {...props} chart={chart} />;
  if (chart.kind === 'line') return <Line {...props} chart={chart} />;
  if (chart.kind === 'count') return <Counted {...props} chart={chart} />;
  return <Parts {...props} chart={chart} />;
}
