// «Ίδια άτομα για Χ μέρες» of a service (Michael 1/12; main #435): the same people for a period of days.
// Purpose: `StayField`, under «Πότε ισχύει» in the edit dialog of a service (edit only, like main), with «Αλλαγή στις»
//   (main #526).
// Does NOT: keep the team (core/duty/autofill.ts) or ask «Μόνο αυτή τη μέρα / Ως το τέλος» (pages/guard StayAskDialog).
// Owner layer: renderer/features/duty-blocks. Why: BlockForm.tsx is near its size limit; new markup in BEM (stay.css),
//   with the shared `DateField`.
// Covering test: test/stay-days.test.ts (rules), test/duty-blocks-view.test.ts (form and command).
import type { ChangeEvent } from 'react';
import { normTime } from '../../../../shared/hours';
import { DateField, TimeField, type ValueEvent } from '../../../shared/ui';
import { dutyShows } from '../../../shared/lib/dutyShows';
import { tipProps } from '../../../shared/lib/fieldTips';
import { useStore } from '../../../shared/model';
import type { BlockFormState } from '../model/useBlockForm';

/** Props of `StayField`. */
export interface StayFieldProps {
  form: BlockFormState;
  /** Prefix of the field ids (`eb` for an edit). */
  id: string;
}

/** What «Αλλαγή στις» means, once an hour is typed (main #526). */
function atHelp(at: string | null, { leave, outs, weapons }: ReturnType<typeof dutyShows>) {
  if (!at) return null;
  return (
    <span className="field__help">
      Η ομάδα αναλαμβάνει την 1η μέρα στις {at} και παραδίδει στις {at} τη μέρα μετά την τελευταία.{' '}
      {forWhat(leave, outs) +
        ' η εφαρμογή μετρά αυτή την ώρα σε όλη την περίοδο και για όλες τις θέσεις: την 1η μέρα μπαίνει όποιος ' +
        'γυρίζει ως τότε, την τελευταία μένει όποιος φεύγει μετά την ώρα αλλαγής, τις ενδιάμεσες πρέπει να είναι όλη ' +
        'μέρα. Η 1η μέρα βάζει πρώτα όσους είναι ελεύθεροι όλες τις μέρες. ' +
        (weapons ? 'Η ΦΡΟΥΡΑ και ο Οπλισμός κρατούν' : 'Η ΦΡΟΥΡΑ κρατά') +
        ' τις ώρες των θέσεων.'}
    </span>
  );
}

/** «Για άδειες και εξόδους» with only the open ones; «Για τις απουσίες» when both are closed. */
function forWhat(leave: boolean, outs: boolean): string {
  if (leave && outs) return 'Για άδειες και εξόδους';
  if (leave) return 'Για άδειες';
  return outs ? 'Για εξόδους' : 'Για τις απουσίες';
}

/** The days of a period: a whole number from 2 to 31 (empty or text gives 2). */
const stayDays = (v: string) => Math.max(2, Math.min(31, Math.floor(+v) || 2));

/** The checkbox «Ίδια άτομα για Χ μέρες», then the days and the first day; shown only when editing a service. */
export function StayField({ form, id }: StayFieldProps) {
  const { b, f, set } = form;
  const shows = dutyShows(useStore().state.settings);
  if (!b) return null;
  return (
    <div className="field stay-field">
      <label className="rule">
        <input
          type="checkbox"
          className="ui-check"
          checked={f.stay}
          onChange={(e: ChangeEvent<HTMLInputElement>) => set({ stay: e.target.checked })}
        />
        <span>
          <b>Ίδια άτομα για Χ μέρες</b>
          <small>
            Η πρώτη μέρα κάθε περιόδου γεμίζει με τη σειρά δικαιοσύνης· τις επόμενες μέρες της περιόδου κάθε θέση κρατά
            το ίδιο άτομο.
          </small>
        </span>
      </label>
      {f.stay && (
        <div className="stay-field__body">
          <div className="stay-field__days">
            <div className="field">
              <label className="field__label" htmlFor={id + '-sd'} {...tipProps('block.stayDays')}>
                Μέρες (2–31)
              </label>
              <input
                id={id + '-sd'}
                type="number"
                min="2"
                max="31"
                className="ui-input stay-field__num"
                value={f.stayDays}
                onChange={(e: ChangeEvent<HTMLInputElement>) => set({ stayDays: stayDays(e.target.value) })}
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor={id + '-sf'} {...tipProps('block.stayFrom')}>
                Από
              </label>
              <DateField
                id={id + '-sf'}
                className="ui-input"
                value={f.stayFrom}
                onChange={(e: ValueEvent) => set({ stayFrom: e.target.value || '' })}
              />
            </div>
            <TimeField
              id={id + '-sa'}
              label="Αλλαγή στις"
              tip="block.stayAt"
              value={f.stayAt}
              onChange={(v: string) => set({ stayAt: v })}
              help="Κενό = όπως σήμερα (οι ώρες κάθε θέσης)"
            />
          </div>
          {atHelp(normTime(f.stayAt), shows)}
          <span className="field__help">
            {'Οι περίοδοι μετριούνται από αυτή τη μέρα (π.χ. κάθε Δευτέρα για 7 μέρες). Αν κάποιος δεν μπορεί μια ' +
              'μέρα (' +
              [shows.leave ? 'άδεια' : '', shows.outs ? 'έξοδος' : '', 'ΕΥ…'].filter(Boolean).join(', ') +
              '), μπαίνει άλλος μόνο για εκείνη τη μέρα και την επόμενη γυρίζει. Κάθε μέρα μετρά μία υπηρεσία. Μέσα ' +
              'στην περίοδο δεν ισχύει η ανάπαυση για τον ίδιο άνθρωπο· ο «Μόνιμος» της θέσης προηγείται.'}
          </span>
        </div>
      )}
    </div>
  );
}
