// «Οπλισμός» of a total or of an office below: counts by type and by office, read only.
// Purpose: `WeaponsTotal`.
// Does NOT: show a single weapon (the joined state has none) or change anything. A total also has «Θέσεις όπλων»
//   (PlacesTable.tsx) and one office below with a κάτοψη has «Ανά τύπο | Κάτοψη» (route `wview: 'plan'`, plan/PlanCopy).
// Owner layer: renderer/pages/weapons. Why: a higher office sees how many; the plan of one office it can open.
// Covering test: test/levels-total-gear.test.ts, test/weapon-plan-levels-screen.test.ts.
import { lazy, Suspense, useMemo } from 'react';
import { gearOf, mergeWeapons, type WeaponGear } from '../../../../core/assets/gear';
import { GearCounts } from '../../../features/gear-counts';
import { useNav, useScope, useStore } from '../../../shared/model';
import { PageHeader, Segmented } from '../../../shared/ui';
import { OfficeTable } from '../../../widgets/office-table';
import { PlacesTable } from './PlacesTable';
import { WeaponsOfficeRow } from './WeaponsOfficeRow';

// the read-only κάτοψη is in the lazy chunks of the plan
const PlanCopy = lazy(async () => ({ default: (await import('./plan/PlanCopy')).PlanCopy }));

const HEADS = ['Σύνολο', 'Χρεωμένα', 'Αχρέωτα', 'Προς επισκευή'];
const numbers = (l: WeaponGear) => [l.total, l.held, l.free, l.repair];

// «Ανά τύπο | Κάτοψη» of one office below that drew its room.
function PlanSwitch({ plan }: { plan: boolean }) {
  const nav = useNav();
  return (
    <Segmented
      small
      label="Εμφάνιση"
      value={plan ? 'plan' : 'type'}
      onChange={(v) => nav.set({ wview: v === 'plan' ? 'plan' : null })}
      items={[
        { value: 'type', label: 'Ανά τύπο' },
        { value: 'plan', label: 'Κάτοψη' },
      ]}
    />
  );
}

export function WeaponsTotal() {
  const { state, today } = useStore();
  const scope = useScope();
  const all = !!scope.all;
  const nav = useNav();
  const drawn = !!scope.office && !!state.weaponPlans?.length;
  const plan = drawn && nav.params.wview === 'plan';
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
  if (plan)
    return (
      <div className="wscreen">
        <PageHeader title="Οπλισμός" />
        <WeaponsOfficeRow />
        <Suspense fallback={null}>
          <PlanCopy key={scope.office!.id} switcher={<PlanSwitch plan />} />
        </Suspense>
      </div>
    );
  return (
    <div className="op">
      <PageHeader title="Οπλισμός" />
      <WeaponsOfficeRow />
      {drawn && (
        <div className="wswitch">
          <PlanSwitch plan={false} />
        </div>
      )}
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
        {joined && <PlacesTable parts={joined.parts} />}
      </GearCounts>
    </div>
  );
}
