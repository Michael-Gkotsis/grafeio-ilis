// «Οπλισμός» of a total or of an office below: counts by type and by office, read only.
// Purpose: `WeaponsTotal`.
// Does NOT: show a single weapon (the joined state has none) or the weapons that are out now (that depends on the hour).
// Owner layer: renderer/pages/weapons. Why: a higher office sees how many, not which one.
// Covering test: test/levels-total-gear.test.ts.
import { useMemo } from 'react';
import { gearOf, mergeWeapons, type WeaponGear } from '../../../../core/assets/gear';
import { GearCounts } from '../../../features/gear-counts';
import { useScope, useStore } from '../../../shared/model';
import { PageHeader } from '../../../shared/ui';
import { OfficeTable } from '../../../widgets/office-table';
import { WeaponsOfficeRow } from './WeaponsOfficeRow';

const HEADS = ['Σύνολο', 'Χρεωμένα', 'Αχρέωτα', 'Προς επισκευή'];
const numbers = (l: WeaponGear) => [l.total, l.held, l.free, l.repair];

export function WeaponsTotal() {
  const { state, today } = useStore();
  const all = !!useScope().all;
  const joined = all ? state.joined : undefined;
  const offices = useMemo(() => joined && new Map(joined.parts.map((p) => [p.id, p.gear?.weapons ?? []])), [joined]);
  const lines = useMemo(
    () => (offices ? mergeWeapons([...offices.values()]) : gearOf(state, today).weapons),
    [offices, state, today],
  );
  const total = lines.reduce((acc, l) => acc.map((n, i) => n + numbers(l)[i]), [0, 0, 0, 0]);
  const values = useMemo(
    () =>
      offices &&
      new Map(
        [...offices].map(([id, list]) => [
          id,
          list.reduce((acc, l) => acc.map((n, i) => n + numbers(l)[i]), [0, 0, 0, 0]),
        ]),
      ),
    [offices],
  );
  return (
    <div className="op">
      <PageHeader title="Οπλισμός" />
      <WeaponsOfficeRow />
      <GearCounts
        tiles={[
          { label: 'Όπλα', n: total[0] },
          { label: 'Χρεωμένα', n: total[1] },
          { label: 'Αχρέωτα', n: total[2] },
          { label: 'Προς επισκευή', n: total[3], tone: 'bad' },
        ]}
        first="Τύπος"
        heads={HEADS}
        lines={lines.map((l) => ({ name: l.name, cells: numbers(l) }))}
        empty="Δεν υπάρχουν όπλα στο μητρώο."
      >
        {values && <OfficeTable heads={HEADS} values={values} total={total} />}
      </GearCounts>
    </div>
  );
}
