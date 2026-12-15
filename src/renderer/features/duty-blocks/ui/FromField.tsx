// «Από πότε;» of «Νέα υπηρεσία» (last step; Michael 7/12, plan sim-fixes-r3 2c, P-177).
// Purpose: `FromField` shows the three answers: from tomorrow (default), from another day, from today.
// Does NOT: save (the dialog sends `addBlock` with `from`) or edit the dates of a service that exists (`WhenField`).
// Owner layer: renderer/features/duty-blocks. Why: a new service with no date was in force on EVERY day, also today
//   (a printed paper) and the past.
// Covering test: test/new-service-from.test.ts.
import type { ISODate } from '../../../../shared/dates';
import { DateField, type ValueEvent } from '../../../shared/ui';
import { tipProps } from '../../../shared/lib/fieldTips';
import { fromWords, type WhenPick } from '../model/steps';

/** Props of `FromField`. */
export interface FromFieldProps {
  value: WhenPick;
  onChange: (w: WhenPick) => void;
  tomorrow: ISODate;
  /** Prefix of the field ids. */
  id: string;
}

/** The question and its three radio answers; the day field shows only for «Από άλλη μέρα». */
export function FromField({ value, onChange, tomorrow, id }: FromFieldProps) {
  const pick = (mode: WhenPick['mode']) => () => onChange({ ...value, mode });
  return (
    <fieldset className="field when-field">
      <legend className="field__label" {...tipProps('block.from')}>
        Από πότε;
      </legend>
      <label>
        <input type="radio" name={id + '-from'} checked={value.mode === 'tomorrow'} onChange={pick('tomorrow')} /> Από
        αύριο, {fromWords(tomorrow).replace('από ', '')}
      </label>
      <label>
        <input type="radio" name={id + '-from'} checked={value.mode === 'other'} onChange={pick('other')} /> Από άλλη
        μέρα
      </label>
      {value.mode === 'other' && (
        <DateField
          id={id + '-from-day'}
          className="ui-input"
          min={tomorrow}
          value={value.day}
          onChange={(e: ValueEvent) => onChange({ ...value, day: e.target.value || '' })}
        />
      )}
      <label>
        <input type="radio" name={id + '-from'} checked={value.mode === 'today'} onChange={pick('today')} /> Από σήμερα
        (το χαρτί της σήμερα αλλάζει)
      </label>
    </fieldset>
  );
}
