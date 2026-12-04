// The ⚠ of the «Ημερολόγιο μήνα» (main #438, Michael 1/12): duties that break a rule now, with the checks of the Θέσεις.
// Purpose: `useCalWarns`: the warnings of the month (`warns`, null while «Δείξε ⚠» is off), the list of the bar,
//   «Επόμενη ⚠» (scrolls to the next marked cell and flashes it) and the switch (pref `calWarn`, per PC).
// Does NOT: compute a warning (core/cadre/calDuty.ts `calWarns`) or draw (ui/CalWarnBar.tsx).
// Owner layer: renderer/pages/people. Why: screen only, never in an Excel or Word.
// Covering test: test/monthcal-assign.test.ts.
import { useEffect, useMemo, useRef } from 'react';
import { calWarns, type CalWarns } from '../../../../core/cadre/calDuty';
import type { CalModel } from '../../../../core/cadre/monthCal';
import { usePrefs } from '../../../shared/lib/prefs';
import { useStore } from '../../../shared/model';
import { warnList } from './calDutyView';

/** What {@link useCalWarns} returns. */
export interface CalWarnState {
  /** The ⚠ of the month for the grid; null while «Δείξε ⚠» is off. */
  warns: CalWarns | null;
  list: ReturnType<typeof warnList>;
  on: boolean;
  setOn: (v: boolean) => void;
  next: () => void;
  /** The root of the screen, where «Επόμενη ⚠» looks for the marked cells. */
  rootRef: React.RefObject<HTMLDivElement>;
}

/** The ⚠ of the month `base` (all platoons); the bar counts the shown `model`. */
export function useCalWarns(base: CalModel, model: CalModel): CalWarnState {
  const { state } = useStore();
  const { prefs, set } = usePrefs();
  const on = prefs.calWarn !== false;
  const warns = useMemo(
    () =>
      calWarns(
        state,
        base.days.map((d) => d.d),
        base.rows.map((r) => r.p),
      ),
    // the fields the checks read (not the whole state: a note or an export does not redraw 150+ rows on an Atom)
    [
      state.people,
      state.guards,
      state.dutyLog,
      state.statuses,
      state.settings,
      state.rules,
      state.caps,
      state.baseline,
      state.cadreList,
      state.cadreDuties,
      state.dutyOnce,
      state.dutyHand,
      state.gone,
      base.ym,
    ],
  );
  const list = useMemo(() => warnList(model, warns), [model, warns]);
  const rootRef = useRef<HTMLDivElement>(null);
  const at = useRef(-1);
  useEffect(() => {
    at.current = -1;
  }, [model.ym, model.unit, on]);
  const next = () => {
    const els = rootRef.current?.querySelectorAll<HTMLElement>('td.mg-wr');
    if (!els?.length) return;
    at.current = (at.current + 1) % els.length;
    const el = els[at.current];
    el.scrollIntoView({ block: 'center', inline: 'center' });
    el.classList.add('mg-flash');
    setTimeout(() => el.classList.remove('mg-flash'), 1600);
  };
  return { warns: on ? warns : null, list, on, setOn: (v) => set('calWarn', v), next, rootRef };
}
