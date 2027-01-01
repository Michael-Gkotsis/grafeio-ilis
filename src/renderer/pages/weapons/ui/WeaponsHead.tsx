// The one-line head of «Οπλισμός», the same on all four tabs.
// Purpose: `WeaponsHead`: the title, the tabs, and (tabs «Όπλα ανά άτομο» and «Κινήσεις») the day with «‹» «›»; a press on
//   the day opens the date field. The registry tabs have their main button (`action`) in that place. Under it the quote, only on a window at least 800 px high (CSS).
// Does NOT: keep the day (the route does) or draw the tab contents.
// Owner layer: renderer/pages/weapons. Why: new look, step 1: the tabs stay in the same place on every tab.
// Covering test: test/weapons-look-screen.test.ts, test/screens-main.test.ts.
import type { ReactNode } from 'react';
import { useStore } from '../../../shared/model';
import { DateField } from '../../../shared/ui';
import { addDays, dm, dow, type ISODate } from '../../../../shared/dates';
import { isHol } from '../../../../shared/rules';

const QUOTE = "«Το θέμα είναι ο οπλισμός» - Λοχαγός Μ. Γ' ΕΣΣΟ 2026";

/** The day of the screen and how to change it. */
export interface WeaponDay {
  date: ISODate;
  onChange: (d: ISODate) => void;
}

/** «‹ Παρ 01/01 σήμερα ›»: any day can be typed or picked from the field under the words. */
function DayPick({ date, onChange }: WeaponDay) {
  const { state, today, tomorrow } = useStore();
  const word = date === today ? ' σήμερα' : date === tomorrow ? ' αύριο' : '';
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset adds border and legend styling
    <div className="whead__day" role="group" aria-label="Ημερομηνία">
      <button
        type="button"
        className="whead__step"
        aria-label="Προηγούμενη μέρα"
        onClick={() => onChange(addDays(date, -1))}
      >
        ‹
      </button>
      <span className="whead__date">
        <span className="whead__label" aria-hidden="true">
          {dow(date) + ' ' + dm(date) + word}
          {isHol(state.settings, date) && <span className="whead__hol"> · αργία</span>}
        </span>
        <DateField
          className="ui-input whead__pick"
          aria-label="Άλλη ημερομηνία"
          value={date}
          onChange={(e) => e.target.value && onChange(e.target.value)}
        />
      </span>
      <button
        type="button"
        className="whead__step"
        aria-label="Επόμενη μέρα"
        onClick={() => onChange(addDays(date, 1))}
      >
        ›
      </button>
    </div>
  );
}

/** Title, tabs and the day on one line. */
export function WeaponsHead({ tabs, day, action }: { tabs: ReactNode; day?: WeaponDay; action?: ReactNode }) {
  return (
    <header className="whead">
      <div className="whead__line">
        <h1 className="whead__title">Οπλισμός</h1>
        <div className="whead__tabs">{tabs}</div>
        {day && <DayPick {...day} />}
        {action && <div className="whead__action">{action}</div>}
      </div>
      <p className="whead__quote">{QUOTE}</p>
    </header>
  );
}
