// Step 3 of the declaration: the warnings and fields of a penalty (who punished, when, why).
// Purpose: `punFields`, a plain function `whenStep` calls. Does NOT: hold state; it reads `Declare`.
// Owner layer: renderer/features/declare-status. Why: split from whenStep.tsx (file size).
// Covering test: test/screens-dialogs-forms.test.ts, test/closed-cards.test.ts.
import type { ChangeEvent } from 'react';
import { daysBetween } from '../../../../shared/dates';
import { punLbl } from '../../../../shared/punish';
import { HK } from '../../../../shared/unit';
import { Alert, Combo, DateField } from '../../../shared/ui';
import { tipProps } from '../../../shared/lib/fieldTips';
import { fnShown } from '../../../shared/lib/functions';
import { joinWords } from '../../../shared/lib/joinWords';
import type { Declare } from '../model/useDeclare';

/** The penalty warnings and the fields of a penalty (who punished, when, why). */
export function punFields(d: Declare) {
  const { cmd, set, isPun, max, dep, byList, state } = d;
  const hkai = fnShown(state.settings, 'hkai');
  const duty = fnShown(state.settings, 'guard');
  const texts = joinWords([fnShown(state.settings, 'records.med') && 'Ιατρικά', 'ποινές'], 'και');
  const list = texts.charAt(0).toUpperCase() + texts.slice(1);
  return (
    <>
      {isPun && max > 0 && (
        <Alert tone="warn">
          <span>
            {punLbl(cmd.kind)} πάνω από {max} ημέρες. Έλεγξε τη διάρκεια.
          </span>
        </Alert>
      )}
      {dep && (
        <span className="note">
          {daysBetween(cmd.from, cmd.to)} {daysBetween(cmd.from, cmd.to) === 1 ? 'ημέρα' : 'ημέρες'} στέρηση εξόδου.{' '}
          {duty ? 'Οι μέρες με υπηρεσία ή βραδινή εκπαίδευση δεν μετράνε: η' : 'Η'} λήξη μετακινείται μόνη της.
        </span>
      )}
      {isPun && (
        <>
          <div className="field-row">
            <div className="field">
              <label className="field__label" htmlFor="dpby" {...tipProps('declare.by', state.settings)}>
                Από ποιον (ποιος τιμώρησε)
              </label>
              <Combo
                id="dpby"
                className="ui-input"
                options={byList}
                placeholder="π.χ. ΛΧΙΑ ΔΟΚΙΜΙΟ"
                value={cmd.by}
                onChange={(e: { target: { value: string } }) => set({ by: e.target.value })}
              />
              {hkai && !cmd.by.trim() && (
                <span className="field__help">Αν μείνει κενό, στην {HK()} γράφεται «ΑΠΟ ΤΟΝ ……».</span>
              )}
            </div>
            <div className="field">
              <label className="field__label" htmlFor="dpon">
                Ημερομηνία τιμωρίας
              </label>
              <DateField
                id="dpon"
                className="ui-input"
                value={cmd.on}
                onChange={(e: { target: { value: string } }) => e.target.value && set({ on: e.target.value })}
              />
            </div>
          </div>
          <div className="field">
            <label className="field__label" htmlFor="dprs" {...tipProps('declare.reason', state.settings)}>
              Λόγος (διότι…)
            </label>
            <textarea
              id="dprs"
              className="ui-input"
              rows={2}
              placeholder="π.χ. απουσίαζε από το προσκλητήριο"
              value={cmd.reason}
              onChange={(e: ChangeEvent<HTMLTextAreaElement>) => set({ reason: e.target.value })}
            />
            <span className="field__help">
              Βγαίνει έτοιμο κείμενο για το Word στα «{list}». Τον τιμωρήσαντα γράψε τον σε αιτιατική («ΛΧΙΑ ΔΟΚΙΜΙΟ»)
              {hkai ? ' και στην ' + HK() + ' μπαίνει «ΑΠΟ ΤΟΝ ΛΧΙΑ ΔΟΚΙΜΙΟ»' : ''}· για γυναίκα γράψε «την …» μπροστά.
            </span>
          </div>
        </>
      )}
    </>
  );
}
