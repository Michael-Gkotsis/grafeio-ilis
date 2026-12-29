// «Οχήματα» of a total or of an office below: counts by category and by office, read only.
// Purpose: `VehiclesTotal`.
// Does NOT: show a single vehicle (the joined state has none).
// Owner layer: renderer/pages/vehicles. Why: a higher office sees how many, not which one.
// Covering test: test/levels-total-gear.test.ts.
import { useMemo } from 'react';
import { gearOf, mergeVehicles, type VehicleGear } from '../../../../core/assets/gear';
import { GearCounts } from '../../../features/gear-counts';
import { useScope, useStore } from '../../../shared/model';
import { PageHeader } from '../../../shared/ui';
import { OfficeTable } from '../../../widgets/office-table';
import { VehiclesOfficeRow } from './VehiclesOfficeRow';

const HEADS = ['Σύνολο', 'Διαθέσιμα', 'Προς επισκευή', 'Ακινησία', 'Συντήρηση'];
const ZERO = [0, 0, 0, 0, 0];
const numbers = (l: VehicleGear) => [l.total, l.avail, l.repair, l.immobile, l.due];
const sum = (list: VehicleGear[]) => list.reduce((acc, l) => acc.map((n, i) => n + numbers(l)[i]), ZERO);

export function VehiclesTotal() {
  const { state, today } = useStore();
  const all = !!useScope().all;
  const joined = all ? state.joined : undefined;
  const offices = useMemo(() => joined && new Map(joined.parts.map((p) => [p.id, p.gear?.vehicles ?? []])), [joined]);
  const lines = useMemo(
    () => (offices ? mergeVehicles([...offices.values()]) : gearOf(state, today).vehicles),
    [offices, state, today],
  );
  const total = sum(lines);
  const values = useMemo(() => offices && new Map([...offices].map(([id, list]) => [id, sum(list)])), [offices]);
  return (
    <div className="op">
      <PageHeader title="Οχήματα" />
      <VehiclesOfficeRow />
      <GearCounts
        tiles={[
          { label: 'Οχήματα', n: total[0] },
          { label: 'Διαθέσιμα', n: total[1], tone: 'ok' },
          { label: 'Προς επισκευή', n: total[2], tone: 'bad' },
          { label: 'Ακινησία', n: total[3], tone: 'bad' },
          { label: 'Συντήρηση', n: total[4], tone: 'warn' },
        ]}
        first="Κατηγορία"
        heads={HEADS}
        lines={lines.map((l) => ({ name: l.name, cells: numbers(l) }))}
        empty="Δεν υπάρχουν οχήματα στο μητρώο."
      >
        {values && <OfficeTable heads={HEADS} values={values} total={total} />}
      </GearCounts>
    </div>
  );
}
