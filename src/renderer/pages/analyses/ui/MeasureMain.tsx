// The number card of the page of a measure: the big number, the change and the blue sentence (mockup B, first card).
//
// Purpose: `MeasureMain` draws the number WITH its day («15/12», or «στο διάστημα»), the change and the context, and the
//   blue sentence (`infoSentence`). The chart of the days is the next row (ui/MeasureChart.tsx).
// Does NOT: ask (MeasurePage.tsx), draw the chart or choose what to compare.
// Owner layer: renderer/pages/analyses. Why: no answer = «Χωρίς στοιχεία», never a line of zeros.
// Covering test: test/analyses-home-screen.test.ts.
import { cx } from '../../../shared/lib/cx';
import { fmtNum } from '../../../shared/ui/charts';
import type { PageData } from '../model/measurePage';

/** The card. */
export function MeasureMain({ d }: { d: PageData }) {
  const f = d.facts;
  const last = f.points[f.points.length - 1];
  return (
    <section className="an__mmain">
      <div className="an__big">
        <span className="an__big-day">
          {f.ready && f.value != null && last ? last.label : f.def.per === 'period' ? 'στο διάστημα' : ''}
        </span>
        <span className="an__big-num">
          {!f.ready ? '…' : f.value == null ? 'Χωρίς στοιχεία' : fmtNum(f.value) + d.unit}
        </span>
        {d.change && <span className={cx('an__mcard-change', 'is-' + d.change.tone)}>{d.change.words}</span>}
      </div>
      {f.ready && f.value != null && <p className="an__info">{d.info}</p>}
    </section>
  );
}
