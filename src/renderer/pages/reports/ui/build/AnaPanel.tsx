// Έντυπα › form page, «Στήλες» of a table that comes from «Αναλύσεις»: where it came from and its days.
//
// Purpose: `AnaPanel` says «Από ανάλυση: <όνομα>», what the table is, lets the user choose «Για ποιες μέρες στο χαρτί».
//   It takes the place of the column editor.
// Does NOT: change the columns or the rows (they come from the definition when the paper is made, core/reports/anaResolve.ts).
// Owner layer: renderer/pages/reports. Why: L25.8a (Michael 15/12): the columns of such a table are the columns of the analysis.
// Covering test: test/analytics-paper-screen.test.ts.
import { anaChoice, anaChoices, type AnaTable } from '../../../../../core/analytics/anaTable';
import { useStore } from '../../../../shared/model';
import { Select, type ValueEvent } from '../../../../shared/ui';
import { anaWhat, anaWhose } from '../../model/anaWords';

/** Props of `AnaPanel`. */
export interface AnaPanelProps {
  ana: AnaTable;
  /** The value of the chosen option (a relative period, or a period of a table of the page). */
  setPer: (value: string) => void;
}

/** The panel. */
export function AnaPanel({ ana, setPer }: AnaPanelProps) {
  // without a store (a test) the choice has no ΕΣΣΟ
  const store = useStore();
  const choices = anaChoices(ana, store?.state);
  return (
    <div className="stack repana">
      <div className="reprows__txt">
        <b>{'Από ανάλυση: ' + (ana.name || 'Πίνακας') + anaWhose(ana)}</b>
        <span>{anaWhat(ana, store?.state)}</span>
      </div>
      {choices.length > 0 && (
        <div className="field">
          <label className="field__label" htmlFor="repana-per">
            Για ποιες μέρες στο χαρτί
          </label>
          <Select
            id="repana-per"
            className="ui-input"
            value={anaChoice(ana)}
            onChange={(e: ValueEvent) => setPer(e.target.value)}
          >
            {choices.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </div>
      )}
      <p className="note repana__note">Οι στήλες και οι αριθμοί βγαίνουν από τις Αναλύσεις, για τη μέρα του εντύπου.</p>
    </div>
  );
}
