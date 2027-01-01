// «Μετάθεση / Απόσπαση σε άλλο γραφείο»: the dialog of the unit that moves a soldier between two offices below (L3.7).
// Purpose: `OfficeMoveDialog` asks the kind, the other office, the day (a secondment also «Έως») and an optional «Γιατί», then sends
//   the two orders through `useMoveForm` and tells the scope that orders were sent.
// Does NOT: run a command or change the copy shown (each office applies its order with its next answer).
// Owner layer: renderer/features/office-move. Covering test: test/levels-office-move-ui.test.ts.
import type { ISODate } from '../../../../shared/dates';
import type { Person } from '../../../../shared/domain';
import { rkShort } from '../../../entities/person';
import { useOrg, useScope, useStore } from '../../../shared/model';
import { Button, Dialog } from '../../../shared/ui';
import { useMoveForm } from '../model/useMoveForm';
import type { MoveOffice } from '../model/plan';
import { moveIntro, moveTitle } from '../model/words';
import { MoveFields } from './MoveFields';

/** Props: `from` = the office whose copy is shown, `offices` = the OTHER offices that can take him. */
export interface OfficeMoveDialogProps {
  p: Person;
  from: MoveOffice;
  offices: MoveOffice[];
  today: ISODate;
  onClose: () => void;
}

/** The dialog. A refusal of main stays in the dialog. */
export function OfficeMoveDialog(props: OfficeMoveDialogProps) {
  const { p, from, offices, today, onClose } = props;
  const f = useMoveForm(props);
  const { org } = useOrg();
  const { state } = useStore();
  const { own } = useScope();
  const kind = (own?.state ?? state).settings.unitKind;
  return (
    <Dialog
      title={moveTitle(from.name, rkShort(p))}
      description={moveIntro(org?.self, kind)}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={f.busy || !!f.problem} why={f.problem} onClick={f.send}>
            Στείλε τις εντολές
          </Button>
        </>
      }
    >
      <MoveFields f={f} offices={offices} today={today} />
      {f.carry && <p className="field__help">{f.carry}</p>}
      {(f.error || f.problem) && (
        <p role="alert" className="field__help">
          {f.error || f.problem}
        </p>
      )}
    </Dialog>
  );
}
