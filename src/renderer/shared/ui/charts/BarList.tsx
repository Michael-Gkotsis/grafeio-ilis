// Ranked horizontal bars: a name, a bar and the value at the bar end; an optional average line.
// Purpose: `BarList` answers «who is first, who is last». One series, one colour; the bars sit on the left axis.
// Does NOT: sort the rows (the caller ranks them) or colour by value.
// Owner layer: renderer/shared/ui/charts. Why: thin bars with 4 px rounded ends anchored to the baseline, values as
//   text at the end so no scale has to be read.
// Covering test: test/charts-render.test.tsx.
import { ChartFrame } from './ChartFrame';
import { slotClass, type Slot } from './model/series';
import { fmtNum, linearMap, round1 } from './model/scale';
import type { TableData } from './model/tables';
import { useMarks, type Marks, type PickInfo } from './useChartTip';
import { ChartTip } from './ChartTip';

/** A row of the list. */
export interface BarRow {
  key: string;
  label: string;
  value: number;
  /** The value as the page writes it (default: the number in the Greek style). */
  text?: string;
  /** False: no press on this row (default true when `onPick` is given). */
  press?: boolean;
}

/** Props of `BarList`. */
export interface BarListProps {
  rows: BarRow[];
  title?: string;
  sub?: string;
  /** Starts on the table view (print, tests). */
  initialTable?: boolean;
  /** Average line, labelled «Μ.Ο. 5,3». */
  average?: number;
  /** Unit written after the value in the tooltip («υπηρεσίες»). */
  unit?: string;
  /** Called with the row when the user presses a bar or its number. */
  onPick?: (info: PickInfo) => void;
  width?: number;
  labelWidth?: number;
  /** The text of the average line's number. */
  averageText?: string;
  /** Without the card and its «Πίνακας» switch. */
  bare?: boolean;
  /** Read for the whole picture. */
  ariaLabel?: string;
  /** The colour of the bars (default the first). */
  slot?: Slot;
}

const STEP = 28;
const BAR = 16;
const VAL_W = 40;

interface RowMarkProps {
  row: BarRow;
  y: number;
  /** Bar length in px; 0 draws no bar. A bar is at least 8 px so its 4 px rounded end still draws. */
  w: number;
  geo: { width: number; labelWidth: number; zero: number };
  /** Value text with its unit. */
  text: string;
  mark: Marks['mark'];
  info: PickInfo;
  slot: Slot;
}

const shownValue = (r: BarRow): string => r.text ?? fmtNum(r.value);
const textOf = (r: BarRow, unit: string): string => `${shownValue(r)}${unit ? ` ${unit}` : ''}`;

/** A bar from the zero line `x0`, `w` long, to the right, or to the left for a negative value; 4 px rounded end. */
export function barPath(x0: number, y: number, w: number, left: boolean, tall: number = BAR): string {
  const [d, s] = left ? [-1, 1] : [1, 0];
  return `M${x0} ${y}h${d * (w - 4)}a4 4 0 0 ${s ? 0 : 1} ${d * 4} 4v${tall - 8}a4 4 0 0 ${s ? 0 : 1} ${-d * 4} 4h${-d * (w - 4)}z`;
}

/** One row: name, bar, value; a hit rectangle over the whole row gives the tooltip and the press. */
function BarRowMark({ row, y, w, geo, text, mark, info, slot }: RowMarkProps) {
  const lab = geo.labelWidth;
  const left = row.value < 0;
  const end = geo.zero + (left ? -w : w);
  return (
    <g
      className="chart__mark"
      {...mark({ title: row.label, rows: [{ text }] }, `${row.label}: ${text}`, info, row.press)}
    >
      <rect className="chart__hit" x={0} y={y - 5} width={geo.width} height={STEP} />
      <text className="chart__lab" x={lab - 8} y={y + BAR - 4} textAnchor="end">
        {row.label}
      </text>
      {w > 0 && <path className={`chart__fill ${slotClass(slot)}`} d={barPath(geo.zero, y, w, left)} />}
      <text className="chart__val" x={end + (left ? -6 : 6)} y={y + BAR - 4} textAnchor={left ? 'end' : undefined}>
        {shownValue(row)}
      </text>
    </g>
  );
}

/** Rows → bars. Zero rows draw an empty axis (the caller shows its own empty note). */
export function BarList({
  rows,
  title,
  sub,
  initialTable,
  average,
  unit = '',
  onPick,
  width = 520,
  labelWidth = 150,
  averageText,
  bare,
  ariaLabel,
  slot = 1,
}: BarListProps) {
  const { ref, tip, mark } = useMarks(onPick);
  const h = rows.length * STEP + 28;
  const top = Math.max(0, average ?? 0, ...rows.map((r) => r.value));
  const bottom = Math.min(0, average ?? 0, ...rows.map((r) => r.value));
  // why the space at the left: the number of a negative bar stands left of its end
  const scale = linearMap(bottom, top || (bottom ? 0 : 1), bottom ? VAL_W : 0, width - labelWidth - VAL_W);
  const x = (v: number): number => round1(scale(v));
  const zero = labelWidth + x(0);
  const table: TableData = {
    head: ['Όνομα', unit ? `Τιμή (${unit})` : 'Τιμή'],
    rows: rows.map((r) => [r.label, shownValue(r)]),
  };
  return (
    <ChartFrame title={title} sub={sub} initialTable={initialTable} table={table} bare={bare}>
      <div className="chart__plot" ref={ref}>
        <svg
          className="chart__svg"
          viewBox={`0 0 ${width} ${h}`}
          width={width}
          role="img"
          aria-label={ariaLabel ?? title ?? 'Οριζόντιες ράβδοι'}
        >
          <line className="chart__axis" x1={zero} y1={18} x2={zero} y2={h - 4} />
          {/* the average goes under the bars, so a number at a bar end is never crossed by the line */}
          {average != null && (
            <g>
              <line
                className="chart__ref"
                x1={labelWidth + x(average)}
                y1={16}
                x2={labelWidth + x(average)}
                y2={h - 4}
              />
              <text className="chart__tick" x={labelWidth + x(average)} y={11} textAnchor="middle">
                {`Μ.Ο. ${averageText ?? fmtNum(average)}`}
              </text>
            </g>
          )}
          {rows.map((r, i) => (
            <BarRowMark
              key={r.key}
              row={r}
              y={22 + i * STEP}
              w={r.value !== 0 ? Math.max(8, Math.abs(x(r.value) - x(0))) : 0}
              geo={{ width, labelWidth, zero }}
              text={textOf(r, unit)}
              mark={mark}
              slot={slot}
              info={{ category: r.label, index: i, seriesKey: r.key, value: r.value }}
            />
          ))}
        </svg>
        <ChartTip tip={tip} />
      </div>
    </ChartFrame>
  );
}
