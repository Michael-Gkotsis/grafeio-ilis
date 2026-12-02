// The «Φύλλα» step of the roster of another unit: which sheet is the master list and what the other sheets are.
//
// Purpose: `SheetsStep` lists the sheets of the file with what the engine understood (master list, list of absent or
//   present, summary, other); the user changes the role and ticks the lists the app may refill.
// Does NOT: save anything (the dialog does) or change the file. Summaries and formulas are never touched.
// Owner layer: renderer/features/roster-map. Imports shared/ui and core only.
// Why: ported from main (#372, src/renderer/screens/rosterMap.ts).
// Covering test: test/roster-unit.test.ts.
import { SHEET_ROLES } from '../../../../core/excel-in/rosterUnit';
import type { RosterModel } from '../../../../core/excel-in/rosterUnitModel';
import type { RosterProfile } from '../../../../core/model/tplStore';
import { Badge, Select, type ValueEvent } from '../../../shared/ui';

/** Props of `SheetsStep`. */
export interface SheetsStepProps {
  model: RosterModel;
  ros: RosterProfile;
  setRole(name: string, role: string): void;
  setRefill(name: string, on: boolean): void;
}

/** The step. */
export function SheetsStep({ model, ros, setRole, setRefill }: SheetsStepProps) {
  return (
    <div className="tm">
      <p className="tm__help">
        Διάλεξε ποιο φύλλο είναι ο κύριος κατάλογος και τι είναι τα άλλα. Οι λίστες απόντων / παρόντων βγαίνουν από τον
        κατάλογο: αν τις τσεκάρεις, η εφαρμογή ξαναγεμίζει μόνο την κατάσταση και την ΙΛΗ των στρατιωτών που έχουν ήδη
        γραμμή εκεί. Οι σύνοψες και οι τύποι δεν πειράζονται ποτέ.
      </p>
      <section className="ui-card">
        <div className="tm__wgrid tm__wgrid--head">
          <span>Φύλλο του αρχείου</span>
          <span>Τι είναι</span>
          <span />
        </div>
        {model.sheets.map((v) => (
          <div key={v.name} className="tm__word">
            <div className="tm__wgrid">
              <span>
                <b>{v.name}</b>{' '}
                <small className="muted">
                  {v.people} άτομα · {v.formulas} τύποι{v.hint ? ' · ' + v.hint : ''}
                </small>
              </span>
              <Select
                className="ui-input"
                aria-label={'Τι είναι το φύλλο ' + v.name}
                value={v.role}
                onChange={(e: ValueEvent) => setRole(v.name, e.target.value)}
              >
                {SHEET_ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </Select>
              <Badge tone={v.role === 'master' || v.auto ? (v.role === 'skip' ? 'outline' : 'ok') : 'info'}>
                {v.role === 'master' ? 'Κατάλογος' : v.auto ? 'Από το αρχείο' : 'Το όρισες εσύ'}
              </Badge>
            </div>
            {(v.role === 'abs' || v.role === 'pres') && (
              <label className="tm__check" style={{ margin: '0 12px 8px' }}>
                <input
                  type="checkbox"
                  checked={ros.refill.includes(v.name)}
                  onChange={(e) => setRefill(v.name, e.target.checked)}
                />{' '}
                Η εφαρμογή να ξαναγεμίζει αυτή τη λίστα (κατάσταση, ΙΛΗ)
              </label>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
