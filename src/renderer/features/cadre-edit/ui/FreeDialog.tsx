// The question when a new status falls on the duties of a cadre member.
// Purpose: `FreeDialog` lists those duties and asks «Βγάλ' τον από αυτές» or «Να μείνουν»; `findFill` is the toast button
//   «Βρες αντικαταστάτη» that opens the place where the empty duty is filled.
// Does NOT: write anything (the caller sends `addCadreAbs` with or without `free`) or find the duties (core/cadre/dutyIn.ts).
// Owner layer: renderer/features/cadre-edit. Why: Michael 4/12 (Q1); shared by the cadre status dialog and the leave plan
//   (pages/cadre), so it lives in this feature and the page imports it through the index.
// Covering test: test/cadre-abs-free.test.ts (the rules), test/dialog-cases.test.ts.
import { dm, dow } from '../../../../core/lib/dates';
import type { CadreDutyIn } from '../../../../core/cadre/dutyIn';
import type { Nav } from '../../../shared/model';
import { Button, Dialog, type ToastAction } from '../../../shared/ui';

/** One line of the list: weekday, date and the duty or seat. */
export const freeLine = (x: CadreDutyIn) => dow(x.date) + ' ' + dm(x.date) + ' · ' + x.what;

/**
 * The toast button after the duties were emptied: a cadre-schedule duty opens the cadre duties of its month, a soldier
 * seat opens the duties of its day.
 */
export const findFill = (x: CadreDutyIn, nav: Pick<Nav, 'go'>): ToastAction => ({
  label: 'Βρες αντικαταστάτη',
  fn: () =>
    x.kind === 'duty'
      ? nav.go('cadre', { cview: 'duty', cmonth: x.date.slice(0, 7) })
      : nav.go('guard', { guardDate: x.date }),
});

/** Props of `FreeDialog`. */
export interface FreeDialogProps {
  list: CadreDutyIn[];
  /** `true` = «Βγάλ' τον από αυτές», `false` = «Να μείνουν». */
  onPick: (free: boolean) => void;
  onClose: () => void;
}

/** The dialog. */
export function FreeDialog({ list, onPick, onClose }: FreeDialogProps) {
  return (
    <Dialog
      role="alertdialog"
      title={'Έχει ' + list.length + (list.length === 1 ? ' υπηρεσία' : ' υπηρεσίες') + ' σε αυτές τις μέρες'}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button variant="outline" onClick={() => onPick(false)}>
            Να μείνουν
          </Button>
          <Button data-autofocus="" onClick={() => onPick(true)}>
            Βγάλ' τον από αυτές
          </Button>
        </>
      }
    >
      <p>
        «Βγάλ' τον από αυτές»: οι θέσεις μένουν κενές και μετά την αποθήκευση σου προτείνεται αντικαταστάτης. «Να
        μείνουν»: η κατάσταση γράφεται και οι υπηρεσίες μένουν σε αυτόν.
      </p>
      <ul>
        {list.map((x) => (
          <li key={x.date + (x.id ?? x.k)}>{freeLine(x)}</li>
        ))}
      </ul>
    </Dialog>
  );
}
