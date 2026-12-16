// «Διαγραφή της υπηρεσίας…»: one question that says what happens on each paper (PC.4b, mockup C9).
// Purpose: `DelServiceDialog` = the days and seats that go, the choice «Βγάλε τις γραμμές της από τα χαρτιά» / «Κράτα τις
//   γραμμές κενές στο χαρτί» and the table «Χαρτί | Τι γίνεται».
// Does NOT: run the command (the caller does, with the answer), nor decide the words (model/setup/delPapers.ts).
// Owner layer: renderer/pages/guard. Why: the delete used to say one general sentence; the papers of the unit's Excel are
//   changed by it now, so the user sees each one first.
// Covering test: test/pc4b-delete-screen.test.ts.
import { useState } from 'react';
import type { ISODate } from '../../../../../shared/dates';
import type { Phase } from '../../../../../shared/domain';
import type { AppState } from '../../../../../core/model/state';
import { Button, Dialog } from '../../../../shared/ui';
import { delView } from '../../model/setup/delPapers';

export interface DelServiceProps {
  state: AppState;
  phase: Phase;
  id: string;
  name: string;
  today: ISODate;
  onCancel: () => void;
  /** `keep` = the answer «Κράτα τις γραμμές κενές στο χαρτί». */
  onDelete: (keep: boolean) => void;
}

/** The delete question of a whole service. */
export function DelServiceDialog({ state, phase, id, name, today, onCancel, onDelete }: DelServiceProps) {
  const [keep, setKeep] = useState(false);
  const view = delView(state, phase, id, today, keep);
  const on = keep && view.canKeep;
  return (
    <Dialog
      role="alertdialog"
      title={'Διαγραφή της υπηρεσίας «' + name + '»'}
      description={view.line}
      onClose={onCancel}
      footer={
        <>
          <Button variant="outline" data-autofocus="" onClick={onCancel}>
            Άκυρο
          </Button>
          <Button variant="destructive" onClick={() => onDelete(on)}>
            {on ? 'Κράτα κενές και κλείσε την υπηρεσία' : 'Διαγραφή'}
          </Button>
        </>
      }
    >
      {view.seats && <p className="delsvc__seats">{view.seats}</p>}
      {view.canKeep && (
        <div className="delsvc__choice" role="radiogroup" aria-label="Τι γίνεται με τις γραμμές της">
          <label className="delsvc__opt">
            <input type="radio" name="delsvc-rows" checked={!keep} onChange={() => setKeep(false)} /> Βγάλε τις γραμμές
            της από τα χαρτιά
          </label>
          <label className="delsvc__opt">
            <input type="radio" name="delsvc-rows" checked={keep} onChange={() => setKeep(true)} /> Κράτα τις γραμμές
            κενές στο χαρτί όπως «Μένει στο έντυπο»
          </label>
        </div>
      )}
      <table className="delsvc__table" aria-label="Τι γίνεται σε κάθε χαρτί">
        <thead className="delsvc__head">
          <tr className="delsvc__row delsvc__row--head">
            <th className="delsvc__cell delsvc__cell--paper" scope="col">
              Χαρτί
            </th>
            <th className="delsvc__cell" scope="col">
              Τι γίνεται
            </th>
          </tr>
        </thead>
        <tbody className="delsvc__body">
          {view.rows.map((row) => (
            <tr className="delsvc__row" key={row.paper + '|' + row.what}>
              <td className="delsvc__cell delsvc__cell--paper">{row.paper}</td>
              <td className="delsvc__cell">{row.what}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Dialog>
  );
}
