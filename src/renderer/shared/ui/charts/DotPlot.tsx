// Two dots for each row, joined by a line: «πριν» and «τώρα».
// Purpose: `DotPlot` shows how each row moved between two columns (two months, two periods): the first dot is `chart-2`, the
//   second the strong one. The axis starts at 0 unless `near` is on; then its first tick says «από 80%» and a note says it again.
// Does NOT: pick the two columns (the screen gives the first and the last), sort the rows or fold anything.
// Owner layer: renderer/shared/ui/charts. Why: a small move on an axis that starts near the values looks like a big one; the
//   default is the honest scale (Michael Q5) and a near scale always says where it starts.
// Covering test: test/analyses-chart-kinds-render.test.ts.
import { ChartFrame, Legend } from './ChartFrame';
import { ChartTip } from './ChartTip';
import { dotsDomain, type DotsAxis } from './model/dots';
import { fmtNum, linearMap, round1 } from './model/scale';
import { slotClass, type Slot } from './model/series';
import type { TableData } from './model/tables';
import { useMarks, type Marks, type PickInfo } from './useChartTip';

/** A row: two numbers (null = no value). */
export interface DotRow {
  key: string;
  label: string;
  before: number | null;
  now: number | null;
}

/** Props of `DotPlot`. */
export interface DotPlotProps {
  rows: DotRow[];
  /** The names of the two moments (the column labels: «Σεπ», «Δεκ»). */
  beforeName: string;
  nowName: string;
  /** The series keys of the two columns, given back by `onPick` as `seriesKey`. */
  beforeKey?: string;
  nowKey?: string;
  /** True = the axis starts near the smallest value (and says so). */
  near?: boolean;
  title?: string;
  sub?: string;
  /** Starts on the table view (print, tests). */
  initialTable?: boolean;
  /** The text after a number: '%' or a word. */
  unit?: string;
  onPick?: (info: PickInfo) => void;
  width?: number;
  labelWidth?: number;
}

const STEP = 30;
const TOP = 12;
const RIGHT = 24;
const BEFORE: Slot = 2;
const NOW: Slot = 1;
const suffix = (unit: string): string => (unit === '%' ? '%' : '');

interface DotProps {
  cx: number;
  cy: number;
  slot: Slot;
  mark: Marks['mark'];
  title: string;
  text: string;
  info: PickInfo;
}
/** One dot with a round hit area, so a press and a tooltip work on a small mark. */
function Dot({ cx, cy, slot, mark, title, text, info }: DotProps) {
  return (
    <g className="chart__mark" {...mark({ title, rows: [{ text, slot }] }, `${title}: ${text}`, info)}>
      <circle className="chart__hit" cx={cx} cy={cy} r={12} />
      <circle className={`chart__dot ${slotClass(slot)}`} cx={cx} cy={cy} r={6} />
    </g>
  );
}

interface RowMarkProps {
  row: DotRow;
  index: number;
  cy: number;
  x: (v: number) => number;
  labelWidth: number;
  names: { before: string; now: string; beforeKey: string; nowKey: string };
  word: (v: number | null) => string;
  mark: Marks['mark'];
}
/** One row: its name, the line between its dots and the two dots (a missing value draws no dot and no line). */
function DotRowMark({ row: r, index: i, cy, x, labelWidth, names, word, mark }: RowMarkProps) {
  return (
    <g>
      <text className="chart__lab" x={labelWidth - 8} y={cy + 4} textAnchor="end">
        {r.label}
      </text>
      {r.before != null && r.now != null && (
        <line className="chart__link" x1={round1(x(r.before))} x2={round1(x(r.now))} y1={cy} y2={cy} />
      )}
      {r.before != null && (
        <Dot
          cx={round1(x(r.before))}
          cy={cy}
          slot={BEFORE}
          mark={mark}
          title={r.label}
          text={`${names.before}: ${word(r.before)}`}
          info={{ category: r.label, index: i, seriesKey: names.beforeKey, value: r.before }}
        />
      )}
      {r.now != null && (
        <Dot
          cx={round1(x(r.now))}
          cy={cy}
          slot={NOW}
          mark={mark}
          title={r.label}
          text={`${names.now}: ${word(r.now)}`}
          info={{ category: r.label, index: i, seriesKey: names.nowKey, value: r.now }}
        />
      )}
    </g>
  );
}

/** The vertical grid lines and the numbers under them; with a near axis the first number says «από X». */
function DotAxis({ axis, x, base, sfx }: { axis: DotsAxis; x: (v: number) => number; base: number; sfx: string }) {
  return (
    <>
      {axis.ticks.map((t, k) => {
        const first = k === 0 && axis.from != null;
        return (
          <g key={t}>
            <line className="chart__grid" x1={round1(x(t))} x2={round1(x(t))} y1={TOP - 4} y2={base} />
            <text className="chart__tick" x={round1(x(t))} y={base + 16} textAnchor={first ? 'start' : 'middle'}>
              {first ? `από ${fmtNum(t)}${sfx}` : `${fmtNum(t)}${sfx}`}
            </text>
          </g>
        );
      })}
    </>
  );
}

/** The plot. */
export function DotPlot({
  rows,
  beforeName,
  nowName,
  beforeKey = 'before',
  nowKey = 'now',
  near = false,
  title,
  sub,
  initialTable,
  unit = '',
  onPick,
  width = 520,
  labelWidth = 120,
}: DotPlotProps) {
  const { ref, tip, mark } = useMarks(onPick);
  const sfx = suffix(unit);
  const values = rows.flatMap((r) => [r.before, r.now]).filter((v): v is number => v != null);
  const axis = dotsDomain(values, unit, near);
  const h = TOP + rows.length * STEP + 30;
  const x = linearMap(axis.min, axis.max, labelWidth, width - RIGHT);
  const base = TOP + rows.length * STEP;
  const word = (v: number | null): string => (v == null ? '–' : `${fmtNum(v)}${sfx || (unit ? ` ${unit}` : '')}`);
  const table: TableData = {
    head: ['Όνομα', beforeName, nowName],
    rows: rows.map((r) => [r.label, word(r.before), word(r.now)]),
  };
  return (
    <ChartFrame title={title} sub={sub} initialTable={initialTable} table={table}>
      <Legend
        items={[
          { key: 'before', name: beforeName, slot: BEFORE },
          { key: 'now', name: nowName, slot: NOW },
        ]}
      />
      <div className="chart__plot" ref={ref}>
        <svg
          className="chart__svg"
          viewBox={`0 0 ${width} ${h}`}
          width={width}
          role="img"
          aria-label={title ?? 'Σημεία'}
        >
          <DotAxis axis={axis} x={x} base={base} sfx={sfx} />
          <line className="chart__axis" x1={labelWidth} x2={width - RIGHT} y1={base} y2={base} />
          {rows.map((r, i) => (
            <DotRowMark
              key={r.key}
              row={r}
              index={i}
              cy={TOP + i * STEP + STEP / 2}
              x={x}
              labelWidth={labelWidth}
              names={{ before: beforeName, now: nowName, beforeKey, nowKey }}
              word={word}
              mark={mark}
            />
          ))}
        </svg>
        <ChartTip tip={tip} />
      </div>
      {axis.from != null && (
        <p className="chart__note">
          Ο άξονας ξεκινά από {fmtNum(axis.from)}
          {sfx}, όχι από 0.
        </p>
      )}
    </ChartFrame>
  );
}
