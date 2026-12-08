// The question of «Πρότεινε για τις κενές»: days of the next period that hold another team (PR 2.4, R3-2).
// Purpose: `StayClashDialog`: the days with the name of the man who holds each and the one who would take it, then
//   «Αντικατάστησέ τους», «Μόνο τις κενές» or «Άκυρο».
// Does NOT: run the command (model/useStayPropose.ts).
// Owner layer: renderer/pages/guard. Why: the proposal used to leave these days as they were and only named them.
// Covering test: test/pr24-no-duty-until.test.ts.
import { dm } from '../../../../shared/dates';
import type { StayClash } from '../../../../core/commands/handlers/stayNext';
import { Button, Dialog } from '../../../shared/ui';

/** Props of {@link StayClashDialog}. */
export interface StayClashDialogProps {
  days: StayClash[];
  /** `replace`: the days go to the new man; else only the empty seats are filled. */
  onGo: (replace: boolean) => void;
  onClose: () => void;
}

/** The question. */
export function StayClashDialog({ days, onGo, onClose }: StayClashDialogProps) {
  return (
    <Dialog
      title="Μέρες που έχουν άλλη ομάδα"
      description="Η πρόταση βάζει τον ίδιο άνθρωπο όλες τις μέρες της περιόδου. Αυτές τις μέρες κρατά ήδη θέση άλλος."
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button variant="outline" onClick={() => onGo(false)}>
            Μόνο τις κενές
          </Button>
          <Button data-autofocus="" onClick={() => onGo(true)}>
            Αντικατάστησέ τους
          </Button>
        </>
      }
    >
      <ul className="stay-next__clash">
        {days.map((x) => (
          <li key={x.date}>
            <b>{dm(x.date)}</b> · {x.from} → {x.to}
          </li>
        ))}
      </ul>
      <p className="note">Μία αναίρεση παίρνει πίσω όλη την πρόταση.</p>
    </Dialog>
  );
}
