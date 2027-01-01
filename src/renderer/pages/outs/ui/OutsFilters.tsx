// The toolbar of the «Εξοδούχοι» screen: the search, the room and sort selects (UX v2 step 3) and the filter chips.
// Purpose: `findBar`, a plain function returning the markup, called as `{findBar(o)}`.
// Does NOT: hold state (model/useOuts.ts) or filter the rows (model/view.ts `filterOutRows`).
// Owner layer: renderer/pages/outs. Why: moved verbatim from screens/guard.ts (Phase 6).
// Covering test: test/screens-main.test.ts, test/outs-page-view.test.ts.
import { ownRoomName, roomLong } from '../../../../shared/domain';
import { splitNote } from '../../../../core/esso/guestSplit';
import { EssoSplit } from '../../../features/esso-split';
import { ActiveFilter, Select, Strip } from '../../../shared/ui';
import type { Outs } from '../model/useOuts';

const FILTER_NAMES: Record<string, string> = { can: 'Μπορούν να βγουν', cant: 'Δεν μπορούν', sel: 'Διαλεγμένοι' };

/** PR 2.21 (P-098, P-265 g): every room is a chip, so room 9 and 10 are not hidden at the end of a drop-down list.
 * With 0 rooms (PR 2.29) nothing shows. */
function roomChips(o: Outs) {
  if (!o.roomList.length) return null;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a div with role="group", like the filter chips next to it
    <div className="outs__rooms" role="group" aria-label="Θάλαμος">
      <span className="outs__rooms-label">Θάλαμος:</span>
      <button type="button" className="ui-chip" aria-pressed={o.room == null} onClick={() => o.setRoom(null)}>
        Όλοι
      </button>
      {o.roomList.map((r) => {
        const n = o.people.filter((p) => p.room === r);
        const out = n.filter((p) => o.draft[p.id]).length;
        return (
          <button
            key={r}
            type="button"
            className="ui-chip"
            aria-pressed={o.room === r}
            aria-label={roomLong(o.settings, r) + ': ' + out + ' από ' + n.length + ' βγαίνουν'}
            data-tip={roomLong(o.settings, r) + ' · ' + out + '/' + n.length + ' βγαίνουν'}
            onClick={() => o.setRoom(o.room === r ? null : r)}
          >
            {ownRoomName(o.settings, r) || r}
          </button>
        );
      })}
    </div>
  );
}

/** The search box, the four filter chips, the active-filter line and the count of people shown. */
export const findBar = (o: Outs, short = false) => {
  const chips: [string, string, number][] = [
    ['all', 'Όλοι', o.people.length],
    ['can', 'Μπορούν να βγουν', o.people.length - o.cantN],
    ['cant', 'Δεν μπορούν', o.cantN],
    ['sel', 'Διαλεγμένοι', o.cnt('OUT') + o.cnt('DN') + o.cnt('DNSK')],
  ];
  return (
    <div className="toolbar outs__find">
      <EssoSplit E={o.E} note={splitNote(o.E.val)} />
      <input
        type="search"
        className="ui-input"
        aria-label="Αναζήτηση"
        placeholder="Γράψε επώνυμο…"
        value={o.q}
        onChange={(e) => o.setQ(e.target.value)}
      />
      {roomChips(o)}
      {!short && (
        <span className="outs__sel">
          Σειρά:
          <Select aria-label="Σειρά" className="ui-input" value={o.sort} onChange={(e) => o.setSort(e.target.value)}>
            <option value="room">Ανά θάλαμο</option>
            <option value="name">Αλφαβητικά</option>
          </Select>
        </span>
      )}
      <Strip className="chips chips--wrap" role="group" aria-label="Φίλτρα">
        {chips.map(([k, l, n]) => (
          <button
            key={k}
            type="button"
            className="ui-chip"
            aria-pressed={o.filter === k}
            onClick={() => o.setFilter(k)}
          >
            {l}
            <span className="cnt">{n}</span>
          </button>
        ))}
      </Strip>
      <ActiveFilter
        parts={[
          o.room != null && roomLong(o.settings, o.room),
          o.filter !== 'all' && FILTER_NAMES[o.filter],
          o.dq && '«' + o.dq + '»',
        ]}
        onClear={() => {
          o.setFilter('all');
          o.setQ('');
          o.setRoom(null);
        }}
      />
      <span className="toolbar__count">{o.rows.length} άτομα</span>
    </div>
  );
};
