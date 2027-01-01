// Rows of people in the side column, and the search over them.
//
// Purpose: `People` = rows with a note, pressed or dragged; `PeopleSearch` = a search field and grouped rows.
// Does NOT: know why a person is picked (the caller).
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-people.test.ts.
import { useState, type PointerEvent } from 'react';
import type { WhoRef } from '../../../../../core/model/roomPlan';
import { findIn, type PersonGroup, type PersonRow } from '../../model/people';

// why: a list of 300 soldiers in a column 270px wide; the search finds the rest
const SHOWN = 30;

/** How a row is used. `onDrag` missing = it cannot be dragged. */
export interface RowActs {
  onPick: (who: WhoRef) => void;
  onDrag?: (e: PointerEvent, who: WhoRef) => void;
  /** True when the last press became a drag. */
  dragged?: () => boolean;
}

export function People({ rows, onPick, onDrag, dragged }: { rows: PersonRow[] } & RowActs) {
  return (
    <ul className="rooms__people">
      {rows.map((r) => (
        <li key={r.who}>
          <button
            type="button"
            className="rooms__person"
            data-who={r.who}
            onPointerDown={onDrag && ((e) => onDrag(e, r.who))}
            onClick={() => {
              if (!dragged?.()) onPick(r.who);
            }}
          >
            {onDrag && (
              <span className="rooms__grip" aria-hidden="true">
                ⋮⋮
              </span>
            )}
            <span className="rooms__name">{r.name}</span>
            <span className="rooms__note-end">{r.note}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function PeopleSearch({ title, groups, ...acts }: { title: string; groups: PersonGroup[] } & RowActs) {
  const [query, setQuery] = useState('');
  const found = findIn(groups, query);
  let left = SHOWN;
  return (
    <div className="rooms__pick">
      <h3 className="rooms__h">{title}</h3>
      <input
        className="ui-input rooms__search"
        type="search"
        placeholder="Όνομα, βαθμός ή ΑΣΜ"
        aria-label={title}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {found.map((g) => {
        const rows = g.rows.slice(0, Math.max(0, left));
        left -= rows.length;
        return rows.length ? (
          <section key={g.title}>
            <h4 className="rooms__group">{g.title}</h4>
            <People rows={rows} {...acts} />
          </section>
        ) : null;
      })}
      {!found.length && <p className="rooms__more">Δεν βρέθηκε κανείς.</p>}
    </div>
  );
}
