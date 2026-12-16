// One card of «Τι παρακολουθώ»: name, unit, the big number, the change, one line of context and the small chart.
//
// Purpose: `MeasureCard` is ONE button that opens the page of the measure. The numbers come from the kept answers
//   (`answersOf`); until they arrive the card shows «…» and an empty chart box. The change is coloured by `good` (better =
//   ok, worse = bad, no good side = plain) and always has an arrow in text.
// Does NOT: ask the worker (MeasureHome.tsx queues the questions) or follow / unfollow (the star is in the list and the page).
// Owner layer: renderer/pages/analyses. Why: a number is never shown without what it is (unit at the right), and an empty
//   answer says «Χωρίς στοιχεία», never 0.
// Covering test: test/analyses-home-screen.test.ts.
import { fmtNum } from '../../../shared/ui/charts';
import { cx } from '../../../shared/lib/cx';
import { cardChart } from '../model/cardChart';
import { answersOf, factsFrom } from '../model/measureAsk';
import { changeLine, contextLine, limitText, unitMark, unitWord } from '../model/measureView';
import type { MeasuresModel } from '../model/useMeasures';
import { CardChart } from './CardChart';

/** The card of the `i`-th followed measure. */
export function MeasureCard({ ms, i }: { ms: MeasuresModel; i: number }) {
  const { def, tile } = ms.cards[i];
  const a = answersOf(def, ms.range, ms.data.get);
  const f = factsFrom(def, ms.range, a);
  const unit = unitMark(def);
  const ch = f.ready ? changeLine(f) : null;
  const limit = def.limit;
  // the number «154 από 178»: the last day of the main and of the part question
  const lastOf = (t: typeof a.main): number | null => (t?.rows.length ? t.rowTotals[t.rows.length - 1] : null);
  const main = def.per === 'day' ? lastOf(a.main) : (a.main?.total ?? null);
  const part = def.per === 'day' ? lastOf(a.part) : (a.part?.total ?? null);
  return (
    <button type="button" className="an__mcard" data-measure={def.id} onClick={() => ms.openMeasure(tile.measure)}>
      <span className="an__mcard-head">
        <span className="an__mcard-name">{def.name}</span>
        <span className="an__mcard-unit">{unitWord(def)}</span>
      </span>
      <span className={cx('an__mcard-value', f.ready && f.value == null && 'is-empty')}>
        {!f.ready ? '…' : f.value == null ? 'Χωρίς στοιχεία' : fmtNum(f.value) + unit}
        {ch && <span className={cx('an__mcard-change', 'is-' + ch.tone)}>{ch.words}</span>}
      </span>
      <span className="an__mcard-ctx">{f.ready && f.value != null ? contextLine(f, limit, main, part) : ' '}</span>
      {/* no answer: the value line already says «Χωρίς στοιχεία», the chart area stays empty (said once) */}
      <CardChart
        draw={f.ready && f.value != null ? cardChart(def, f, a, limit?.value) : null}
        wait={!f.ready}
        limitText={limit ? 'όριο ' + limitText(limit.value, unit) : undefined}
      />
    </button>
  );
}
