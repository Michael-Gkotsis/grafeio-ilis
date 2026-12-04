// The bar of the ⚠ in the «Ημερολόγιο μήνα» (main #438, Michael 1/12): how many in the shown platoon, who (or the cell «Επόμενη ⚠» is at), «Επόμενη ⚠», «Λίστα»
// «Λίστα» and the switch «Δείξε ⚠».
// Purpose: `CalWarnBar` (nothing when there is no warning).
// Does NOT: compute the warnings (model/useCalWarns.tsx).
// Owner layer: renderer/pages/people. Why: ported from main #438 in the rewrite design (BEM in monthCal.css).
// Covering test: test/monthcal-assign.test.ts.
import { Button } from '../../../shared/ui';
import { warnText } from '../model/calDutyView';
import type { CalWarnState } from '../model/useCalWarns';

/** The bar; `mm` = the shown month 'MM'. */
export function CalWarnBar({ W, mm }: { W: CalWarnState; mm: string }) {
  if (!W.list.n) return null;
  return (
    <div className="cal-wbar" role="status">
      <b>
        ⚠ {W.list.n} {W.list.n === 1 ? 'προειδοποίηση' : 'προειδοποιήσεις'} τον μήνα
      </b>
      {W.at ? (
        <span className="cal-wbar__ls">
          <b>{W.at.slice(0, W.at.indexOf(':') + 1)}</b>
          {W.at.slice(W.at.indexOf(':') + 1)}
        </span>
      ) : (
        <span className="cal-wbar__ls">{warnText(W.list, mm)}</span>
      )}
      <Button
        variant="outline"
        size="sm"
        disabled={!W.on}
        why={!W.on ? 'Άνοιξε πρώτα το «Δείξε ⚠»' : undefined}
        onClick={W.next}
        data-tip="Πάει στο επόμενο κελί με ⚠"
      >
        Επόμενη ⚠
      </Button>
      <Button size="sm" onClick={() => W.setListOpen(true)} data-tip="Όλες οι προειδοποιήσεις του μήνα, ανά στρατιώτη">
        Λίστα
      </Button>
      <label className="check">
        <input type="checkbox" className="ui-check" checked={W.on} onChange={(e) => W.setOn(e.target.checked)} />
        <span>Δείξε ⚠</span>
      </label>
    </div>
  );
}
