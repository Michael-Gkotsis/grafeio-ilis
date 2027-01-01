// Υπηρεσίες › Έλεγχος › «Σύνολα περιόδου»: the duty totals of the soldiers.
//
// Purpose: `SoldierTotals`: the soldiers with their duties, and the search.
// Does NOT: count or draw the table (widgets/duty-totals).
// Owner layer: renderer/pages/guard. Why: the search of the soldiers belongs to the page.
// Covering test: test/duty-totals-screens.test.ts.
import { useCallback, useMemo, useState } from 'react';
import { soldierTally } from '../../../../core/cadre/dutyTallyPeople';
import { DutyTotals } from '../../../widgets/duty-totals';
import { searchPeople } from '../../../entities/person';
import { useStore } from '../../../shared/model';

export function SoldierTotals() {
  const { state } = useStore();
  const [q, setQ] = useState('');
  const { people, cols } = useMemo(() => soldierTally(state), [state]);
  const hits = useMemo(
    () =>
      q.trim()
        ? new Set(searchPeople(state.people, q, state.settings, state.ownFields).map((p) => String(p.id)))
        : null,
    [q, state],
  );
  const keep = useCallback((k: string) => !hits || hits.has(k), [hits]);
  const find = (
    <input
      type="search"
      className="ui-input dtot__find"
      aria-label="Αναζήτηση"
      placeholder="Γράψε επώνυμο…"
      value={q}
      onChange={(e) => setQ(e.target.value)}
    />
  );
  return <DutyTotals who="soldiers" people={people} cols={cols} keep={keep} find={find} />;
}
