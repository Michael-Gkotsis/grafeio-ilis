// The warning under the ΗΚΑΙ preview when leaves start on the day but the switch «Άδειες στο 3. Άδειες» is off.
// Purpose: `HkLeavesNotice`: the sentence of the export check and two buttons, «Γράψε τις σήμερα» (this day only) and
//   «Γράφε τις πάντα» (the section default in «Ενότητες της ΗΚΑΙ»). Nothing on a day with no new leaves.
// Does NOT: change the default (it stays off) or the paper by itself: only the buttons do.
// Owner layer: renderer/pages/hkai. Why: P-124, the back page was empty and nothing said why.
// Covering test: test/hkai-leaves-closed.test.ts.
import { hkaiLeavesClosed, leavesClosedText } from '../../../../shared/hkaiText';
import { useLeavesAlways, useStore } from '../../../shared/model';
import { Alert, Button } from '../../../shared/ui';
import { useLeavesToggle } from '../model/useLeavesToggle';

/** `date` is an ISODate; `onToggle` runs after «Γράψε τις σήμερα» (the screen flips to the back page). */
export function HkLeavesNotice({ date, onToggle }: { date: string; onToggle: () => void }) {
  const { state } = useStore();
  const { set } = useLeavesToggle(date, onToggle);
  const { always } = useLeavesAlways();
  const n = hkaiLeavesClosed(state, date);
  if (!n) return null;
  return (
    <Alert tone="warn">
      <span>{leavesClosedText(n)}</span>
      <Button size="sm" onClick={() => set(true)}>
        Γράψε τις σήμερα
      </Button>
      <Button size="sm" variant="outline" onClick={() => always()}>
        Γράφε τις πάντα
      </Button>
    </Alert>
  );
}
