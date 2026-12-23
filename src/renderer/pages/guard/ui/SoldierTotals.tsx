// Υπηρεσίες › Έλεγχος › «Σύνολα περιόδου» (prototype).
import { useCallback, useMemo, useState } from 'react';
import { dutyStats } from '../../../../shared/rules';
import { soldierPeople } from '../../../../core/cadre/dutyTally';
import { DutyTotals } from '../../../widgets/duty-totals';
import { searchPeople } from '../../../entities/person';
import { useStore } from '../../../shared/model';
import { checkKinds, kindLabel } from '../model/checkView';

export function SoldierTotals() {
  const { state } = useStore();
  const [q, setQ] = useState('');
  const people = useMemo(() => soldierPeople(state, dutyStats(state)), [state]);
  const cols = useMemo(() => checkKinds(state, dutyStats(state)).map((k) => ({ id: k, short: kindLabel(state, k), name: kindLabel(state, k) })), [state]);
  const hits = useMemo(() => (q.trim() ? new Set(searchPeople(state.people, q, state.settings).map((p) => String(p.id))) : null), [q, state]);
  const keep = useCallback((k: string) => !hits || hits.has(k), [hits]);
  return <DutyTotals people={people} cols={cols} keep={keep} word="στρατιώτες" find={<input type="search" className="ui-input" style={{ width: 260 }} aria-label="Αναζήτηση" placeholder="Γράψε επώνυμο…" value={q} onChange={(e) => setQ(e.target.value)} />} />;
}
