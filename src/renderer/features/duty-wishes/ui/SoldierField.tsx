// One soldier of a window of the wishes: the search box of the app, holding at most one name.
// Purpose: `SoldierField`. A new pick takes the place of the old one.
// Does NOT: decide who is offered (`ownSoldiers`).
// Owner layer: renderer/features/duty-wishes.
// Covering test: test/wishes-windows.test.ts.
import type { Person } from '../../../../shared/domain';
import { PersonPicker } from '../../../entities/person';

export interface SoldierFieldProps {
  id: string;
  label: string;
  people: Person[];
  value: number | null;
  onChange: (pid: number | null) => void;
}

export function SoldierField({ id, label, people, value, onChange }: SoldierFieldProps) {
  return (
    <div className="field dwish__who">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <PersonPicker
        id={id}
        multiple
        people={people}
        placeholder="Γράψε επώνυμο…"
        value={value === null ? [] : [value]}
        onChange={(ids) => onChange(ids[ids.length - 1] ?? null)}
      />
    </div>
  );
}
