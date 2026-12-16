// The fields of the dialog «Μετάθεση / Απόσπαση σε άλλο γραφείο…» (L3.7): kind, office, day, «Έως», «Γιατί».
// Purpose: `MoveFields` draws them from the state of `useMoveForm`. Does NOT: send. Owner layer: renderer/features/office-move.
// Covering test: test/levels-office-move-ui.test.ts.
import { addDays, type ISODate } from '../../../../shared/dates';
import { DateField, Segmented, Select, type ValueEvent } from '../../../shared/ui';
import type { MoveForm } from '../model/useMoveForm';
import type { MoveKind, MoveOffice } from '../model/plan';
import { KIND_WORDS } from '../model/words';

/** The fields. */
export function MoveFields({ f, offices, today }: { f: MoveForm; offices: MoveOffice[]; today: ISODate }) {
  return (
    <>
      <div className="field">
        <span className="field__label">Τι γίνεται</span>
        <Segmented
          value={f.kind}
          onChange={(v: MoveKind) => f.setKind(v)}
          items={(Object.keys(KIND_WORDS) as MoveKind[]).map((k) => ({ value: k, label: KIND_WORDS[k] }))}
        />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="om-to">
          Πάει στο γραφείο
        </label>
        <Select id="om-to" value={f.toId} onChange={(e: ValueEvent) => f.setToId(e.target.value)}>
          <option value="">Διάλεξε…</option>
          {offices.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </Select>
      </div>
      <div className="field">
        <label className="field__label" htmlFor="om-on">
          Από
        </label>
        <DateField
          id="om-on"
          className="ui-input"
          max={addDays(today, 366)}
          value={f.on}
          onChange={(e: ValueEvent) => e.target.value && f.setOn(e.target.value)}
        />
      </div>
      {f.kind === 'second' && (
        <div className="field">
          <label className="field__label" htmlFor="om-until">
            Έως (αν ξέρεις)
          </label>
          <DateField
            id="om-until"
            className="ui-input"
            min={f.on}
            max={addDays(today, 730)}
            value={f.until}
            onChange={(e: ValueEvent) => f.setUntil(e.target.value)}
          />
        </div>
      )}
      <div className="field">
        <label className="field__label" htmlFor="om-why">
          Γιατί
        </label>
        <textarea
          id="om-why"
          className="ui-input"
          rows={3}
          maxLength={300}
          value={f.why}
          onChange={(e) => f.setWhy(e.target.value)}
        />
      </div>
    </>
  );
}
