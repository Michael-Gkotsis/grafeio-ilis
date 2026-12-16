// Step 5 of «Νέα ΕΣΣΟ…»: «Έλεγχος» (PB.4a, mockup A25): everything in one list, a «Άλλαξε» link to each step, and the box «Κατάλαβα».
// Purpose: `stepFour` lists what starts and where; the start button (in the footer) opens only after the box is ticked.
// Does NOT: start anything (model/useNewEsso.ts `start`), hold state or change what the start writes.
// Owner layer: renderer/pages/settings. Why: the old «Επιβεβαίωση» was a bare list; now each line leads back to its step.
// Covering test: test/pb4-esso-wizard-ui.test.ts.
import type { ChangeEvent } from 'react';
import { dmy } from '../../../../../shared/dates';
import { leavePlan } from '../../../../../core/esso/stayPlan';
import { essoName } from '../../../../../shared/esso';
import { UNIT_KINDS, reportOf } from '../../../../../shared/unit';
import { Button } from '../../../../shared/ui';
import type { WizardModel } from './NewEssoSteps';

/** The sentence of the «Κατάλαβα» box: how many soldiers go. */
function goText(m: WizardModel): string {
  const n = leavePlan(m.state, m.stay, m.today).going;
  return n === 0
    ? 'Κατάλαβα: δεν φεύγει κανένας στρατιώτης'
    : 'Κατάλαβα: φεύγουν ' + n + ' στρατιώτες της τωρινής ΕΣΣΟ';
}

/** One line of the list with its «Άλλαξε» link to step `to`. */
function Line({ m, to, children }: { m: WizardModel; to: number; children: React.ReactNode }) {
  return (
    <li className="essowiz__line">
      <span>{children}</span>
      <Button variant="link" onClick={() => m.setStep(to)}>
        Άλλαξε
      </Button>
    </li>
  );
}

/** Step 5 «Έλεγχος»: the summary and the «Κατάλαβα» box that unlocks the start button. */
export function stepFour(m: WizardModel) {
  const { cur, e, u, root, target, ros, ack, setAck, stay, end, today } = m;
  return (
    <>
      <ul className="hist essowiz__check">
        <Line m={m} to={1}>
          Ξεκινά η <b>{essoName(e)}</b>
          {cur ? ' (μετά την ' + essoName(cur) + ')' : ''} · Κατάταξη {dmy(today)}
          {end ? ' · Τέλος εκπαίδευσης ' + dmy(end) : ''}. Μονάδα:{' '}
          <b>{UNIT_KINDS.find((k) => k.id === u.unitKind)!.label}</b>, αναφορά <b>{reportOf(u)}</b>
          {' της '}
          {u.unitName}.
        </Line>
        <Line m={m} to={2}>
          Στρατιώτες: {ros ? ros.file + ' (' + ros.active + ' στρατιώτες)' : 'κενό Δυναμολόγιο'}
        </Line>
        <Line m={m} to={3}>
          {stay.size ? 'Μένουν ' + stay.size + ' στρατιώτες με ό,τι έχουν.' : 'Δεν μένει κανένας στρατιώτης.'}
        </Line>
        <Line m={m} to={4}>
          Αρχείο της τωρινής στο <span className="plan__fn">{root}</span>
        </Line>
        <li className="essowiz__line">
          <span>
            Νέα Excel στο <span className="plan__fn">{target}</span>: Δυναμολόγιο και έλεγχος υπηρεσιών {essoName(e)},
            συνδέονται μόνα τους.
          </span>
        </li>
      </ul>
      <label className="rule">
        <input
          type="checkbox"
          className="ui-check"
          checked={ack}
          onChange={(ev: ChangeEvent<HTMLInputElement>) => setAck(ev.target.checked)}
        />
        <span>
          <b>{goText(m)}</b>
          <small>Δεν αναιρείται με το «Αναίρεση»· γυρνά πίσω μόνο με την «Επαναφορά ΕΣΣΟ».</small>
        </span>
      </label>
    </>
  );
}
