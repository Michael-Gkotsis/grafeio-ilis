// What is over the table of «Συμπλήρωση σε πίνακα…»: search, room, «Μόνο όσοι έχουν κενό» and the columns.
//
// Purpose: `OwnTableBar`.
// Does NOT: filter the rows (model/table.ts) or hold the choices (model/useOwnTable.ts).
// Owner layer: renderer/features/own-fields.
// Covering test: test/own-fields-many.test.ts.
import type { RefObject } from 'react';
import { roomName, roomsOn } from '../../../../core/model/roomNames';
import { Select } from '../../../shared/ui';
import type { OwnTableModel } from '../model/useOwnTable';

// The rooms that have a soldier in the table, in number order.
const roomsIn = (m: OwnTableModel): number[] =>
  [...new Set(m.all.flatMap((r) => (r.room === null ? [] : [r.room])))].sort((a, b) => a - b);

export function OwnTableBar({ m, search }: { m: OwnTableModel; search: RefObject<HTMLInputElement> }) {
  const { filter, setFilter, reshow, mine, others, hidden, setHidden, names, state } = m;
  const rooms = roomsOn(state.settings) ? roomsIn(m) : [];
  const toggle = (id: string, on: boolean) => {
    const next = new Set(hidden);
    if (on) next.delete(id);
    else next.add(id);
    reshow(() => setHidden(next));
  };
  return (
    <>
      <div className="owtb__bar">
        <input
          ref={search}
          type="search"
          className="ui-input"
          aria-label="Αναζήτηση στον πίνακα"
          placeholder="Γράψε επώνυμο…"
          value={filter.q}
          onChange={(e) => reshow(() => setFilter({ ...filter, q: e.target.value }))}
        />
        {rooms.length > 0 && (
          <Select
            aria-label="Θάλαμος"
            value={filter.room ?? ''}
            onChange={(e) => reshow(() => setFilter({ ...filter, room: e.target.value ? +e.target.value : null }))}
          >
            <option value="">Όλοι οι θάλαμοι</option>
            {rooms.map((n) => (
              <option key={n} value={n}>
                {roomName(state.settings, n)}
              </option>
            ))}
          </Select>
        )}
        <label className="ownf__tick">
          <input
            type="checkbox"
            checked={filter.empty}
            onChange={(e) => reshow(() => setFilter({ ...filter, empty: e.target.checked }))}
          />
          Μόνο όσοι έχουν κενό
        </label>
        <span className="owtb__note" role="status">
          {m.note}
        </span>
      </div>
      <fieldset className="owtb__cols" aria-label="Στήλες του πίνακα">
        {mine.map((f) => (
          <label className="ownf__tick" key={f.id}>
            <input type="checkbox" checked={!hidden.has(f.id)} onChange={(e) => toggle(f.id, e.target.checked)} />
            {f.name}
          </label>
        ))}
      </fieldset>
      {others.length > 0 && (
        <p className="owtb__others">
          {others.map((f) => `«${f.name}»`).join(', ')}: τα αλλάζει άλλο γραφείο
          {names && ` (${[...new Set(others.map((f) => names[f.desk] || f.desk))].join(', ')})`}
        </p>
      )}
    </>
  );
}
