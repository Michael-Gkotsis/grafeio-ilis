// The chart of a card of «Σήμερα»: the drawing of the page at the width of the card.
//
// Purpose: `TodayChart`.
// Does NOT: offer the choices of the chart or open a list (the name of the card opens the view).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-today-screen.test.ts.
import { useRef } from 'react';
import type { Chart } from '../../model/chart';
import { moreWords } from '../../model/todayTable';
import { Drawing } from '../chart/Drawing';
import { useWidth } from './useWidth';

/** Height of the line, the columns and the pie, px. */
const HEIGHT = 250;
/** The legend above two or more series takes its own height, px. */
const LEGEND = 28;
/** The most rows of bars in a card. */
const BARS = 8;
/** The size before the box is measured, and in tests. */
const WIDTH = 500;

/** The drawing, or the sentence that says why there is none. */
export function TodayChart({ chart, label, onOpen }: { chart: Chart; label: string; onOpen: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box) || WIDTH;
  const ls = box.current ? Number.parseFloat(getComputedStyle(box.current).getPropertyValue('--ls')) || 1 : 1;
  const bars = chart.kind === 'bars' ? chart : null;
  const drawn = bars ? { ...bars, rows: bars.rows.slice(0, BARS) } : chart;
  const rest = bars ? bars.rows.length + bars.more - Math.min(BARS, bars.rows.length) : 0;
  const series = drawn.kind !== 'none' && 'series' in drawn ? drawn.series.length : 0;
  return (
    <>
      <div className="tvt__chart" ref={box}>
        {drawn.kind === 'none' ? (
          <p className="tvt__say">{drawn.why}</p>
        ) : (
          <Drawing
            chart={drawn}
            width={width}
            height={series > 1 ? HEIGHT - LEGEND : HEIGHT}
            letter={7.5 * ls}
            label={label}
          />
        )}
      </div>
      {rest > 0 && (
        <button type="button" className="tvt__more" onClick={onOpen}>
          {moreWords('line', rest)}
        </button>
      )}
    </>
  );
}
