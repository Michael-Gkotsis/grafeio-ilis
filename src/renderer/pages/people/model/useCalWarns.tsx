// The ⚠ of the «Ημερολόγιο μήνα» (main #438, Michael 1/12): duties that break a rule now, with the checks of the Θέσεις.
// Purpose: `useCalWarns`: the warnings of the month (`warns`, null while «Δείξε ⚠» is off), the list of the bar,
//   the lines per soldier for the «Λίστα» panel, «Επόμενη ⚠» (model/useCalWarnJump.ts) and the switch (pref `calWarn`, per PC).
// Does NOT: compute a warning (core/cadre/calDuty.ts `calWarns`) or draw (ui/CalWarnBar.tsx, ui/CalWarnList.tsx).
// Owner layer: renderer/pages/people. Why: screen only, never in an Excel or Word.
// Covering test: test/monthcal-assign.test.ts.
import { useMemo, useRef, useState } from 'react';
import { calWarns, type CalWarns } from '../../../../core/cadre/calDuty';
import type { CalModel } from '../../../../core/cadre/monthCal';
import { usePrefs } from '../../../shared/lib/prefs';
import { useStore } from '../../../shared/model';
import { warnGroups, warnList, type WarnGroup } from './calDutyView';
import { useCalWarnJump } from './useCalWarnJump';

/** What {@link useCalWarns} returns. */
export interface CalWarnState {
  /** The ⚠ of the month for the grid; null while «Δείξε ⚠» is off. */
  warns: CalWarns | null;
  list: ReturnType<typeof warnList>;
  /** The ⚠ of the shown platoon per soldier (the side panel «Λίστα»). */
  groups: WarnGroup[];
  on: boolean;
  setOn: (v: boolean) => void;
  next: () => void;
  /** The row the grid must have drawn for the last jump. */
  reach?: string;
  /** «Κελί i από N: …» of the cell «Επόμενη ⚠» showed last (main #561). */
  at: string | null;
  /** Scrolls to and flashes the cell of a line of the list. */
  pick: (pid: number, i: number) => void;
  /** The side panel «Λίστα» is open. */
  listOpen: boolean;
  setListOpen: (v: boolean) => void;
  /** The root of the screen, where «Επόμενη ⚠» looks for the marked cells. */
  rootRef: React.RefObject<HTMLDivElement>;
}

/**
 * The ⚠ of the month `base` (all platoons); the bar counts the shown `model`; `rows` = those the filters leave; `onShow`
 * brings a day column into view before a jump to it.
 */
export function useCalWarns(
  base: CalModel,
  model: CalModel,
  rows?: CalModel['rows'],
  onShow?: (i: number) => void,
): CalWarnState {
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
  const groups = useMemo(() => warnGroups(model, warns), [model, warns]);
  const rootRef = useRef<HTMLDivElement>(null);
  const [listOpen, setListOpen] = useState(false);
  const { at, reach, next, pick } = useCalWarnJump(rootRef, model, on ? warns : null, rows, onShow);
  return {
    warns: on ? warns : null,
    list,
    groups,
    on,
    setOn: (v) => set('calWarn', v),
    next,
    at,
    reach,
    pick,
    listOpen,
    setListOpen,
    rootRef,
  };
}
