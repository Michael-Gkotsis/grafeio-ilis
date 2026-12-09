// The sentence that says why a daily screen shows tomorrow.
// Purpose: `OpenDayNote`: after the change hour a daily screen opens on tomorrow; this line says «Δείχνει αύριο (μετά τις 14:00)»
//   with the button «Σήμερα» (P-127, P-113, P-070).
// Does NOT: choose the day (the screen does, through `onToday`) or draw anything on another day.
// Owner layer: renderer/shared/ui. Why: Υπηρεσίες, Εξοδούχοι and Ημερήσια Διαταγή say it in ONE place and the same words.
// Covering test: test/pr210-open-day-note.test.ts.
import type { ISODate } from '../../../shared/dates';
import { useOpenDay } from '../model/useOpenDay';
import { Button } from './Button';

/** The words of the line (pure: tested alone). */
export const openDayText = (start: string): string => 'Δείχνει αύριο (μετά τις ' + start + ')';

/** The line, only while `value` is the day that opened because of the hour. `onToday` runs on «Σήμερα». */
export function OpenDayNote({ value, onToday }: { value: ISODate; onToday: () => void }) {
  const open = useOpenDay();
  if (!open.late || value !== open.day) return null;
  return (
    <p className="openday">
      <span>{openDayText(open.start)}</span>
      <Button variant="outline" size="sm" onClick={onToday}>
        Σήμερα
      </Button>
    </p>
  );
}
