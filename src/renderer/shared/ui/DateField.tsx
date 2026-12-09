// Date field «ηη/μμ/εεεε» with a list of days.
// Purpose: `DateField` is a Combo that lists today, tomorrow, the day after, the days around the chosen one (with their
//   weekday name and holidays) and «Ημερολόγιο…» for a far day. It can also be typed: «21/10», «21.10.26», «21-10-2026».
// Does NOT: accept a day outside `min`/`max`, or an invalid one (the text goes back to the last good date on blur).
// Owner layer: renderer/shared/ui (reads today and the holidays from the store through shared/model).
// Covering test: test/date-time-fields.test.ts.
// @decision 12/10: dates are written dd/mm/yyyy.
// `onChange` gets `{ target: { value: 'εεεε-μμ-ηη' } }` like the browser's date input, only for a valid day inside
// min/max.
import { Fragment, type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import { addDays, dmy, dow, parseDmy, type ISODate } from '../../../shared/dates';
import { holName } from '../../../shared/rules';
import type { Settings } from '../../../shared/domain';
import { useStore } from '../model/store';
import { Combo, type ComboOpt, type ComboProps } from './Combo';
import { valueEvent, type ValueEvent } from './dropdown';

/** Props of `DateField`; other `<input>` attributes (id, aria-label, disabled…) go to the Combo. */
export interface DateFieldProps extends Omit<ComboProps, 'value' | 'onChange' | 'options'> {
  /** ISODate, or empty. */
  value?: ISODate | '' | null;
  onChange?: (e: ValueEvent) => void;
  /** ISODate: earliest day (for «Έως»: also adds «5/7/10/14 μέρες» quick choices). */
  min?: ISODate;
  /** ISODate: latest day. */
  max?: ISODate;
  /** An optional date: an empty field clears the date (`onChange` gets ''); else the old date comes back. */
  clearable?: boolean;
  /**
   * PR 2.5 (P-053): a typed day that cannot be used stays in the field (red) instead of going back to the old day, and
   * this gets its text; it gets '' when the field is good again. Without it the text goes back, as before.
   */
  onReject?: (text: string) => void;
}

// Milliseconds of rest after which a typed, valid day is taken without Enter or leaving the field.
const TYPED_PAUSE = 800;

// The Combo value of the last option: opens the browser's date picker.
const CAL = '\u0001cal';

interface OptionsInput {
  settings: Settings;
  today: ISODate;
  anchor: ISODate;
  min?: ISODate;
  ok: (d: ISODate | null) => d is ISODate;
}
// Quick choices, then the days from 7 before to 30 after the anchor, then the calendar entry.
function dateOptions({ settings, today, anchor, min, ok }: OptionsInput): ComboOpt[] {
  const lbl = (d: ISODate, rel?: string) => {
    const h = holName(settings, d);
    return (
      dow(d) + ' ' + dmy(d) + (rel ? ' · ' + rel : d === today ? ' · σήμερα' : '') + (h && h !== 'ΣΚ' ? ' · ' + h : '')
    );
  };
  // «Έως» (with min): and how many days it lasts, counting both
  const quick: [ISODate, string][] = [
    [today, 'σήμερα'],
    [addDays(today, 1), 'αύριο'],
    [addDays(today, 2), 'μεθαύριο'],
    [addDays(today, -1), 'χθες'],
    ...(min ? [5, 7, 10, 14].map((n) => [addDays(min, n - 1), n + ' μέρες'] as [ISODate, string]) : []),
  ];
  const days = Array.from({ length: 38 }, (_, i) => addDays(anchor, i - 7));
  return [
    ...quick.filter(([d]) => ok(d)).map(([d, rel]) => ({ value: dmy(d), label: lbl(d, rel), group: 'Γρήγορα' })),
    ...days.filter(ok).map((d) => ({ value: dmy(d), label: lbl(d), group: 'Μέρες' })),
    { value: CAL, label: 'Άλλη μέρα από το ημερολόγιο…', group: ' ' },
  ];
}

/**
 * The text the field shows after its value changed. After a commit by the pause (`paused`) the user may still be
 * typing («15/1» then «2» for 15/12), so the typed text stays; else the text is the formatted date.
 * @see test/pr26-date-pause.test.ts
 */
export function textAfterValue(shown: string, typed: string, paused: boolean): string {
  return paused ? typed : shown;
}

// The browser's date picker; an old engine without `showPicker` just gets the focus.
function openCalendar(input: HTMLInputElement | null) {
  try {
    input?.showPicker();
  } catch {
    input?.focus();
  }
}

/** The date field. */
export function DateField({ value, onChange, min, max, className, clearable, onReject, ...rest }: DateFieldProps) {
  const { state, today } = useStore();
  const shown = value ? dmy(value) : '';
  const [text, setText] = useState(shown);
  // true after the pause took a half-typed day: the text stays as typed until blur / Enter / a pick (P-221 b)
  const paused = useRef(false);
  useEffect(() => setText((t) => textAfterValue(shown, t, paused.current)), [shown]);
  const cal = useRef<HTMLInputElement>(null);
  // a typed day without a year or without leaving the field still counts after a short pause (P-221 b)
  const idle = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(idle.current), []);
  const ok = (d: ISODate | null): d is ISODate => !!d && (!min || d >= min) && (!max || d <= max);
  const anchor = value || today;
  const opts = useMemo(
    () => dateOptions({ settings: state.settings, today, anchor, min, ok }),
    [anchor, today, min, max, state.settings],
  );
  const commit = (t: string) => {
    paused.current = false;
    if (clearable && !t.trim()) {
      setText('');
      if (value) onChange?.(valueEvent(''));
      return;
    }
    const d = parseDmy(t, anchor);
    if (ok(d)) {
      setText(dmy(d));
      onReject?.('');
      if (d !== value) onChange?.(valueEvent(d));
    } else if (onReject) onReject(t.trim());
    else setText(shown);
  };
  const change = (e: { target: { value: string } }) => {
    const t: string = e.target.value;
    if (t === CAL) {
      openCalendar(cal.current);
      return;
    }
    paused.current = false;
    setText(t);
    // with the year, or from the list: at once; otherwise when you leave the field or press Enter
    const d = parseDmy(t, anchor);
    clearTimeout(idle.current);
    if (ok(d) && /\d{4}\s*$/.test(t) && d !== value) onChange?.(valueEvent(d));
    else if (ok(d) && d !== value) {
      idle.current = setTimeout(() => {
        paused.current = true;
        onChange?.(valueEvent(d));
      }, TYPED_PAUSE);
    }
  };
  return (
    <Fragment>
      <Combo
        {...rest}
        className={className || 'ui-input'}
        inputMode="numeric"
        placeholder="ηη/μμ/εεεε"
        options={opts}
        value={text}
        aria-invalid={(text && !ok(parseDmy(text, anchor))) || undefined}
        onChange={change}
        onBlur={() => {
          clearTimeout(idle.current);
          commit(text);
        }}
        onKeyDown={(e) => e.key === 'Enter' && commit(text)}
      />
      {calInput(cal, value, min, max, (d) => ok(d) && onChange?.(valueEvent(d)))}
    </Fragment>
  );
}

/** The hidden native calendar that «Ημερολόγιο…» opens; `pick` gets the chosen day (empty is ignored). */
function calInput(
  cal: RefObject<HTMLInputElement>,
  value: DateFieldProps['value'],
  min: ISODate | undefined,
  max: ISODate | undefined,
  pick: (d: ISODate) => unknown,
) {
  return (
    <input
      ref={cal}
      type="date"
      className="datefld__cal"
      tabIndex={-1}
      aria-hidden="true"
      value={value || ''}
      min={min}
      max={max}
      onChange={(e) => e.target.value && pick(e.target.value)}
    />
  );
}
