// The office buttons of «Οπλισμός»: the number is the weapons of each office.
// Purpose: `WeaponsOfficeRow`; on the own office's screen its own number is counted from the live state.
// Does NOT: count (core/assets/gear.ts) or draw the buttons (widgets/office-row).
// Owner layer: renderer/pages/weapons. Why: the same row on every tab and on the total.
// Covering test: test/levels-total-gear.test.ts.
import { useMemo } from 'react';
import { gearOf } from '../../../../core/assets/gear';
import { useScope, useStore } from '../../../shared/model';
import { gearCounts, OfficeRow } from '../../../widgets/office-row';

export function WeaponsOfficeRow() {
  const { state, today } = useStore();
  const { office, all } = useScope();
  const own = !office && !all;
  const count = useMemo(
    () => gearCounts('weapons', own ? () => gearOf(state, today) : undefined),
    [own, state.people, state.cadreList, state.assets, state.settings, today],
  );
  return <OfficeRow count={count} />;
}
