// Έντυπα › form page, «Στήλες» of a table that comes from «Αναλύσεις»: where it came from, its days, and the way back.
//
// Purpose: `AnaPanel` says «Από ανάλυση: <όνομα>», what the table is, lets the user choose «Για ποιες μέρες στο χαρτί» and has
//   «Άνοιξε στις Αναλύσεις» in place of the column editor.
// Does NOT: change the columns or the rows (they come from the definition when the paper is made, core/reports/anaResolve.ts).
// Owner layer: renderer/pages/reports. Why: L25.8a (Michael 15/12): the columns of such a table are the columns of the analysis;
//   to change them the user goes back to the analysis and puts the table in again.
// Covering test: test/analytics-paper-screen.test.ts.
import { PER_IDS, PER_WORDS, type AnaPer } from '../../../../../core/analytics/anaPer';
import type { AnaTable } from '../../../../../core/analytics/anaTable';
import { useNav } from '../../../../shared/model';
import { Button, Select, type ValueEvent } from '../../../../shared/ui';
import { anaWhat } from '../../model/anaWords';

/** Props of `AnaPanel`. */
export interface AnaPanelProps {
  ana: AnaTable;
  setPer: (per: AnaPer) => void;
}

/** The panel. */
export function AnaPanel({ ana, setPer }: AnaPanelProps) {
  const nav = useNav();
  return (
    <div className="stack repana">
      <div className="reprows__txt">
        <b>{'Από ανάλυση: ' + (ana.name || 'Πίνακας')}</b>
        <span>{anaWhat(ana)}</span>
      </div>
      <div className="field">
        <label className="field__label" htmlFor="repana-per">
          Για ποιες μέρες στο χαρτί
        </label>
        <Select
          id="repana-per"
          className="ui-input"
          value={ana.per}
          onChange={(e: ValueEvent) => setPer(e.target.value as AnaPer)}
        >
          {PER_IDS.map((p) => (
            <option key={p} value={p}>
              {PER_WORDS[p]}
            </option>
          ))}
        </Select>
      </div>
      <p className="note repana__note">
        Οι στήλες και οι αριθμοί βγαίνουν από τις Αναλύσεις, για τη μέρα του εντύπου. Για να τους αλλάξεις, άνοιξε τον
        πίνακα στις Αναλύσεις και βάλ' τον ξανά σε έντυπο.
      </p>
      <div>
        <Button variant="outline" size="sm" onClick={() => nav.go('analyses', { anaOpen: ana })}>
          Άνοιξε στις Αναλύσεις
        </Button>
      </div>
    </div>
  );
}
