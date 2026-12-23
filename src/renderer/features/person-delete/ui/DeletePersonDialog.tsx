// The «Διαγραφή…» dialog of a soldier or a cadre member.
//
// Purpose: `DeletePersonDialog`: what stays and what goes (counts from core/people/personDelete.ts), the surname typed
//   to confirm, and one command with one undo.
// Does NOT: put him «Εκτός δύναμης» (no line in «2. ΔΙΑΓΡΑΦΕΣ» of the «ΗΚΑΙ»), close the card or show the toast (the
//   caller does it in `onDone`).
// Owner layer: renderer/features/person-delete. Why: ported from main #429 (screens/personDelete.ts); the soldier card
//   and the cadre card both open it. Rewrite look: two lists side by side, BEM classes in personDelete.css.
// Covering test: test/person-delete.test.ts.
import { useState } from 'react';
import { HK } from '../../../../core/model/unit';
import { deleteImpact, type DeleteImpact, type DelRef } from '../../../../core/people/personDelete';
import { useStore } from '../../../shared/model';
import { Alert, Button, Dialog } from '../../../shared/ui';
import { fnShown } from '../../../shared/lib/functions';
import { goRows, nameMatches, type DeleteOpen } from '../model/view';

/** The open functions of a soldier (`cadre` false) or a cadre member. */
function openOf(settings: Parameters<typeof fnShown>[0], cadre: boolean): DeleteOpen {
  const shown = (fn: string) => fnShown(settings, fn);
  const cadreDuty = shown('cadre.duty');
  return {
    duty: shown('guard') || (cadre && cadreDuty),
    cadreDuty,
    leave: shown('records.leave') || shown('cadre.plan'),
    requests: shown('records.req'),
    notes: shown('notes'),
  };
}

/** Props of `DeletePersonDialog`. */
export interface DeletePersonDialogProps {
  /** The soldier (`pid`) or the cadre member (`cid`). */
  who: DelRef;
  /** His surname, typed to confirm. */
  last: string;
  onClose: () => void;
  /** After the delete ran: close the card and show the toast with undo. */
  onDone: () => void;
}

/** The two lists «Μένουν» and «Φεύγουν», with the counts in bold. */
function impactLists(im: DeleteImpact, open: DeleteOpen, check: boolean) {
  return (
    <div className="pdel">
      {open.duty && stayList(im, check)}
      <section className="pdel__box pdel__box--go" aria-labelledby="pdel-go">
        <h3 className="pdel__head" id="pdel-go">
          Φεύγουν
        </h3>
        <ul className="pdel__list">
          {goRows(im.go, open).map((r) => (
            <li className="pdel__row" key={r.key}>
              <span>{r.text}</span>
              <b className="pdel__n">{r.n}</b>
            </li>
          ))}
          <li className="pdel__row">
            <span>Ο αριθμός του δεν ξαναδίνεται σε άλλον.</span>
          </li>
        </ul>
      </section>
    </div>
  );
}

/** «Μένουν»: what stays is all duties, so the box goes with «Υπηρεσίες». */
function stayList(im: DeleteImpact, check: boolean) {
  return (
    <section className="pdel__box pdel__box--stay" aria-labelledby="pdel-stay">
      <h3 className="pdel__head" id="pdel-stay">
        Μένουν
      </h3>
      <ul className="pdel__list">
        <li className="pdel__row">
          <span>Υπηρεσίες ως και σήμερα, με το όνομά του</span>
          <b className="pdel__n">{im.stay.duties}</b>
        </li>
        <li className="pdel__row">
          <span>
            {check
              ? 'Το όνομα στις παλιές υπηρεσίες και στον Έλεγχο υπηρεσιών των περασμένων μηνών'
              : 'Το όνομα στις παλιές υπηρεσίες των περασμένων μηνών'}
          </span>
        </li>
      </ul>
    </section>
  );
}

export function DeletePersonDialog({ who, last, onClose, onDone }: DeletePersonDialogProps) {
  const { state, today, run } = useStore();
  const [typed, setTyped] = useState('');
  const im = deleteImpact(state, who, today);
  const open = openOf(state.settings, 'cid' in who);
  const ok = !im.blocked && nameMatches(typed, last);
  const go = async () => {
    onClose();
    const cmd =
      'cid' in who ? { t: 'deleteCadre' as const, id: who.cid } : { t: 'deletePerson' as const, pid: who.pid };
    if (await run(cmd, false)) onDone();
  };
  return (
    <Dialog
      role="alertdialog"
      title={'Διαγραφή: ' + im.name + ';'}
      description={
        'Φεύγει από την εφαρμογή. ' +
        (fnShown(state.settings, 'hkai') ? 'Δεν γράφεται στις ΔΙΑΓΡΑΦΕΣ της ' + HK() + '· αν' : 'Αν') +
        " απλώς έφυγε από τη μονάδα, βάλ' τον «εκτός δύναμης» από τα «Στοιχεία»."
      }
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" data-autofocus="" onClick={onClose}>
            Άκυρο
          </Button>
          <Button
            variant="destructive"
            disabled={!ok}
            why={im.blocked ? 'Ξεχρέωσέ τα πρώτα' : 'Γράψε πρώτα το επώνυμο'}
            onClick={go}
          >
            Διαγραφή
          </Button>
        </>
      }
    >
      {/* closed «Οπλισμός»: the reason stays, the way there goes (rule 6) */}
      {im.blocked && (
        <Alert tone="warn">
          {fnShown(state.settings, 'weapons') ? im.blocked : im.blocked.replace(' από τον Οπλισμό ή το Μητρώο', '')}
        </Alert>
      )}
      {impactLists(im, open, fnShown(state.settings, 'guard'))}
      {!im.blocked && (
        <div className="field pdel__confirm">
          <label className="field__label" htmlFor="del-last">
            Για να γίνει, γράψε το επώνυμο: {last}
          </label>
          <input
            id="del-last"
            className="ui-input"
            value={typed}
            autoComplete="off"
            onChange={(e) => setTyped(e.target.value)}
          />
        </div>
      )}
    </Dialog>
  );
}
