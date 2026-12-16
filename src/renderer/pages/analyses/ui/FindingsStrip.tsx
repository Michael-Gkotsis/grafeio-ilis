// The strip «Η εικόνα της Ίλης» on top of «Τι παρακολουθώ»: up to 3 findings, the worst first.
//
// Purpose: `FindingsStrip` draws the line («2 θέλουν προσοχή · 1 κρυμμένο»), «Όλα (n) ›» and up to 3 `FindingCard`s. With no
//   finding it draws nothing (no empty box); with only hidden ones it draws the one line, so they can be found again.
// Does NOT: ask the worker (useFindings.ts) or draw the full list (FindingsPage.tsx).
// Owner layer: renderer/pages/analyses. Why: the strip is part of the first paint of the home, so it draws
//   nothing until a finding comes; the numbers come after the cards (useFindings.ts).
// Covering test: test/analyses-findings-screen.test.ts.
import type { FindingsModel } from '../model/useFindings';
import { pictureTitle, STRIP_MAX, stripLine } from '../model/findingsView';
import type { AnalysisModel } from '../model/useAnalysis';
import type { MeasuresModel } from '../model/useMeasures';
import { useFindingAct } from '../model/useFindingAct';
import { FindingCard } from './FindingCard';

/** The strip for the findings `fd`. */
export function FindingsStrip({ m, ms, fd }: { m: AnalysisModel; ms: MeasuresModel; fd: FindingsModel }) {
  const act = useFindingAct(m, ms);
  const top = fd.shown.slice(0, STRIP_MAX);
  const n = fd.shown.length + fd.hidden.length;
  if (n === 0) return null;
  return (
    <section className="an__fstrip" aria-label={pictureTitle()}>
      <div className="an__fstrip-head">
        <h2 className="an__fstrip-title">{pictureTitle()}</h2>
        <span className="an__note">{stripLine(fd.shown, fd.hidden.length)}</span>
        <button type="button" className="an__flink an__fstrip-all" onClick={m.toFindings}>
          Όλα ({n}) ›
        </button>
      </div>
      {top.length > 0 && (
        <ul className="an__fgrid">
          {top.map((f) => (
            <FindingCard
              key={f.key}
              f={f}
              onAct={() => act(f)}
              onWhy={() => m.toFinding(f.rule, f.key)}
              onHide={fd.readOnly ? undefined : () => void fd.hide(f)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
