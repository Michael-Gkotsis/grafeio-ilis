// The page of ONE measure (mockup A2): the bar, the main card, «Γιατί άλλαξε» and «Ανά …».
//
// Purpose: `MeasurePage` draws «‹ Τι παρακολουθώ», the name with ★ «το παρακολουθείς», the meaning, the buttons «Πίνακας»
//   and «Αποθήκευση σε Excel», the bar, the main card and the side cards. It queues the questions of the page ONE AT A
//   TIME (`pageJobs`); the answers already kept by the cards are not asked again.
// Does NOT: print (the analyses have no print path in the app: «Εκτύπωση» is left out) or write anything but the star
//   and the limit (`<Writable>`).
// Owner layer: renderer/pages/analyses. Why: a page of a measure of «Όλη η Μονάδα» is read only, and the split is by office.
// Covering test: test/analyses-home-screen.test.ts.
import { useEffect, useRef, useState } from 'react';
import type { MeasureDef } from '../../../../core/analytics/defs';
import { Writable } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import { answersOf, jobKey, pageJobs } from '../model/measureAsk';
import { pageData } from '../model/measurePage';
import { unitMark } from '../model/measureView';
import type { AnalysisModel } from '../model/useAnalysis';
import { useMeasureSave } from '../model/useMeasureSave';
import type { MeasuresModel } from '../model/useMeasures';
import { MeasureBar } from './MeasureBar';
import { MeasureMain } from './MeasureMain';
import { MeasureSide } from './MeasureSide';
import { ResultTable } from './ResultTable';

/** The page of `ms.open`. */
export function MeasurePage({ m, ms, def: shown }: { m: AnalysisModel; ms: MeasuresModel; def: MeasureDef }) {
  // the «Άτομα» view of a share is the numerator alone: no share, no limit
  const def: MeasureDef = ms.asNumbers && shown.partOf ? { ...shown, partOf: undefined, limit: undefined } : shown;
  const jobs = pageJobs(shown, ms.range, m.all, ms.compare);
  const { ask, get } = ms.data;
  const [table, setTable] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const sv = useMeasureSave();
  useEffect(
    () => ask(pageJobs(shown, ms.range, m.all, ms.compare), 0),
    [ask, shown.id, ms.range.from, ms.range.to, m.all, ms.compare],
  );
  const a = answersOf(shown, ms.range, get);
  const d = pageData(def, ms.range, a, { all: m.all, compare: ms.compare });
  const mainJob = jobs.find((j) => j.key === jobKey(shown, ms.range, 'main'));
  const mainT = a.main ?? null;
  const who =
    mainJob && mainT ? { q: mainJob.query, t: mainT, at: shown.per === 'day' ? mainT.rows.length - 1 : 0 } : null;
  const followed = ms.isFollowed(shown.id);
  return (
    <div className="an__main an__mpage" ref={root}>
      <div className="an__crumb">
        <Button variant="ghost" size="sm" onClick={ms.closeMeasure}>
          ‹ Τι παρακολουθώ
        </Button>
      </div>
      <div className="page-head">
        <div>
          <h1>
            {shown.name}
            <Writable>
              <button
                type="button"
                className="an__follow"
                aria-pressed={followed}
                onClick={() => void ms.toggle(shown)}
              >
                {followed ? '★ το παρακολουθείς' : '☆ Παρακολούθησέ το'}
              </button>
            </Writable>
          </h1>
          <p className="page-head__sub">{shown.meaning}</p>
        </div>
        <div className="an__mactions">
          {/* a per-day measure draws a line whose frame has its own «Πίνακας» switch: one button of that name only */}
          {def.per === 'period' && (
            <Button variant="outline" onClick={() => setTable(!table)} aria-pressed={table}>
              Πίνακας
            </Button>
          )}
          <Button
            variant="outline"
            disabled={sv.busy || !d.facts.ready}
            why="Περίμενε να τελειώσουν οι υπολογισμοί"
            onClick={() => void sv.save(shown, jobs, get, root.current)}
          >
            Αποθήκευση σε Excel
          </Button>
        </div>
      </div>
      <MeasureBar ms={ms} def={shown} value={d.facts.value} unit={unitMark(def)} />
      <div className="an__mgrid">
        <div className="an__mgrid-main">
          <MeasureMain def={def} d={d} range={ms.range} />
          {table && def.per === 'period' && mainJob && mainT && (
            <ResultTable q={mainJob.query} t={mainT} onCell={() => undefined} />
          )}
        </div>
        <div className="an__mgrid-side">
          <MeasureSide d={d} who={who} />
        </div>
      </div>
    </div>
  );
}
