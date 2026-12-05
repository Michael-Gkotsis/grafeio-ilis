// The bar of the tab «Έλεγχος» of the two screens «Χάρτης…»: the day the form is filled for, and the size of the picture.
// Purpose: `TrialDay` shows the day strip around the chosen day (two days before and after, «Άλλη μέρα» for any other),
//   the picture size choice (children) and «Γεμίζει…» while main fills the form.
// Does NOT: fill the form (main does, `mapTry`) or keep the day (the dialog does).
// Owner layer: renderer/features/cell-map.
// Why: UX v2 step 1 (plan section 8): the same day strip as the daily screens; it replaces the date field and the
//   buttons «‹ Προηγούμενη» / «Επόμενη ›» (a click on the day before or after does the same).
// Covering test: test/cell-map-screen.test.ts, test/cell-map-hk-screen.test.ts.
import type { ReactNode } from 'react';
import { addDays, type ISODate } from '../../../../core/lib/dates';
import { DateBar } from '../../../shared/ui';

/** Props of `TrialDay`. */
export interface TrialDayProps {
  date: ISODate;
  onDate: (date: ISODate) => void;
  busy?: boolean;
  /** The picture size choice of the screen (`Segmented`), after the strip. */
  children?: ReactNode;
}

/** `<div class="cmap__bar">` with the label «Δοκιμή με τη μέρα», the day strip, the zoom (children) and the busy note. */
export function TrialDay({ date, onDate, busy, children }: TrialDayProps) {
  return (
    <div className="cmap__bar">
      <span className="field__label">Δοκιμή με τη μέρα</span>
      <DateBar value={date} onChange={onDate} days={[-2, -1, 0, 1, 2].map((n) => addDays(date, n))} />
      {children}
      {busy && (
        <span className="realpv__busy" role="status">
          Γεμίζει…
        </span>
      )}
    </div>
  );
}
