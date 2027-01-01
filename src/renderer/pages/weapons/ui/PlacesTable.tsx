// «Θέσεις όπλων» of a total: one row for each office, as its own «Κάτοψη» counts.
//
// Purpose: `PlacesTable`. Nothing is drawn while no office has drawn a room; an office with no plan says «—».
// Does NOT: count (core/armory/placesGear.ts) or draw the table (widgets/office-table).
// Owner layer: renderer/pages/weapons. Covering test: test/weapon-plan-levels-screen.test.ts.
import { useMemo } from 'react';
import type { PlacesGear } from '../../../../core/model/gear';
import type { JoinedPart } from '../../../../core/model/joined';
import { OfficeTable, sumCells, type Cell } from '../../../widgets/office-table';

const HEADS = ['Χώροι', 'Θέσεις', 'Όπλα', 'Εκτός', 'Κενές', 'Χωρίς θέση'];

const cells = (p: PlacesGear, own: boolean): Cell[] => {
  // the own office with no plan and no weapon stays off the table, as in the table above
  const none = !p.rooms && (p.weapons > 0 || !own);
  return [none ? '—' : p.rooms, none ? '—' : p.places, p.weapons, p.out, none ? '—' : p.free, p.loose];
};

export function PlacesTable({ parts }: { parts: JoinedPart[] }) {
  const values = useMemo(
    () => new Map(parts.flatMap((p) => (p.gear?.places ? [[p.id, cells(p.gear.places, !!p.own)] as const] : []))),
    [parts],
  );
  if (!parts.some((p) => (p.gear?.places?.rooms ?? 0) > 0)) return null;
  return <OfficeTable title="Θέσεις όπλων" heads={HEADS} values={values} total={sumCells([...values.values()])} />;
}
