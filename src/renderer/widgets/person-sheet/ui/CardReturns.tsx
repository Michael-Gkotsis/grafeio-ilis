// «Γύρισε…» and «Διόρθωση επιστροφής…» on the soldier card.
// Purpose: `CardReturns` shows the button «Γύρισε…» for a man on leave (the dialog of «Τελειώνει νωρίτερα») and
//   «Διόρθωση επιστροφής…» for a man with an exit or ΔΝ he has not come back from (the dialog of Εξοδούχοι) (PR 3.1, P-130 P-135).
// Does NOT: decide the rules (`endableOf`, `recentExit`) or write by itself (the two dialogs do).
// Owner layer: renderer/widgets/person-sheet. Why: the right buttons were hidden in the tab «Ιστορικό» and in a list of another screen.
// Covering test: test/pr31-returns-core.test.ts.
import { useState } from 'react';
import { BackFixDialog, recentExit } from '../../../features/back-fix';
import { LeaveEndDialog, endableOf } from '../../../features/leave-end';
import { useNowMin } from '../../../shared/lib/clock';
import { fnShown } from '../../../shared/lib/functions';
import { useStore } from '../../../shared/model';
import { Button } from '../../../shared/ui';

/** The buttons (inside the row of actions of the card) and their dialogs for man `pid`. */
export function CardReturns({ pid }: { pid: number }) {
  const { state, today } = useStore();
  const nowM = useNowMin();
  const [end, setEnd] = useState(false);
  const [fix, setFix] = useState(false);
  const leave = fnShown(state.settings, 'records.leave') ? endableOf(state.statuses, pid, today, nowM) : undefined;
  const exit = fnShown(state.settings, 'outs') ? recentExit(state, pid, today, nowM) : null;
  return (
    <>
      {leave && (
        <Button variant="outline" onClick={() => setEnd(true)} data-tip="Γύρισε από την άδεια: μέρα και ώρα">
          Γύρισε…
        </Button>
      )}
      {exit && (
        <Button
          variant="outline"
          onClick={() => setFix(true)}
          data-tip="Άλλαξε πότε γυρνά από την έξοδο ή τη ΔΝ, με λόγο"
        >
          Διόρθωση επιστροφής…
        </Button>
      )}
      {end && leave && <LeaveEndDialog st={leave} onClose={() => setEnd(false)} />}
      {fix && exit && <BackFixDialog b={exit.b} date={exit.date} onClose={() => setFix(false)} />}
    </>
  );
}
