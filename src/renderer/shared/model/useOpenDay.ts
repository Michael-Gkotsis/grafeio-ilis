// The day a daily screen opens on, as a hook.
// Purpose: `useOpenDay()` = `openDayOf` with today, the minute clock and the change hour of the settings.
// Does NOT: remember a day the user picked (the route params do) or draw the sentence (`DateBar` does).
// Owner layer: renderer/shared/model. Why: Υπηρεσίες, Εξοδούχοι and Ημερήσια Διαταγή must use ONE rule.
// Covering test: test/pr210-open-day.test.ts.
import type { ISODate } from '../../../shared/dates';
import { dutyStartOf } from '../../../shared/domain';
import { openDayOf, type OpenDay } from '../../../core/duty/openDay';
import { useNowMin } from '../lib/clock';
import { useStore } from './store';

/** The day to open on (`day`), whether it is tomorrow because of the hour (`late`) and the change hour (`start`). */
export function useOpenDay(): OpenDay {
  const { state, today } = useStore();
  const now = useNowMin();
  return openDayOf(today, now, dutyStartOf(state.settings));
}

/** The day a screen shows: the one the route chose, else the open day (the hook always runs: hook order never changes). */
export function useShownDay(chosen?: string): ISODate {
  const open = useOpenDay();
  return chosen || open.day;
}
