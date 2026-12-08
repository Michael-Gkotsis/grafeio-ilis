// The window «Χωρίς υπηρεσία ως…»: many soldiers get no duty (or no armed duty) from today to a date (PR 2.4).
// Purpose: `SkipManyDialog`, opened from the «Επιλογή» of Στρατιώτες and from a room of «Ποιος κάνει τι».
// Does NOT: write the exception (the command `skipMany`) or keep the ticks (the list does).
// Owner layer: renderer/features/skip-many. Why: 170 recruits had to stay off duty until the oath (sim P-251, P-262).
// Covering test: test/pr24-no-duty-until.test.ts.
import { Button, DateField, Dialog, Segmented, Why, type ValueEvent } from '../../../shared/ui';
import { SKIP_KINDS, type SkipKind } from '../model/skipManyView';
import { useSkipMany } from '../model/useSkipMany';

/** Props of {@link SkipManyDialog}. */
export interface SkipManyDialogProps {
  /** The soldiers who get the exception. */
  pids: number[];
  /** What the window opens with: the armed seats only, or all duties. */
  start?: SkipKind;
  onClose: () => void;
  /** Runs after a saved exception (the list leaves the selection mode). */
  onDone?: () => void;
}

/** The window. «Αποθήκευση για N» runs ONE command: one undo takes the whole group back. */
export function SkipManyDialog({ pids, start = 'armed', onClose, onDone }: SkipManyDialogProps) {
  const m = useSkipMany(pids, start, onClose, onDone);
  const footer = (
    <>
      <Why text={m.miss} />
      <Button variant="outline" onClick={onClose}>
        Άκυρο
      </Button>
      <Button disabled={!!m.miss} why={m.miss} onClick={m.save}>
        Αποθήκευση για {pids.length}
      </Button>
    </>
  );
  return (
    <Dialog title="Χωρίς υπηρεσία ως…" onClose={onClose} footer={footer}>
      <div className="field">
        <span className="field__label">Τι δεν κάνουν</span>
        <Segmented value={m.kind} onChange={(v: string) => m.setKind(v as SkipKind)} items={[...SKIP_KINDS]} />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="sm-to">
          Ως (και αυτή η μέρα)
        </label>
        <DateField
          id="sm-to"
          className="ui-input"
          min={m.today}
          value={m.to}
          onChange={(e: ValueEvent) => m.setTo(e.target.value)}
        />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="sm-why">
          Αιτιολογία (προαιρετικό)
        </label>
        <input id="sm-why" className="ui-input" value={m.why} onChange={(e) => m.setWhy(e.target.value)} />
      </div>
      <div className="note">{m.note}</div>
    </Dialog>
  );
}
