// The name under one column: on one line, or wrapped on up to three and then cut.
// Purpose: `ColumnLabel`. A cut name has its full text in the tip.
// Does NOT: choose the width of a column or which names show (ColumnChart).
// Owner layer: renderer/shared/ui/charts. Why: a long name must not make the chart wider than its box.
// Covering test: test/charts-render.test.ts.
import { wrapLabel } from './model/labels';
import { round1 } from './model/scale';

/** Height of a second line of a name, px. */
export const LINE = 13;
/** The lines a name has always room for, and the most a long name can take. */
const LINES = 2;
const MAX_LINES = 3;

const charsIn = (room: number, letter: number): number => Math.floor((room - 4) / letter);

/** The lines the names of one chart need: two, or three when one of them does not fit on two. */
export const labelLines = (texts: string[], room: number, letter: number): number =>
  Math.max(LINES, ...texts.map((t) => wrapLabel(t, charsIn(room, letter), MAX_LINES).lines.length));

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
  /** The lines kept for the names of the chart (`labelLines`). */
  rows?: number;
}

/** The name, centred on `x`. */
export function ColumnLabel({ text, x, y, letter, room, rows = LINES }: ColumnLabelProps) {
  if (!letter)
    return (
      <text className="chart__tick" x={x} y={y} textAnchor="middle">
        {text}
      </text>
    );
  const { lines, cut } = wrapLabel(text, charsIn(room, letter), rows);
  return (
    <text
      className="chart__tick"
      x={x}
      y={round1(y - LINE * (rows - 1))}
      textAnchor="middle"
      data-tip={cut ? text : undefined}
    >
      {lines.map((l, i) => (
        <tspan // biome-ignore lint/suspicious/noArrayIndexKey: a line has no identity but its place
          key={i}
          x={x}
          dy={i ? LINE : 0}
        >
          {l}
        </tspan>
      ))}
    </text>
  );
}
