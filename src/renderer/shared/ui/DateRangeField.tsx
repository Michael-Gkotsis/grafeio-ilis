// «Από – Έως» pair of date fields.
// Purpose: `DateRangeField` edits a closed range (with the duration line) or an open one (only «Από»).
// Does NOT: hold state; the caller keeps `from` and `to`. Keeps `to >= from` when either changes; a new «Από» moves
// «Έως» by the same number of days.
// Owner layer: renderer/shared/ui.
// Covering test: test/date-time-fields.test.ts, test/screens-dialogs-forms.test.ts.
import { useEffect, useState } from 'react';
import { addDays, daysBetween, dayName, dmy, parseDmy, type ISODate } from '../../../shared/dates';
import { tipProps, type TipId } from '../lib/fieldTips';
import { useStore } from '../model/store';
import { DateField } from './DateField';

/** Props of `DateRangeField`. */
export interface DateRangeFieldProps {
  /** ISODate. */
  from: ISODate;
  /** ISODate. */
  to: ISODate;
  /** Gets both ends after a change. */
  onChange: (from: ISODate, to: ISODate) => void;
  /** Without an end date (only «Από»): «Χωρίς λήξη». */
  open?: boolean;
  /** PR 2.5 (P-053): told when «Έως» holds a day that cannot be used (the text stays in the field, red); false again when fixed. */
  onBad?: (bad: boolean) => void;
  /** The cursor starts in «Έως» («Παράταση…»). */
  focusTo?: boolean;
  /** PE.5: tips of the two labels (ids in shared/lib/fieldTips.ts). */
  fromTip?: TipId;
  toTip?: TipId;
}

/** The red line under a «Έως» that cannot be used: before the start, or not a date. */
export function badToText(text: string, from: ISODate): string {
  const d = parseDmy(text, from);
  if (!d) return 'Δεν διαβάζω την ημερομηνία «' + text + '». Γράψε π.χ. ' + dmy(from) + '.';
  return 'Το «Έως» (' + dmy(d) + ') είναι πριν από το «Από» (' + dmy(from) + '). Γράψε μέρα ίδια ή μετά.';
}

/**
 * The text a «Έως» was typed with when it cannot be used (`bad`, '' = fine), `reject` to set it, and `fresh` that changes
 * to put the field back to the kept day. «Χωρίς λήξη» takes the field away, and so does leaving the step: no stale «bad»
 * may keep the button closed.
 */
function useBadTo(open: boolean | undefined, onBad?: (bad: boolean) => void) {
  const [bad, setBad] = useState('');
  const [fresh, setFresh] = useState(0);
  const reject = (t: string) => {
    setBad(t);
    onBad?.(!!t);
  };
  useEffect(() => {
    if (open && bad) reject('');
  }, [open]);
  useEffect(() => () => onBad?.(false), []);
  return { bad, reject, fresh, reset: () => setFresh(fresh + 1) };
}

/** The pair of date fields. */
export function DateRangeField({ from, to, onChange, open, onBad, focusTo, fromTip, toTip }: DateRangeFieldProps) {
  const { today } = useStore();
  const { bad, reject, fresh, reset } = useBadTo(open, onBad);
  const n = daysBetween(from, to);
  const fromField = (
    <div className="field">
      <label className="field__label" htmlFor="dr-from" {...tipProps(fromTip)}>
        Από *
      </label>
      <DateField
        id="dr-from"
        className="ui-input"
        value={from}
        onChange={(e) => {
          const f = e.target.value;
          if (!f) return;
          // a new «Από» puts a bad «Έως» text away: the field shows the day that is really kept (P-053)
          if (bad) {
            reject('');
            reset();
          }
          // «Έως» follows «Από»: the same number of days stay (a 5-day penalty does not become 9 days, P-056 a)
          onChange(f, to < from ? f : addDays(to, daysBetween(from, f) - 1));
        }}
      />
      <span className="field__help">{dayName(from, today)}</span>
    </div>
  );
  if (open) {
    return (
      <div className="field">
        <div className="field-row">
          {fromField}
          <div className="field">
            <span className="field__label" {...tipProps(toTip)}>
              Έως
            </span>
            <span className="ui-input ui-input--static">Χωρίς λήξη</span>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="field">
      <div className="field-row">
        {fromField}
        <div className="field">
          <label className="field__label" htmlFor="dr-to" {...tipProps(toTip)}>
            Έως *
          </label>
          <DateField
            key={fresh}
            id="dr-to"
            data-autofocus={focusTo ? '' : undefined}
            className="ui-input"
            min={from}
            onReject={onBad ? reject : undefined}
            value={to}
            onChange={(e) => {
              const t = e.target.value;
              if (t) onChange(from, t < from ? from : t);
            }}
          />
          {bad ? (
            <span className="field__error" role="alert">
              {badToText(bad, from)}
            </span>
          ) : (
            <span className="field__help">{dayName(to, today)}</span>
          )}
        </div>
      </div>
      <span className="field__help">
        Διάρκεια: {n} {n === 1 ? 'ημέρα' : 'ημέρες'} (μετρούν και οι δύο ημερομηνίες)
      </span>
    </div>
  );
}
