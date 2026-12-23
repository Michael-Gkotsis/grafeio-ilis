// The unit mode fields of the soldier form: ΕΣΣΟ, date in, «Ήρθε από», «Λόχος / Ίλη» and service time.
// Purpose: `UnitFields`, drawn by `PersonFields` only in unit mode.
// Does NOT: save anything or check the required fields (the dialog that holds the form does).
// Owner layer: renderer/features/person-edit. Why: a unit takes soldiers of many ΕΣΣΟ on any day; the date in goes to
//   the ΕΓΓΡΑΦΕΣ of the ΗΚΑΙ of that day.
// Covering test: test/unit-mode.test.ts.
import { type ChangeEvent, useMemo } from 'react';
import { essoOptions, withCurrent } from '../../../../core/people/fieldLists';
import { addDays } from '../../../../shared/dates';
import { readServe } from '../../../../core/model/serve';
import type { Person } from '../../../../shared/domain';
import { essoChoices, essoMonthsOf } from '../../../../shared/mode';
import { HK } from '../../../../shared/unit';
import { ServeSelect, SubField } from '../../../entities/person';
import { tipProps } from '../../../shared/lib/fieldTips';
import { fnShown } from '../../../shared/lib/functions';
import { joinWords } from '../../../shared/lib/joinWords';
import { useCapsInput, useStore, type CapsInput } from '../../../shared/model';
import { Button, CapsBadge, ChoiceField, DateField, type ValueEvent } from '../../../shared/ui';

/** Props of `UnitFields`. */
export interface UnitFieldsProps {
  x: Person;
  setX: (x: Person) => void;
  id: string;
  /** A new soldier: the ΕΚΕ choice is part of the form (an existing soldier has it in «Προσωπικά»). */
  isNew?: boolean;
}

/** ΕΣΣΟ, date in and «Ήρθε από». */
function arrivalRow(
  { x, setX, id }: UnitFieldsProps,
  {
    choices,
    today,
    caps,
    inOnTip,
  }: { choices: string[]; today: string; caps: CapsInput; inOnTip: { 'data-ftip'?: string } },
) {
  return (
    <div className="field-row">
      <ChoiceField
        id={id + '-essos'}
        label="ΕΣΣΟ *"
        tip="person.essos"
        value={x.essos || ''}
        options={choices}
        placeholder="π.χ. 2026 Γ΄"
        otherLabel="+ Άλλη ΕΣΣΟ…"
        otherHelp="Γράψε τη όπως τις άλλες, π.χ. 2025 Δ΄."
        onChange={(v: string) => setX({ ...x, essos: v })}
      />
      <div className="field">
        <label className="field__label" htmlFor={id + '-inon'} {...inOnTip}>
          Ημερομηνία εισαγωγής *
        </label>
        <DateField
          id={id + '-inon'}
          className="ui-input"
          max={addDays(today, 366)}
          value={x.inOn || ''}
          onChange={(e: ValueEvent) => e.target.value && setX({ ...x, inOn: e.target.value })}
        />
      </div>
      <div className="field">
        <label className="field__label" htmlFor={id + '-came'} {...tipProps('person.came')}>
          Ήρθε από
          <CapsBadge on={caps.on} />
        </label>
        <input
          id={id + '-came'}
          className="ui-input"
          placeholder="π.χ. ΚΕΝ ΑΥΛΩΝΑ"
          value={x.came || ''}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setX({ ...x, came: caps.text(e) })}
        />
      </div>
    </div>
  );
}

/** «Δεν αλλάζει υπηρεσίες, έξοδο ή ΗΚΑΙ.» with the open functions only; '' when all three are closed. */
function ekeChanges(settings: Parameters<typeof fnShown>[0]): string {
  const words = joinWords(
    [
      fnShown(settings, 'guard') && 'υπηρεσίες',
      fnShown(settings, 'outs') && 'έξοδο',
      fnShown(settings, 'hkai') && 'ΗΚΑΙ',
    ],
    'ή',
  );
  return words ? ' Δεν αλλάζει ' + words + '.' : '';
}

