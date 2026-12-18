// «Επίτρεψέ του να περάσει το όριο…»: the small window that gives ONE man the permission (G1 part 3, mockup 5).
// Purpose: `OverOkDialog` asks the reason (required) and the optional days, then runs ONE `updatePerson` (one undo).
// Does NOT: judge the leave; the window that opened it checks again from the new state.
// Owner layer: renderer/entities/leave-limit. Why: Michael 17/12: a man goes over a limit only when the clerk allows it.
// Covering test: test/leave-check-ui.test.ts.
import { useState } from 'react';
import { shortName } from '../../../../core/model/person';
import { useStore } from '../../../shared/model';
import { Button, Dialog } from '../../../shared/ui';
import { overDraft, overOkOf, withOverOk, type OverOkDraft } from '../model/overOk';
import { OverOkFields } from './OverOkFields';

/** Props of {@link OverOkDialog}. */
export interface OverOkDialogProps {
  pid: number;
  onClose: () => void;
}

/** The window. */
export function OverOkDialog({ pid, onClose }: OverOkDialogProps) {
  const { state, run } = useStore();
  const p = state.people.find((x) => x.id === pid);
  const [d, setD] = useState<OverOkDraft>(() => ({ ...overDraft(p ?? {}), on: true }));
  if (!p) return null;
  const res = overOkOf(d);
  const save = async () => {
    if (res.ok && (await run({ t: 'updatePerson', person: withOverOk(p, res.value) }, false))) onClose();
  };
  return (
    <Dialog
      title={'Επίτρεψέ του να περάσει το όριο: ' + shortName(p)}
      description="Ισχύει για όλες τις άδειες του. Το βγάζεις όποτε θες από την καρτέλα του."
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={!res.ok} why={res.ok ? undefined : res.error} onClick={save}>
            Επίτρεψέ του
          </Button>
        </>
      }
    >
      <OverOkFields id={'ook' + pid} value={d} onChange={setD} />
    </Dialog>
  );
}
