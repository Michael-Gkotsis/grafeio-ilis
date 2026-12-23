// The penalty part of step 3: the warnings, who punished, at which level, why, and the penalty he already has.
// Purpose: `PunFields` and, for an «Επίπληξη», `ReprimandDay` (one day, no «Έως»).
// Does NOT: hold state or work anything out (model/derive.ts, model/punAsk.ts).
// Owner layer: renderer/features/declare-status. Why: moved out of whenStep.tsx (file size), then ΠΔ 48/2022 added to it.
// @decision Michael 23/12 (ΦΕΚ proposals 6 and 11)
// Covering test: test/pun-window.test.ts, test/screens-dialogs-forms.test.ts, test/closed-cards.test.ts.
import type { ChangeEvent } from 'react';
import { daysBetween } from '../../../../shared/dates';
import { punLbl } from '../../../../shared/punish';
import { HK } from '../../../../shared/unit';
import { LevelField, PunWarnings } from '../../../entities/pun';
import { OverlapPick } from '../../../entities/status';
import { tipProps } from '../../../shared/lib/fieldTips';
import { fnShown } from '../../../shared/lib/functions';
import { joinWords } from '../../../shared/lib/joinWords';
import { FekLink } from '../../../shared/model';
import { Alert, Combo, DateField } from '../../../shared/ui';
import type { Declare } from '../model/useDeclare';
import type { PunOrder } from '../../../../core/statuses/punServe';

/** «Ημέρα» of an «Επίπληξη»: the day is both «από» and «έως». */
export function ReprimandDay({ d }: { d: Declare }) {
  return (
    <div className="field">
      <label className="field__label" htmlFor="dpday">
        Ημέρα
      </label>
      <DateField
        id="dpday"
        className="ui-input"
        value={d.cmd.from}
        onChange={(e: { target: { value: string } }) =>
          e.target.value && d.set({ from: e.target.value, to: e.target.value })
        }
      />
    </div>
  );
}

/** «πάνω από N ημέρες» (no level chosen) and the note of a στέρηση εξόδου. */
function PunNotes({ d }: { d: Declare }) {
  const { cmd, max, dep, fix, state } = d;
  const notCounted = joinWords(
    [fnShown(state.settings, 'guard') && 'με υπηρεσία ή βραδινή εκπαίδευση', !fix && 'στο νοσοκομείο'],
    'και',
  );
  const days = daysBetween(cmd.from, cmd.to);
  return (
    <>
      {max > 0 && (
        <Alert tone="warn">
          <span>
            {punLbl(cmd.kind)} πάνω από {max} ημέρες. Έλεγξε τη διάρκεια.
          </span>
        </Alert>
      )}
      {dep && (
        <span className="note">
          {days} {days === 1 ? 'ημέρα' : 'ημέρες'} στέρηση εξόδου.{' '}
          {notCounted ? 'Οι μέρες ' + notCounted + ' δεν μετράνε: η' : 'Η'} λήξη μετακινείται μόνη της.
        </span>
      )}
    </>
  );
}

/** «Από ποιον» and «Ημερομηνία τιμωρίας». */
function ByRow({ d }: { d: Declare }) {
  const { cmd, set, byList, state } = d;
  return (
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
        {fnShown(state.settings, 'hkai') && !cmd.by.trim() && (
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
  );
}

/** «Λόγος (διότι…)». */
function ReasonField({ d }: { d: Declare }) {
  const shown = (fn: string) => fnShown(d.state.settings, fn);
  const texts = joinWords([shown('records.med') && 'Ιατρικά', 'ποινές'], 'και');
  const list = texts.charAt(0).toUpperCase() + texts.slice(1);
  return (
    <div className="field">
      <label className="field__label" htmlFor="dprs" {...tipProps('declare.reason', d.state.settings)}>
        Λόγος (διότι…)
      </label>
      <textarea
        id="dprs"
        className="ui-input"
        rows={2}
        placeholder="π.χ. απουσίαζε από το προσκλητήριο"
        value={d.cmd.reason}
        onChange={(e: ChangeEvent<HTMLTextAreaElement>) => d.set({ reason: e.target.value })}
      />
      <span className="field__help">
        Βγαίνει έτοιμο κείμενο για το Word στα «{list}». Τον τιμωρήσαντα γράψε τον σε αιτιατική («ΛΧΙΑ ΔΟΚΙΜΙΟ»)
        {shown('hkai') ? ' και στην ' + HK() + ' μπαίνει «ΑΠΟ ΤΟΝ ΛΧΙΑ ΔΟΚΙΜΙΟ»' : ''}· για γυναίκα γράψε «την …»
        μπροστά.
      </span>
    </div>
  );
}

/** Everything of a penalty under the days. */
export function PunFields({ d }: { d: Declare }) {
  const { cmd, set, punQ, punLines, reprimand } = d;
  return (
    <>
      <PunNotes d={d} />
      <ByRow d={d} />
      {!reprimand && <LevelField id="dplvl" value={cmd.byLvl} onChange={(byLvl) => set({ byLvl })} />}
      <PunWarnings lines={punLines} />
      {punQ && (
        <OverlapPick
          range=""
          name="punorder"
          aria="Δεύτερη ποινή"
          label={punQ.title}
          extra={<FekLink id="punOrder" tipOnly />}
          note={false}
          value={punQ.value}
          onChange={(k) => set({ punOrder: k as PunOrder })}
          opts={punQ.opts}
        />
      )}
      <ReasonField d={d} />
    </>
  );
}