/** «Σε ΕΚΕ» with its dates, for a new soldier (@decision Michael 24/11: only a mark for the Έντυπα). */
function ekeBlock({ x, setX, id }: UnitFieldsProps, today: string, changes: string) {
  const eke = x.eke;
  return (
    <div className="field">
      <label className="ui-checkrow">
        <input
          type="checkbox"
          className="ui-check"
          checked={!!eke}
          onChange={(e: ChangeEvent<HTMLInputElement>) =>
            setX({ ...x, eke: e.target.checked ? { from: today } : undefined })
          }
        />
        Σε ΕΚΕ (εκπαίδευση ειδικότητας)
      </label>
      {eke && (
        <div className="field-row">
          <div className="field">
            <label className="field__label" htmlFor={id + '-eke-from'}>
              Από
            </label>
            <DateField
              id={id + '-eke-from'}
              className="ui-input"
              max={eke.to}
              value={eke.from || ''}
              onChange={(e: ValueEvent) => e.target.value && setX({ ...x, eke: { ...eke, from: e.target.value } })}
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor={id + '-eke-to'}>
              Έως <small className="muted">(προαιρετικό)</small>
            </label>
            <DateField
              id={id + '-eke-to'}
              className="ui-input"
              min={eke.from}
              value={eke.to || ''}
              onChange={(e: ValueEvent) => e.target.value && setX({ ...x, eke: { ...eke, to: e.target.value } })}
            />
            {eke.to && eke.from && (
              <Button variant="link" onClick={() => setX({ ...x, eke: { from: eke.from } })}>
                Χωρίς «Έως»
              </Button>
            )}
          </div>
        </div>
      )}
      <span className="field__help">{'Μόνο για να ξέρουμε και να το βγάζεις στα Έντυπα.' + changes}</span>
    </div>
  );
}

/** The help under the row: what the date in does, for the open functions. */
function inOnHelp(settings: Parameters<typeof fnShown>[0]) {
  const hkai = fnShown(settings, 'hkai');
  const guard = fnShown(settings, 'guard');
  const start = 'Ημερομηνία εισαγωγής: πότε ήρθε στη μονάδα (και παλιότερη, για όσους είναι ήδη εδώ).';
  if (hkai && guard)
    return (
      <>
        Ημερομηνία εισαγωγής: πότε ήρθε στη μονάδα (και παλιότερη, για όσους είναι ήδη εδώ). Μπαίνει στις ΕΓΓΡΑΦΕΣ της{' '}
        {HK()} εκείνης της μέρας και πριν από αυτή δεν παίρνει υπηρεσία. «Ήρθε από» προαιρετικό.
      </>
    );
  return (
    start +
    (hkai ? ' Μπαίνει στις ΕΓΓΡΑΦΕΣ της ' + HK() + ' εκείνης της μέρας.' : '') +
    (guard ? ' Πριν από αυτή δεν παίρνει υπηρεσία.' : '') +
    ' «Ήρθε από» προαιρετικό.'
  );
}

/** The unit mode block of the soldier form. */
export function UnitFields({ x, setX, id, isNew }: UnitFieldsProps) {
  const { state, today } = useStore();
  const caps = useCapsInput();
  const choices = useMemo(
    () =>
      withCurrent(
        essoOptions(state, state.settings.lists, essoChoices(state.people, today, essoMonthsOf(state.settings))),
        x.essos,
      ),
    [state.people, state.cadreList, today, state.settings.essoMonth, state.settings.lists, x.essos],
  );
  return (
    <div className="field">
      {arrivalRow({ x, setX, id }, { choices, today, caps, inOnTip: tipProps('person.inOn', state.settings) })}
      <div className="field-row">
        <SubField
          tip="person.sub"
          id={id + '-sub'}
          value={x.sub || ''}
          onChange={(v: string) => setX({ ...x, sub: v || undefined })}
        />
        <div className="field">
          <label className="field__label" htmlFor={id + '-serve'} {...tipProps('person.serve', state.settings)}>
            Θητεία
          </label>
          <ServeSelect
            id={id + '-serve'}
            value={readServe(x.serve)}
            onChange={(m) => setX({ ...x, serve: m === 12 ? undefined : m })}
          />
        </div>
        <div className="field" />
      </div>
      <span className="field__help">{inOnHelp(state.settings)}</span>
      {isNew && ekeBlock({ x, setX, id }, today, ekeChanges(state.settings))}
    </div>
  );
}
