// «Γράφημα»: the two lines of choices, the sentence and the drawing, in the place of the table.
//
// Purpose: `ChartView` (loaded on demand, so the table does not wait for the chart kit).
// Does NOT: ask the engine (it draws the answer of the table) or keep its choices (model/useChart.ts).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-chart-screen.test.ts.
import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { ColDef, TableAnswer, TableDef } from '../../../../../core/tableview';
import { useStore } from '../../../../shared/model';
import { chartOf, type Chart } from '../../model/chart';
import { ChartHead } from './ChartHead';
import type { Grid } from '../../model/grid';
import { shownSentence } from '../../model/shownWords';
import type { ChartState } from '../../model/useChart';
import { Drawing, type OpenNumber } from './Drawing';

/** Props of `ChartView`. */
export interface ChartViewProps {
  def: TableDef;
  answer: TableAnswer;
  grid: Grid;
  cols: ColDef[];
  viewId: string;
  state: ChartState;
  /** The name of the view, read for the picture. */
  title: string;
  busy: boolean;
  dim: boolean;
  onOpen: OpenNumber;
}

/** Room inside the box, around the drawing (px). */
const PAD = 48;
/** The legend above two or more series takes its own height (px). */
const LEGEND = 28;
/** The size before the box is measured, and in tests. */
const DEFAULT = { w: 800, h: 320, ls: 1 };

/** The inner size of the box and the scale of the letters. */
function useBox(ref: RefObject<HTMLDivElement | null>) {
  const [size, setSize] = useState(DEFAULT);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const head = el.querySelector<HTMLElement>('.tv__chart-top')?.offsetHeight ?? 0;
      const ls = Number.parseFloat(getComputedStyle(el).getPropertyValue('--ls')) || 1;
      if (!el.clientWidth) return;
      setSize({ w: el.clientWidth - PAD, h: Math.max(240, el.clientHeight - head - PAD), ls });
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const seen = new ResizeObserver(measure);
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return size;
}

/** «Δες τον πίνακα». */
function ToTable({ state }: { state: ChartState }) {
  return (
    <button type="button" className="tv__link" onClick={() => state.show(false)}>
      Δες τον πίνακα
    </button>
  );
}

const legendOf = (chart: Exclude<Chart, { kind: 'none' }>): boolean => 'series' in chart && chart.series.length > 1;

/** The chart in the place of the table. */
export function ChartView(p: ChartViewProps) {
  const box = useRef<HTMLDivElement>(null);
  const size = useBox(box);
  const { settings } = useStore().state;
  const chart = chartOf(p.def, p.answer, p.grid, p.cols, p.state.look, p.viewId);
  return (
    <div className={'tv__box tv__chart' + (p.dim ? ' tv__box--dim' : '')} ref={box} aria-busy={p.busy}>
      <div className="tv__chart-top">
        {chart.head && <ChartHead chart={{ ...chart, head: chart.head }} state={p.state} />}
        {chart.kind !== 'none' && chart.means && <p className="tv__chart-means">{shownSentence(settings, chart.means)}</p>}
      </div>
      {chart.kind === 'none' ? (
        <p className="tv__chart-none">
          {chart.why} <ToTable state={p.state} />
        </p>
      ) : (
        <Drawing
          chart={chart}
          width={size.w}
          height={legendOf(chart) ? size.h - LEGEND : size.h}
          letter={7.5 * size.ls}
          label={[chart.name, ...(chart.name ? [] : chart.head.chosen.map((c) => c.name)), p.title]
            .filter(Boolean)
            .join(' · ')}
          onOpen={p.onOpen}
        />
      )}
      {chart.kind === 'bars' && chart.more > 0 && (
        <p className="tv__chart-more">
          και {chart.more} ακόμα. <ToTable state={p.state} />
        </p>
      )}
    </div>
  );
}
