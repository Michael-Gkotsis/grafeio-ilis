// A pie of 2 to 5 parts of ONE total, with the name and the percent written at each slice.
// Purpose: `PieChart` for «τι μέρος του συνόλου είναι το καθένα»: only a few parts (more than five cannot be told apart), each
//   slice in a categorical colour in the order of the parts, the percent written next to it (never only a colour or a tooltip).
// Does NOT: decide whether a pie fits (the screen does: 2 to 5 positive parts), sort the parts, or fold a 6th part.
// Owner layer: renderer/shared/ui/charts. Why: the shares must add to 100 and the numbers must be readable without a mouse:
//   the labels carry the name and the percent, the tooltip the number, the table view all of it.
// Covering test: test/analyses-chart-kinds-render.test.ts.
import { ChartFrame } from './ChartFrame';
import { ChartTip } from './ChartTip';
import { spreadLabels } from './model/labels';
import { pieSlices, type PiePart, type Slice } from './model/pie';
import { fmtNum, round1 } from './model/scale';
import { slotClass, type Slot } from './model/series';
import type { TableData } from './model/tables';
import { useMarks, type PickInfo } from './useChartTip';

/** Props of `PieChart`. */
export interface PieChartProps {
  parts: PiePart[];
  title?: string;
  sub?: string;
  /** Starts on the table view (print, tests). */
  initialTable?: boolean;
  /** Words after a number in the tooltip («στρατιώτες»). */
  unit?: string;
  /** Called with the part when the user presses a slice. */
  onPick?: (info: PickInfo) => void;
  width?: number;
  height?: number;
}

/** The colour of the part at `index`: the four categorical colours, then the quiet one (a pie has 5 parts at most). */
const SLOTS: Slot[] = [1, 2, 3, 4, 'other'];
const R = 80;
const LINE = 16;
const pctText = (p: number): string => `${fmtNum(p)}%`;

function Wedge({ s, unit, mark }: { s: Slice; unit: string; mark: ReturnType<typeof useMarks>['mark'] }) {
  const text = `${fmtNum(s.value)}${unit ? ` ${unit}` : ''} (${pctText(s.pct)})`;
  const info: PickInfo = { category: s.label, index: s.index, seriesKey: s.key, value: s.value };
  return (
    <g
      className="chart__mark"
      {...mark({ title: s.label, rows: [{ text, slot: SLOTS[s.index] }] }, `${s.label}: ${text}`, info)}
    >
      <path className={`chart__slice ${slotClass(SLOTS[s.index])}`} d={s.path} />
    </g>
  );
}

/** The pie. No parts with a value draws an empty frame (the caller shows its own note). */
export function PieChart({
  parts,
  title,
  sub,
  initialTable,
  unit = '',
  onPick,
  width = 480,
  height = 230,
}: PieChartProps) {
  const { ref, tip, mark } = useMarks(onPick);
  const cx = width / 2;
  const cy = height / 2;
  const slices = pieSlices(parts, cx, cy, R);
  // why: two small neighbours would write their names on top of each other: each side of the pie spreads its own labels
  const place = (right: boolean): Map<number, number> => {
    const side = slices.filter((s) => s.right === right);
    const ys = spreadLabels(
      side.map((s) => s.ly),
      LINE,
      12,
      height - 8,
    );
    return new Map(side.map((s, k) => [s.index, round1(ys[k])]));
  };
  const rightY = place(true);
  const leftY = place(false);
  const table: TableData = {
    head: ['Κομμάτι', unit ? `Τιμή (${unit})` : 'Τιμή', 'Ποσοστό'],
    rows: slices.map((s) => [s.label, fmtNum(s.value), pctText(s.pct)]),
  };
  return (
    <ChartFrame title={title} sub={sub} initialTable={initialTable} table={table}>
      <div className="chart__plot" ref={ref}>
        <svg
          className="chart__svg"
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          role="img"
          aria-label={title ?? 'Πίτα'}
        >
          {slices.map((s) => (
            <Wedge key={s.key} s={s} unit={unit} mark={mark} />
          ))}
          {slices.map((s) => (
            <text
              key={s.key}
              className="chart__lab"
              x={s.lx + (s.right ? 4 : -4)}
              y={(s.right ? rightY : leftY).get(s.index)}
              textAnchor={s.right ? 'start' : 'end'}
            >
              {`${s.label} ${pctText(s.pct)}`}
            </text>
          ))}
        </svg>
        <ChartTip tip={tip} />
      </div>
    </ChartFrame>
  );
}
