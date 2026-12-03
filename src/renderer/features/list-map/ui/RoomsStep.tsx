// The «Θαλαμιζόμενοι» step of the lists of another unit: the sheets whose formulas read a key written by the app.
//
// Purpose: `RoomsStep` shows each sheet with VLOOKUP keys, a check box «on», and who goes in (everyone with a room, or one Ίλη).
// Does NOT: hold the choices (`useListMap` does) or write anything. The app writes only the key the formulas read, never a formula.
// Owner layer: renderer/features/list-map. Imports shared/ui and core only.
// Why: ported from main (#371, src/renderer/screens/listMap.ts).
// Covering test: test/unit-lists.test.ts (the model); the dialog is driven by hand.
import type { ListModel } from '../../../../core/excel-in/listMap';
import { Select, type ValueEvent } from '../../../shared/ui';
import type { Edits } from '../model/listNow';

/** Props of `RoomsStep`. */
export interface RoomsStepProps {
  model: ListModel;
  e: Edits;
  setRoom(sheet: string, v: { on: boolean; who: string }): void;
}

/** The step. */
export function RoomsStep({ model, e, setRoom }: RoomsStepProps) {
  return (
    <div className="tm">
      <p className="tm__help">
        Τα φύλλα αυτά έχουν τύπους που βρίσκουν βαθμό και όνομα από τη λίστα δεδομένων της μονάδας. Η εφαρμογή γράφει
        μόνο το κλειδί που διαβάζουν οι τύποι, ποτέ τους τύπους.
      </p>
      {model.rooms.map((r) => {
        const x = e.rooms[r.sheet] || { on: r.saved, who: r.who };
        return (
          <section className="ui-card" key={r.sheet}>
            <div className="ui-card__body">
              <label className="tm__check">
                <input
                  type="checkbox"
                  checked={x.on}
                  onChange={(ev) => setRoom(r.sheet, { ...x, on: ev.target.checked })}
                />{' '}
                <b>{r.sheet}</b>{' '}
                <small className="muted">
                  {r.keys} γραμμές με κλειδί · λίστα δεδομένων «{r.table}» ({r.tableRows} άτομα)
                </small>
              </label>
              <div className="field" style={{ maxWidth: '320px' }}>
                <label className="field__label" htmlFor={'rw-' + r.sheet}>
                  Ποιοι μπαίνουν σε αυτό το φύλλο
                </label>
                <Select
                  id={'rw-' + r.sheet}
                  className="ui-input"
                  value={x.who}
                  disabled={!x.on}
                  onChange={(ev: ValueEvent) => setRoom(r.sheet, { ...x, who: ev.target.value })}
                >
                  <option value="">Όλοι όσοι έχουν θάλαμο</option>
                  {model.subs.map((s) => (
                    <option key={s} value={s}>
                      Μόνο: {s}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}
