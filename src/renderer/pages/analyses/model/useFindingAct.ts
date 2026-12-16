// What a press on the action of a finding does.
//
// Purpose: `useFindingAct(m, ms)` gives `act(finding)`: «Συμπλήρωσε τώρα ›» opens «Θέσεις» on the day, «Ποιοι είναι ›» opens
//   the finding with its list of people, «Δες το μέγεθος ›» opens the page of the measure, «Άνοιξε την Ανταλλαγή ›» the exchange.
// Does NOT: change any data or run a rule.
// Owner layer: renderer/pages/analyses. Why: the strip and the list page act the same way, so the routes are in one place.
// Covering test: test/analyses-findings-screen.test.ts.
import type { Finding } from '../../../../core/analytics/findingTypes';
import { useNav } from '../../../shared/model';
import type { AnalysisModel } from './useAnalysis';
import type { MeasuresModel } from './useMeasures';

/** The press of a finding's action. */
export function useFindingAct(m: AnalysisModel, ms: MeasuresModel): (f: Finding) => void {
  const nav = useNav();
  return (f) => {
    const a = f.act;
    if (a.t === 'guard') nav.go('guard', { guardDate: a.day });
    else if (a.t === 'who') m.toFinding(f.rule, f.key);
    else if (a.t === 'exchange') nav.go('exchange');
    else {
      m.home();
      ms.openMeasure(a.id);
    }
  };
}
