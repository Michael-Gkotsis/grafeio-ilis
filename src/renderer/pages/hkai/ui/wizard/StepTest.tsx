// Step 5 «Δοκιμή» of the «Οδηγός ΗΚΑΙ»: the check box of the day and what happens after «Τέλος».
//
// Purpose: `StepTest` (mockup A15): a day, the lines of `wizardChecks` (each with «Βήμα N» that goes to that step),
//   «Άλλη μέρα…» and the note about «Τέλος». The paper itself is the right pane of the dialog.
// Does NOT: make a file (the preview is the same file the export writes, but nothing is saved and the day is not marked
//   as made) or fix anything (the lines link to the step that does).
// Owner layer: renderer/pages/hkai. Why: PB.2a.
// Covering test: test/pb2-hk-wizard-ui.test.ts.
import { useState } from 'react';
import { dmy, dow } from '../../../../../shared/dates';
import { HK } from '../../../../../shared/unit';
import { Button, DateField, NextStep } from '../../../../shared/ui';
import { WIZ_STEPS, wizardAllGood, type WizCheck } from '../../model/wizard';

/** Props of `StepTest`. */
export interface StepTestProps {
  date: string;
  checks: WizCheck[];
  onDate: (d: string) => void;
  onStep: (i: number) => void;
}

/** The step. */
export function StepTest({ date, checks, onDate, onStep }: StepTestProps) {
  const [other, setOther] = useState(false);
  const good = wizardAllGood(checks);
  return (
    <div className="hkwiz__step">
      <div className="hkwiz__day">
        <b>{'Η ' + HK() + ' της ' + dow(date) + ' ' + dmy(date)}</b>
        <Button size="sm" variant="outline" onClick={() => setOther(!other)}>
          Άλλη μέρα…
        </Button>
      </div>
      {other && <DateField id="hkwiz-day" value={date} onChange={(e) => e.target.value && onDate(e.target.value)} />}
      <NextStep
        tone={good ? 'ok' : 'warn'}
        title={good ? 'Δεν βρέθηκε κάτι που να φαίνεται λάθος' : 'Δες αυτά πριν τυπώσεις'}
        details={
          <ul className="hkwiz__checks">
            {checks.map((c) => (
              <li key={c.text} data-tone={c.tone}>
                <span>{c.text}</span>
                {c.step !== undefined && (
                  <Button size="sm" variant="link" onClick={() => onStep(c.step!)}>
                    {'Βήμα ' + (c.step + 1) + ' · ' + WIZ_STEPS[c.step].label}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        }
      />
      <p className="hkwiz__note">
        <b>Μετά το «Τέλος»</b> η {HK()} βγαίνει από την οθόνη {HK()}, στο «Δες το χαρτί» και στην «Εκτύπωση». Ο οδηγός
        μένει στις Ρυθμίσεις › Αρχή.
      </p>
    </div>
  );
}
