// The select «Δικά μου πεδία» of the two lists, with the choices of each field under its name.
//
// Purpose: `OwnFilterSelect` (value = an `own:` filter key or '').
// Does NOT: count or filter (core/people/ownFilter.ts).
// Owner layer: renderer/features/own-find. Why: Στρατιώτες and Στελέχη show the same select.
// Covering test: test/own-fields-find-ui.test.ts.
import type { OwnGroup } from '../../../../core/people/ownFilter';
import { Select, type ValueEvent } from '../../../shared/ui';

export interface OwnFilterSelectProps {
  /** `ownFilterGroups`; empty = nothing is drawn. */
  groups: OwnGroup[];
  value: string;
  onChange: (key: string) => void;
}

export function OwnFilterSelect({ groups, value, onChange }: OwnFilterSelectProps) {
  if (!groups.length) return null;
  return (
    <Select
      className="ui-select"
      aria-label="Δικά μου πεδία"
      value={value}
      onChange={(e: ValueEvent) => onChange(e.target.value)}
    >
      <option value="">Δικά μου πεδία</option>
      {groups.map((g) => (
        <optgroup key={g.id} label={g.name}>
          {g.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label} · {o.n}
            </option>
          ))}
        </optgroup>
      ))}
    </Select>
  );
}
