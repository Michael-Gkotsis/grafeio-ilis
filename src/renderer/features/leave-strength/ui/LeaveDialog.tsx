// The window «Εκτός δύναμης…»: date, hour, reason and new unit for the ticked soldiers, and what the move touches (PR 2.1).
// Purpose: `LeaveDialog`, opened from the «Επιλογή» of Στρατιώτες and from the card of one soldier.
// Does NOT: count the seats (core/people/leaveGroup.ts), keep the ticks (the list does) or apply the move (the command `leaveStrength`).
// Owner layer: renderer/features/leave-strength. Why: 120 transfers took 600 presses (sim P-236, P-175).
// Covering test: test/pr21-leave-view.test.ts.
import { fnShown } from '../../../shared/lib/functions';
import { useStore } from '../../../shared/model';
import { Button, Dialog, Why } from '../../../shared/ui';
import { leaveTitle } from '../model/leaveView';
import { useLeave } from '../model/useLeave';
import { LeaveFields } from './LeaveFields';

/** Props of `LeaveDialog`. */
export interface LeaveDialogProps {
  /** The soldiers who leave (in the strength). */
  pids: number[];
  onClose: () => void;
  /** Runs after a saved move (the list leaves the selection mode). */
  onDone?: () => void;
}

/** The window. «Βγάλε τους N» runs ONE command: one undo takes the whole group back. */
export function LeaveDialog({ pids, onClose, onDone }: LeaveDialogProps) {
  const { d, set, due, today, impact, rows, miss, save, open } = useLeave(pids, onClose, onDone);
  const { state } = useStore();
  const hkai = fnShown(state.settings, 'hkai');
  const footer = (
    <>
      <Why text={miss} />
      <Button variant="outline" onClick={onClose}>
        Άκυρο
      </Button>
      <Button variant="destructive" disabled={!!miss} why={miss} onClick={save}>
        Βγάλε {pids.length === 1 ? 'τον' : 'τους ' + pids.length}
      </Button>
    </>
  );
  return (
    <Dialog title={leaveTitle(pids.length)} onClose={onClose} footer={footer}>
      <LeaveFields d={d} set={set} today={today} />
      <ul className="leavewin__list">
        {rows.map((r) => (
          <li key={r.key} className={r.warn ? 'leavewin__row leavewin__row--warn' : 'leavewin__row'}>
            <span>{r.label}</span>
            <b>{r.value}</b>
          </li>
        ))}
      </ul>
      {open.weapons && impact.heldCount > 0 && due && (
        <label className="kv__check">
          <input
            type="checkbox"
            className="ui-check"
            checked={d.unassign}
            onChange={(e) => set({ unassign: e.target.checked })}
          />
          <span>Ξεχρέωσέ τα</span>
        </label>
      )}
      <div className="note">
        {due ? 'Βγαίνουν εκτός δύναμης τώρα' : 'Μένουν σε δύναμη ως την ημερομηνία και βγαίνουν μόνοι τους'}
        {hkai ? (
          <>
            . Όποιος φεύγει μετά την ώρα της ΗΚΑΙ μετρά στην ΗΚΑΙ της μέρας και γράφεται στις ΔΙΑΓΡΑΦΕΣ της επόμενης.
            Μία αναίρεση παίρνει πίσω όλους.
          </>
        ) : (
          '. Μία αναίρεση παίρνει πίσω όλους.'
        )}
      </div>
    </Dialog>
  );
}
