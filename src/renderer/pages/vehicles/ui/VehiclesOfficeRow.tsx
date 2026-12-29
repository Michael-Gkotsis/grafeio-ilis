// The office buttons of «Οχήματα»: the number is the vehicles of each office.
// Purpose: `VehiclesOfficeRow`; on the own office's screen its own number is counted from the live state.
// Does NOT: count (core/assets/gear.ts) or draw the buttons (widgets/office-row).
// Owner layer: renderer/pages/vehicles. Why: the same row on the own page and on the total.
// Covering test: test/levels-total-gear.test.ts.
import { useMemo } from 'react';
import { gearOf } from '../../../../core/assets/gear';
import { useScope, useStore } from '../../../shared/model';
import { gearCounts, OfficeRow } from '../../../widgets/office-row';

export function VehiclesOfficeRow() {
  const { state, today } = useStore();
  const { office, all } = useScope();
  const own = !office && !all;
  const count = useMemo(
    () => gearCounts('vehicles', own ? () => gearOf(state, today) : undefined),
    [own, state.people, state.cadreList, state.assets, state.assetLog, state.settings, today],
  );
  return <OfficeRow count={count} />;
}
