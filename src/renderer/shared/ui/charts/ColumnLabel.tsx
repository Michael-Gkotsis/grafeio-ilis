// The name under one column: on one line, or wrapped on two and then cut.
// Purpose: `ColumnLabel`. A cut name has its full text in the tip.
// Does NOT: choose the width of a column or which names show (ColumnChart).
// Owner layer: renderer/shared/ui/charts. Why: a long name must not make the chart wider than its box.
// Covering test: test/charts-render.test.ts.
import { wrapLabel } from './model/labels';
import { round1 } from './model/scale';

/** Height of a second line of a name, px. */
export const LINE = 13;

/** Props of `ColumnLabel`. */
export interface ColumnLabelProps {
  text: string;
  x: number;
  /** The baseline of the last line, px. */
  y: number;
  /** Width of one letter, px; missing = one line, never cut. */
  letter?: number;
  /** The room of the name, px. */
  room: number;
}

/** The name, centred on `x`. */
export function ColumnLabel({ text, x, y, letter, room }: ColumnLabelProps) {
  if (!letter)
    return (
      <text className="chart__tick" x={x} y={y} textAnchor="middle">
        {text}
      </text>
    );
  const { lines, cut } = wrapLabel(text, Math.floor((room - 4) / letter));
  return (
    <text className="chart__tick" x={x} y={round1(y - LINE)} textAnchor="middle" data-tip={cut ? text : undefined}>
      {lines.map((l, i) => (
        <tspan key={i ? 'under' : 'over'} x={x} dy={i ? LINE : 0}>
          {l}
        </tspan>
      ))}
    </text>
  );
}
