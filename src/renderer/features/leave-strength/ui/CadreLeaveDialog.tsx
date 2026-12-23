// The window «Εκτός δύναμης…» of a cadre member: date, reason and new unit (PR 2.1, Q8).
// Purpose: `CadreLeaveDialog`, opened from the card of a cadre member in Στελέχη.
// Does NOT: apply the move (the command `leaveCadre`) or ask an hour (the cadre count in the ΗΚΑΙ by day).
// Owner layer: renderer/features/leave-strength. Why: a cadre member who is transferred could only be deleted (sim P-209).
// Covering test: test/pr21-leave-cadre.test.ts.
import { useState } from 'react';
import { addDays } from '../../../../shared/dates';
import { fnShown } from '../../../shared/lib/functions';
import { useStore } from '../../../shared/model';
import { Button, DateField, Dialog, Segmented, Why, useToast, type ValueEvent } from '../../../shared/ui';
import { LEAVE_WHYS, leaveReason } from '../model/leaveView';
import { useNamedForms } from '../model/useNamedForms';
import { CadreForms } from './CadreForms';

/** Props of `CadreLeaveDialog`. */
export interface CadreLeaveDialogProps {
  cid: string;
  /** «ΛΧΙΑΣ ΠΑΠΑΣ Γ.» for the title. */
  name: string;
  onClose: () => void;
}

/** What a later day means; the duties are named only when a duty function is open. */
function laterNote(duties: boolean) {
  return duties ? (
    <div className="note">
      Μια μεταγενέστερη ημερομηνία τον κρατά σε δύναμη ως τότε. Οι υπηρεσίες του από τότε αδειάζουν. Η αναίρεση τον
      γυρίζει πίσω.
    </div>
  ) : (
    <div className="note">Μια μεταγενέστερη ημερομηνία τον κρατά σε δύναμη ως τότε. Η αναίρεση τον γυρίζει πίσω.</div>
  );
}

/** The window: a later date keeps him in the strength until that day. */
export function CadreLeaveDialog({ cid, name, onClose }: CadreLeaveDialogProps) {
  const { state, run, today, undoMark } = useStore();
  const toast = useToast();
  const [on, setOn] = useState(today);
  const [why, setWhy] = useState('ΜΕΤΑΘΕΣΗ');
  const [other, setOther] = useState('');
  const [where, setWhere] = useState('');
  const reason = leaveReason({ why, other });
  const forms = useNamedForms(state.cadreList.filter((c) => c.id === cid));
  const miss = !on ? 'Λείπει: Ημερομηνία' : !reason ? 'Λείπει: Λόγος' : '';
  const save = async () => {
    if (!(await run({ t: 'leaveCadre', cid, on, why: reason, where: where.trim() || undefined }, false))) return;
    toast({
      text:
        name +
        (on <= today ? ' βγήκε εκτός δύναμης' : ' βγαίνει εκτός δύναμης στις ' + on.split('-').reverse().join('/')),
      actions: [undoMark()],
    });
    onClose();
  };
  const footer = (
    <>
      <Why text={miss} />
      <Button variant="outline" onClick={onClose}>
        Άκυρο
      </Button>
      <Button variant="destructive" disabled={!!miss} why={miss} onClick={save}>
        Βγάλ' το
      </Button>
    </>
  );
  return (
    <Dialog title={'Εκτός δύναμης: ' + name} onClose={onClose} footer={footer}>
      <div className="field">
        <label className="field__label" htmlFor="cl-on">
          Ημερομηνία
        </label>
        <DateField
          id="cl-on"
          className="ui-input"
          max={addDays(today, 366)}
          value={on}
          onChange={(e: ValueEvent) => e.target.value && setOn(e.target.value)}
        />
      </div>
      <div className="field">
        <span className="field__label">Λόγος</span>
        <Segmented
          value={why}
          onChange={(v: string) => setWhy(v)}
          items={LEAVE_WHYS.map(([value, label]) => ({ value, label }))}
        />
        {why === 'ΑΛΛΟ' && (
          <input
            className="ui-input"
            aria-label="Λόγος"
            placeholder="Γράψε τον λόγο"
            value={other}
            onChange={(e) => setOther(e.target.value)}
          />
        )}
      </div>
      <div className="field">
        <label className="field__label" htmlFor="cl-to">
          Νέα μονάδα (προαιρετικό)
        </label>
        <input id="cl-to" className="ui-input" value={where} onChange={(e) => setWhere(e.target.value)} />
      </div>
      <CadreForms forms={forms} />
      {laterNote(fnShown(state.settings, 'cadre.duty') || fnShown(state.settings, 'guard'))}
    </Dialog>
  );
}
