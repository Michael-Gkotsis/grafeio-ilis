// «Προαναχώρηση»: the early departure of a soldier's leave, in the leave dialogs.
//
// Purpose: `PreField` (the tick, and when it is on the day, the time and what it means for the day) and `PreTimeSlot`
//   (what stands in place of the departure time when the early departure has its own time).
// Does NOT: check or save the early departure (`preProblem` and the commands do).
// Owner layer: renderer/entities/status (reads the ΗΚΑΙ time from the store through shared/model).
// Why: Michael 28/11: the same fields in «Δήλωση» (and «Διόρθωση…»), «Ώρες και κατεύθυνση…» and the leave request.
// Covering test: test/proanaxorisi-screen.test.ts.
import type { ChangeEvent } from 'react';
import { addDays, daysBetween, dm, dow, type ISODate } from '../../../../shared/dates';
import { DEFAULT_HK_TIME } from '../../../../shared/rules';
import { normTime } from '../../../../shared/hours';
import { HK } from '../../../../shared/unit';
import { useStore } from '../../../shared/model/store';
import { fnShown } from '../../../shared/lib/functions';
import { joinWords } from '../../../shared/lib/joinWords';
import { DateField, TimeField } from '../../../shared/ui';
import { preHint } from '../model/pre';

/** The fields `PreField` changes: the tick, the day and the time of the early departure. */
export interface PrePatch {
  pre?: boolean;
  preDate?: string;
  preTime?: string;
}
/** Props of `PreField`. */
export interface PreFieldProps {
  /** Prefix of the ids of the day and time fields. */
  id: string;
  /** ISODate: the official first day of the leave («Από»). */
  first: ISODate;
  /** ISODate: the last day of the leave. */
  to: ISODate;
  on: boolean;
  /** ISODate of the early departure, or ''. */
  date: string;
  /** «ΩΩ:ΛΛ», or '' (the whole day). */
  time: string;
  onChange: (patch: PrePatch) => void;
}

/** What the early departure means for the day: absent from that time, and present or absent in the ΗΚΑΙ. */
function PreMeaning({ first, to, date, time }: Pick<PreFieldProps, 'first' | 'to' | 'date' | 'time'>) {
  const { state } = useStore();
  const hk = state.rules.hkTime || DEFAULT_HK_TIME;
  const t = normTime(time);
  const n = daysBetween(first, to);
  const when = dow(date) + ' ' + dm(date);
  const duty = fnShown(state.settings, 'guard');
  const outs = fnShown(state.settings, 'outs');
  const hkai = fnShown(state.settings, 'hkai');
  const not = joinWords(
    [duty && 'δεν μπαίνει σε υπηρεσία' + (t ? ' που τελειώνει μετά τις ' + t : ''), outs && 'δεν βγαίνει έξοδο'],
    'και',
  );
  return (
    <p className="pre-field__note">
      Οι ημέρες άδειας μετρούν από{' '}
      <b>
        {dow(first)} {dm(first)}
      </b>{' '}
      ({n} {n === 1 ? 'ημέρα' : 'ημέρες'}).{' '}
      {!(duty && outs && hkai) ? (
        <>
          Τη <b>{when}</b> {t ? 'από τις ' + t + ' λείπει' : 'λείπει όλη τη μέρα'}
          {not ? ': ' + not : ''}.
          {t && hkai && ' Στην ' + HK() + ' της ' + when + ' μετρά ' + (t > hk ? 'παρών.' : 'απών.')}
        </>
      ) : t ? (
        <>
          Τη <b>{when}</b> από τις {t} λείπει: δεν μπαίνει σε υπηρεσία που τελειώνει μετά τις {t} και δεν βγαίνει έξοδο.
          Στην {HK()} της {when} μετρά{' '}
          {t > hk ? (
            <>
              <b>παρών</b> (φεύγει μετά τις {hk})
            </>
          ) : (
            <>
              <b>απών</b> (φεύγει ως τις {hk})
            </>
          )}
          .
        </>
      ) : (
        <>
          Τη <b>{when}</b> λείπει όλη τη μέρα: δεν μπαίνει σε υπηρεσία και δεν βγαίνει έξοδο.
        </>
      )}
    </p>
  );
}

/**
 * The tick «Προαναχώρηση» and, when it is on, the day (at most 3 days before `first`) and the optional time. Ticking it
 * proposes the day before `first`.
 * @decision Michael 28/11: only a soldier's regular, honorary and own-kind leave.
 */
export function PreField({ id, first, to, on, date, time, onChange }: PreFieldProps) {
  const ok = !!date && date < first;
  return (
    <div className={'pre-field' + (on ? ' pre-field--on' : '')}>
      <label className="rule">
        <input
          type="checkbox"
          className="ui-check"
          checked={on}
          onChange={(e: ChangeEvent<HTMLInputElement>) =>
            onChange({ pre: e.target.checked, ...(e.target.checked && !ok ? { preDate: addDays(first, -1) } : {}) })
          }
        />
        <span>
          <b>Προαναχώρηση</b>
          <small>Φεύγει πριν από την πρώτη μέρα της άδειας.</small>
        </span>
      </label>
      {on && (
        <div className="pre-field__body">
          <div className="field-row">
            <div className="field">
              <label className="field__label" htmlFor={id + '-d'}>
                Ημερομηνία προαναχώρησης
              </label>
              <DateField
                id={id + '-d'}
                className="ui-input"
                max={addDays(first, -1)}
                value={date}
                onChange={(e) => e.target.value && onChange({ preDate: e.target.value })}
              />
              <span className="field__help">{preHint(date, first)}</span>
            </div>
            <TimeField
              id={id + '-t'}
              label="Ώρα προαναχώρησης"
              value={time}
              onChange={(v: string) => onChange({ preTime: v })}
              help="Προαιρετικό · κενό = όλη τη μέρα"
            />
          </div>
          {ok && <PreMeaning first={first} to={to} date={date} time={time} />}
        </div>
      )}
    </div>
  );
}

/** In place of the departure time while the early departure is on: its time is set in «Προαναχώρηση» below. */
export function PreTimeSlot({ label }: { label: string }) {
  return (
    <div className="field">
      <span className="field__label">{label}</span>
      <span className="ui-input ui-input--static">—</span>
      <span className="field__help">με προαναχώρηση: η ώρα μπαίνει κάτω</span>
    </div>
  );
}
