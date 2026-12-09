// The unit mode filters of the «Δυναμολόγιο»: one chip per ΕΣΣΟ, and the sub-units as chips or as a dropdown.
// Purpose: `unitChips` (after the quick filter chips) and `subSelect` (next to the room, when there are more than
//   `SUB_CHIPS_MAX` sub-units). Plain functions called as `{part(m)}`, like the other parts of the list.
// Does NOT: count or filter (model/view.ts `countFilters`, `passesFilter`).
// Owner layer: renderer/pages/people. Why: unit mode (Michael, 13/11); kept out of PeopleList.tsx for its size.
// Covering test: test/unit-mode.test.ts, test/people-page-view.test.ts.
import type { EssoRow, SubRow } from '../../../../shared/mode';
import { itemKey } from '../../../../shared/ranks';
import { Select, type ValueEvent } from '../../../shared/ui';
import { allFilters } from '../model/view';
import type { usePeople } from '../model/usePeople';

type PeopleModel = ReturnType<typeof usePeople>;

// Unit mode with more sub-units than chips: a dropdown of them next to the room.
export function subSelect(m: PeopleModel) {
  const { filter, setFilter, subList, counts } = m;
  return (
    <Select
      className="ui-select"
      aria-label="Λόχος / Ίλη"
      value={filter.startsWith('sub:') ? filter : ''}
      onChange={(e: ValueEvent) => setFilter(e.target.value || 'all')}
    >
      <option value="">Όλοι οι Λόχοι / Ίλες</option>
      {subList.map((r: SubRow) => (
        <option key={r.name} value={'sub:' + itemKey(r.name)}>
          {r.name} · {counts['sub:' + itemKey(r.name)] || 0}
        </option>
      ))}
    </Select>
  );
}

// The religion filter: a dropdown next to the room, only when somebody in strength has one declared (Michael 18/11).
export function religionSelect(m: PeopleModel) {
  const { filter, setFilter, relList, counts } = m;
  if (!relList.length) return null;
  return (
    <Select
      className="ui-select"
      aria-label="Θρήσκευμα"
      value={filter.startsWith('rel:') ? filter : ''}
      onChange={(e: ValueEvent) => setFilter(e.target.value || 'all')}
    >
      <option value="">Όλα τα θρησκεύματα</option>
      {relList.map((r) => (
        <option key={r.key} value={'rel:' + r.key}>
          {r.name} · {counts['rel:' + r.key] || 0}
        </option>
      ))}
    </Select>
  );
}

// The specialty filter: a dropdown, only when somebody in strength has one declared (Michael 24/11).
export function eidSelect(m: PeopleModel) {
  const { filter, setFilter, eidList, counts } = m;
  if (!eidList.length) return null;
  return (
    <Select
      className="ui-select"
      aria-label="Ειδικότητα"
      value={filter.startsWith('eid:') ? filter : ''}
      onChange={(e: ValueEvent) => setFilter(e.target.value || 'all')}
    >
      <option value="">Όλες οι ειδικότητες</option>
      {eidList.map((r) => (
        <option key={r.key} value={'eid:' + r.key}>
          {r.name} · {counts['eid:' + r.key] || 0}
        </option>
      ))}
    </Select>
  );
}

// Unit mode: one chip per ΕΣΣΟ, and one per sub-unit when they are few.
export function unitChips(m: PeopleModel) {
  const { filter, setFilter, curView, counts, essoList, subList, unitMode, subChips } = m;
  return (
    <>
      {essoList.map((r: EssoRow) => (
        <button
          key={'e' + r.txt}
          type="button"
          className="ui-chip"
          aria-pressed={!curView && filter === 'esso:' + r.txt}
          data-tip={'Μόνο η ΕΣΣΟ ' + r.txt}
          onClick={() => setFilter(filter === 'esso:' + r.txt ? 'all' : 'esso:' + r.txt)}
        >
          {r.txt}
          <span className="cnt">{counts['esso:' + r.txt] || 0}</span>
        </button>
      ))}
      {unitMode &&
        subChips &&
        !m.all &&
        subList.map((r: SubRow) => {
          const k = 'sub:' + itemKey(r.name);
          return (
            <button
              key={'s' + r.name}
              type="button"
              className="ui-chip"
              aria-pressed={!curView && filter === k}
              data-tip={'Μόνο ' + r.name}
              onClick={() => setFilter(filter === k ? 'all' : k)}
            >
              {r.name}
              <span className="cnt">{counts[k] || 0}</span>
            </button>
          );
        })}
      {unitMode && (counts.eke > 0 || filter === 'eke') && (
        <button
          type="button"
          className="ui-chip"
          aria-pressed={!curView && filter === 'eke'}
          data-tip="Όσοι είναι σε εκπαίδευση ειδικότητας (ΕΚΕ)"
          onClick={() => setFilter(filter === 'eke' ? 'all' : 'eke')}
        >
          Σε ΕΚΕ
          <span className="cnt">{counts.eke || 0}</span>
        </button>
      )}
    </>
  );
}

/**
 * «Όλη η Μονάδα»: the offices as buttons next to the search field («Όλοι» first), so all show at once; a long name gets
 * an ellipsis (CSS) and the full name in `title`. More than `SUB_CHIPS_MAX` offices = the dropdown (`subSelect`).
 */
export function officeButtons(m: PeopleModel) {
  const { filter, setFilter, subList, counts, curView, total } = m;
  if (!allFilters(m.all).officeButtons || !m.unitMode || !m.subChips) return null;
  const pressed = (k: string) => !curView && filter === k;
  return (
    <div className="office-btns">
      <button type="button" className="ui-chip" aria-pressed={pressed('all')} onClick={() => setFilter('all')}>
        Όλοι
        <span className="cnt">{total}</span>
      </button>
      {subList.map((r: SubRow) => {
        const k = 'sub:' + itemKey(r.name);
        return (
          <button
            key={r.name}
            type="button"
            className="ui-chip"
            title={r.name}
            aria-pressed={pressed(k)}
            onClick={() => setFilter(filter === k ? 'all' : k)}
          >
            <span className="office-btns__name">{r.name}</span>
            <span className="cnt">{counts[k] || 0}</span>
          </button>
        );
      })}
    </div>
  );
}
