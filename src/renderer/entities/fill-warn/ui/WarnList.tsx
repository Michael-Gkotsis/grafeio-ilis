// The list «Χωρίς άλλη επιλογή»: one row per seat (the seat code, who in bold, the reason under it).
// Purpose: `WarnList`, a `<ul>` of the lines of an auto-fill (or of the ⚠ of the «Ημερολόγιο μήνα»), with a heading per
//   day when `groupByDay` is on and the lines start with dd/mm; a row is a button when `onPick` is given.
// Does NOT: split a text into lines (model/fillWarn.ts) or keep any state.
// Owner layer: renderer/entities/fill-warn. Why: the toast, the month-fill result, the Ιστορικό and the calendar list
//   show the same rows (main #561); BEM block `wl` in fillWarn.css.
// Covering test: test/fill-warn-ui.test.ts.
import type { ISODate } from '../../../../core/lib/dates';
import { cx } from '../../../shared/lib/cx';
import { dayLabel, warnParts, type WarnPart } from '../model/fillWarn';

/** Props of {@link WarnList}. */
export interface WarnListProps {
  /** Texts (split here with `labelToCode`) or lines already split. */
  items: (string | WarnPart)[];
  /** Seat label → code, see `labelMap`. */
  labelToCode?: Map<string, string>;
  /** A heading per day, when the lines have a day (a month fill, old entries of the Ιστορικό). */
  groupByDay?: boolean;
  /** ISODate of the action: gives the weekday of the heading («Τετ 02/12»). */
  since?: ISODate;
  className?: string;
  /** Makes each row a button; gets the line and its position. */
  onPick?: (p: WarnPart, i: number) => void;
}

// The seat code, then the person (bold) and the reason; a line with no seat gets a «!» mark.
function inner(w: WarnPart) {
  return (
    <>
      {w.seat ? (
        <span className="wl__k">{w.seat}</span>
      ) : (
        <span className="wl__k is-none" aria-hidden="true">
          !
        </span>
      )}
      <span className="wl__t">
        {w.who ? <b>{w.who}</b> : ''}
        <span className="wl__y">{w.why}</span>
      </span>
    </>
  );
}

/** The list. */
export function WarnList({ items, labelToCode, groupByDay, since, className, onPick }: WarnListProps) {
  const parts = items.map((x) => (typeof x === 'string' ? warnParts(x, labelToCode) : x));
  // a day heading goes before the first line of a new day; a line with no day does not end the day before it
  const heads = parts.reduce<{ last: string; out: (string | null)[] }>(
    (a, w) => {
      a.out.push(groupByDay && w.day && w.day !== a.last ? w.day : null);
      return { last: w.day || a.last, out: a.out };
    },
    { last: '', out: [] },
  ).out;
  return (
    <ul className={cx('wl', className)}>
      {parts.flatMap((w, i) => [
        heads[i] ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: the lines have no identity: position is the key
          <li key={`d${i}`} className="wl__day">
            {since ? dayLabel(heads[i] as string, since) : heads[i]}
          </li>
        ) : null,
        // biome-ignore lint/suspicious/noArrayIndexKey: the lines have no identity: position is the key
        <li key={i} className={onPick ? undefined : 'wl__row'}>
          {onPick ? (
            <button type="button" className="wl__row" onClick={() => onPick(w, i)}>
              {inner(w)}
            </button>
          ) : (
            inner(w)
          )}
        </li>,
      ])}
    </ul>
  );
}
