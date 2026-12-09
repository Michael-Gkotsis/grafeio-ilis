// The day strip: one track of day buttons, each with the state of its day in words.
// Purpose: `DateBar` is one track of buttons for the given days (weekday and date, «σήμερα»/«αύριο» named). A day says its
//   state in words under the date («2 κενές», «όλες γεμάτες ✓», «αργία»), so the person sees which day needs work before
//   opening it (UX v2, plan section 8). It starts with «‹» (the day before) and a date field for any other day (P-193).
// Does NOT: choose the days (the caller passes `days`), keep the selection (`value` and `onChange` do) or compute the
//   state of a day (the caller passes `note`, or `count` for empty seats).
// Owner layer: renderer/shared/ui (reads today and the holidays from the store through shared/model).
// Why: the colour is never the only sign: a holiday and a problem are words, the tone only adds colour.
// Covering test: test/ux-shared-parts.test.ts, test/screens-main.test.ts (the duty and outs screens).
import type { ISODate } from '../../../shared/dates';
import { addDays, dm, dow } from '../../../shared/dates';
import { holName, isHol } from '../../../shared/rules';
import { cx } from '../lib/cx';
import { useStore } from '../model/store';
import { DateField } from './DateField';
import { Strip } from './Strip';

/** The state of one day, in words. `tone` only colours the words (they mean the same without it). */
export interface DayNote {
  text: string;
  tone?: 'ok' | 'warn' | 'bad';
}

/**
 * The words of a count of empty seats: «2 κενές», «1 κενή», «όλες γεμάτες ✓» (`n` is 0 or more). Empty seats win; with none,
 * `broken` seats that break a rule say «⚠ 2 σπάνε κανόνα» (`warn`) instead of «όλες γεμάτες ✓».
 */
export function emptyNote(n: number, broken = 0): DayNote {
  if (n) return { text: n + (n === 1 ? ' κενή' : ' κενές'), tone: 'bad' };
  if (broken) return { text: '⚠ ' + (broken === 1 ? '1 σπάει κανόνα' : broken + ' σπάνε κανόνα'), tone: 'warn' };
  return { text: 'όλες γεμάτες ✓', tone: 'ok' };
}

/** Props of `DateBar`. */
export interface DateBarProps {
  /** ISODate: the selected day. */
  value: ISODate;
  onChange: (d: ISODate) => void;
  /** ISODates, in order. */
  days: ISODate[];
  /** Empty seats of a day: shown as words with `emptyNote` (0 = «όλες γεμάτες ✓»); `null` for none. */
  count?: (d: ISODate) => number | null;
  /** Filled seats of a day that break a rule: with no empty seat they replace «όλες γεμάτες ✓» (see `emptyNote`). */
  broken?: (d: ISODate) => number;
  /** The state of a day in words (counts of outs, «κανένας»…). It wins over `count`; `null` for none. */
  note?: (d: ISODate) => DayNote | string | null;
}

/** The day buttons. */
export function DateBar({ value, onChange, days, count, broken, note }: DateBarProps) {
  const { state, today, tomorrow } = useStore();
  return (
    <Strip className="datebar" role="group" aria-label="Ημερομηνία">
      <span className="datebar__other">
        <span className="datebar__lbl">Άλλη μέρα</span>
        <span className="datebar__ctl">
          <button
            type="button"
            className="datebar__prev"
            aria-label="Προηγούμενη μέρα"
            data-tip="Προηγούμενη μέρα"
            onClick={() => onChange(addDays(value, -1))}
          >
            ‹
          </button>
          <DateField
            className="ui-input datebar__pick"
            aria-label="Άλλη ημερομηνία"
            value={value}
            onChange={(e) => e.target.value && onChange(e.target.value)}
          />
        </span>
      </span>
      {days.map((d) => {
        const hol = isHol(state.settings, d);
        const n: number | null = count ? count(d) : null;
        const given = note ? note(d) : null;
        const nt: DayNote | null =
          typeof given === 'string' ? { text: given } : given || (n == null ? null : emptyNote(n, broken?.(d) || 0));
        const words = [hol && 'αργία', nt?.text].filter(Boolean).join(' · ');
        const tip = [
          hol && 'Αργία: ' + holName(state.settings, d),
          n != null &&
            (n
              ? n + (n === 1 ? ' κενή θέση' : ' κενές θέσεις')
              : broken?.(d)
                ? 'Πλήρης, αλλά ' + broken(d) + ' σπάνε κανόνα'
                : 'Πλήρης'),
        ]
          .filter(Boolean)
          .join(' · ');
        return (
          <button
            key={d}
            type="button"
            className="daybtn"
            aria-pressed={value === d}
            data-tip={tip || undefined}
            onClick={() => onChange(d)}
          >
            <span className="daybtn__d">
              {dow(d)} {dm(d)}
              {d === today ? <small> σήμερα</small> : d === tomorrow ? <small> αύριο</small> : null}
            </span>
            {words ? <span className={cx('daybtn__n', nt?.tone && 'is-' + nt.tone)}>{words}</span> : null}
          </button>
        );
      })}
    </Strip>
  );
}
