// The screen «Αναλύσεις»: «Τα μεγέθη μου», the start page, the steps of a question, its answer, and the ready analyses.
//
// Purpose: `AnalysesScreen` holds the model of the question (`useAnalysis`), the kept analyses (`useKept`) and the measures
//   (`useMeasures`), and draws the page that `m.page` names: the home with the left list of measures, `StartPage`
//   («Τι θέλεις να μάθεις;»), `StepsPage` (five steps and the live answer), `AnswerPage` or `ReadyPage`; L25.16: `FindingsPage` and `RulePage`
//   («Η εικόνα της Ίλης»), whose findings `useFindings` keeps for the whole screen.
// Does NOT: run the question (useAnalysis.ts) or hold the engine's rules (core/analytics).
// Owner layer: renderer/pages/analyses. Why: one screen for EVERY office, also a single company; in another office or
//   «Όλη η Μονάδα» the data are copies, so the commands leave the page (`<Writable>`) and the question still runs.
// Covering test: test/analyses-screen.test.ts.
import { useRef } from 'react';
import { useAnalysis, type AnalysisModel } from '../model/useAnalysis';
import { useFindings, type FindingsModel } from '../model/useFindings';
import { useKept, type KeptModel } from '../model/useKept';
import { useMeasures, type MeasuresModel } from '../model/useMeasures';
import { AnswerPage } from './AnswerPage';
import { Asks } from './Asks';
import { FieldPage } from './FieldPage';
import { FindingsPage } from './FindingsPage';
import { MeasureHome } from './MeasureHome';
import { MeasureList } from './MeasureList';
import { MeasurePage } from './MeasurePage';
import { PeoplePage } from './PeoplePage';
import { RulePage } from './RulePage';
import { ReadyPage } from './ReadyPage';
import { StartPage } from './StartPage';
import { StepsPage } from './StepsPage';

/** «Τα μεγέθη μου» or the page of one measure. */
function Measures({ m, ms, fd, focus }: { m: AnalysisModel; ms: MeasuresModel; fd: FindingsModel; focus: () => void }) {
  return ms.open ? (
    <MeasurePage m={m} ms={ms} def={ms.open} />
  ) : (
    <MeasureHome m={m} ms={ms} fd={fd} focusSearch={focus} />
  );
}

/** The page that `m.page` names (every page but the home is the whole width). */
function Page({ m, k, ms, fd }: { m: AnalysisModel; k: KeptModel; ms: MeasuresModel; fd: FindingsModel }) {
  switch (m.page) {
    case 'start':
      return <StartPage m={m} />;
    case 'steps':
      return <StepsPage m={m} />;
    case 'answer':
      return <AnswerPage m={m} k={k} />;
    case 'field':
      return <FieldPage m={m} />;
    case 'people':
      return <PeoplePage m={m} />;
    case 'findings':
      return <FindingsPage m={m} ms={ms} fd={fd} />;
    case 'finding':
      return m.finding ? <RulePage m={m} ms={ms} fd={fd} rule={m.finding.rule} keyOf={m.finding.key} /> : null;
    default:
      return <ReadyPage m={m} />;
  }
}

/** «Αναλύσεις». */
export function AnalysesScreen() {
  const m = useAnalysis();
  const k = useKept(m);
  const ms = useMeasures(m);
  const fd = useFindings(m, ms);
  const search = useRef<HTMLInputElement>(null);
  const home = m.page === 'home';
  return (
    <div className={home ? 'an an--home' : 'an an--solo'}>
      {home ? (
        <>
          <MeasureList ref={search} m={m} k={k} ms={ms} />
          <Measures m={m} ms={ms} fd={fd} focus={() => search.current?.focus()} />
        </>
      ) : (
        <Page m={m} k={k} ms={ms} fd={fd} />
      )}
      <Asks k={k} />
    </div>
  );
}
