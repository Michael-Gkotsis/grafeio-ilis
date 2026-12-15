// The question of the switch Ίλη ↔ Λόχος: what still says the old unit, and three answers.
//
// Purpose: `UnitKindDialog` lists every text «old → new» and offers «Άλλαξέ τα όλα» (kind and texts, one command, one
//   undo), «Μόνο ο τύπος» (the kind and the header, as before) and «Άκυρο».
// Does NOT: run the commands (the caller does, through `onAll` / `onKindOnly`) or find the texts (model/swapList.ts).
// Owner layer: renderer/features/unit-kind. Why: P-208 / P-217 (PR 2.24, Michael 10/12).
// Covering test: test/pr224-unit-kind.test.ts.
import { useMemo } from 'react';
import type { AppState } from '../../../../core/model/state';
import { UNIT_KINDS, type UnitKind } from '../../../../shared/unit';
import { Button, Dialog } from '../../../shared/ui';
import { swapList } from '../model/swapList';

/** Props of `UnitKindDialog`. */
export interface UnitKindDialogProps {
  state: Pick<AppState, 'settings' | 'cadreList'>;
  /** The kind the user chose. */
  to: UnitKind;
  onAll: () => void;
  onKindOnly: () => void;
  onClose: () => void;
}

/** «Αλλαγή σε Λόχο»: the list is built once, when the dialog opens. */
export function UnitKindDialog({ state, to, onAll, onKindOnly, onClose }: UnitKindDialogProps) {
  const changes = useMemo(() => swapList(state, to), [state, to]);
  const label = UNIT_KINDS.find((k) => k.id === to)!.label;
  return (
    <Dialog
      title={'Αλλαγή σε «' + label + '»'}
      description="Αυτά τα κείμενα γράφουν ακόμα τη λέξη της παλιάς μονάδας. Θες να αλλάξουν και αυτά;"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button variant="outline" onClick={onKindOnly}>
            Μόνο ο τύπος
          </Button>
          <Button data-autofocus="" onClick={onAll}>
            Άλλαξέ τα όλα
          </Button>
        </>
      }
    >
      <ul className="ukind__list">
        {changes.map((c, i) => (
          <li className="ukind__row" key={c.where + c.from}>
            <span className="ukind__where">{c.where}</span>
            <span className="ukind__old">{c.from}</span>
            <span aria-hidden="true"> → </span>
            <b className="ukind__new">{c.to}</b>
          </li>
        ))}
      </ul>
      <p className="field__help">«Άλλαξέ τα όλα» είναι μία αλλαγή και αναιρείται με μία αναίρεση.</p>
    </Dialog>
  );
}
