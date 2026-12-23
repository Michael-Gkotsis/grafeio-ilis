// The select «Θητεία»: how many months a man serves, with who serves each (ν. 5265/2026).
// Purpose: `ServeSelect`, one list for the soldier form, the window «Θητεία και απόλυση» and the settings of the unit.
// Does NOT: count days or save (the caller does); the months are core/model/serve.ts.
// Owner layer: renderer/entities/person. Covering test: test/fek-numbers-ui.test.ts.
import { readServe, serveLabel, SERVE_CHOICES, type ServeMonths } from '../../../../core/model/serve';
import { Select, type ValueEvent } from '../../../shared/ui';

/** The select; `onChange` gets the months. */
export function ServeSelect(p: { id: string; value: ServeMonths; onChange: (m: ServeMonths) => void }) {
  return (
    <Select
      id={p.id}
      className="ui-input"
      value={String(p.value)}
      onChange={(e: ValueEvent) => p.onChange(readServe(Number(e.target.value)))}
    >
      {SERVE_CHOICES.map((c) => (
        <option key={c.m} value={String(c.m)}>
          {serveLabel(c)}
        </option>
      ))}
    </Select>
  );
}
