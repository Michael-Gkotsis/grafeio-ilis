// «Γύρισαν (N)»: the dialog that ends many leaves at once.
// Purpose: `LeavesEndDialog` asks the hour (now, editable) and runs ONE command `endLeaves` = one undo (PR 3.1, P-132).
// Does NOT: decide who can end (`canEnd` does) or end a leave one by one (`LeaveEndDialog`).
// Owner layer: renderer/features/leave-end. Why: six men who came back together took six times the same steps.
// Covering test: test/pr31-returns-core.test.ts.
import { useState } from 'react';
import { nowHM } from '../../../../shared/dates';
import { normTime } from '../../../../shared/hours';
import { personMap } from '../../../../shared/rules';
import type { Status } from '../../../../shared/domain';
import { rkShort } from '../../../entities/person';
import { useStore } from '../../../shared/model';
import { Alert, Button, Dialog, TimeField, useToast } from '../../../shared/ui';

/** Props of `LeavesEndDialog`. */
export interface LeavesEndDialogProps {
  /** The leaves to end, all started and not ended. */
  sts: Status[];
  onClose: () => void;
}

/** The ticked leaves come back today at the hour given (now by default). */
export function LeavesEndDialog({ sts, onClose }: LeavesEndDialogProps) {
  const { state, run, today, undoMark } = useStore();
  const toast = useToast();
  const [time, setTime] = useState(nowHM());
  const [err, setErr] = useState<string | null>(null);
  const pm = personMap(state.people);
  const names = sts.map((s) => rkShort(pm.get(s.pid)!));
  const go = async () => {
    const t = normTime(time);
    if (!t) return setErr('Η ώρα δεν διαβάζεται. Γράψε π.χ. 22:00.');
    if (!(await run({ t: 'endLeaves', ids: sts.map((s) => s.id), date: today, time: t }, false))) return;
    onClose();
    toast({ text: 'Γύρισαν ' + sts.length + ' στις ' + t, actions: [undoMark()] });
  };
  return (
    <Dialog
      title={'Γύρισαν (' + sts.length + ')'}
      description={names.join(', ')}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button onClick={go}>Γύρισαν</Button>
        </>
      }
    >
      <p style={{ margin: '0 0 10px' }}>Όλοι γύρισαν σήμερα την ώρα που λες και από εκεί και πέρα μετρούν παρόντες.</p>
      <TimeField
        id="le-many-t"
        label="Ώρα επιστροφής"
        value={time}
        onChange={(v: string) => {
          setTime(v);
          setErr(null);
        }}
      />
      {err && (
        <Alert tone="bad">
          <span>{err}</span>
        </Alert>
      )}
    </Dialog>
  );
}
