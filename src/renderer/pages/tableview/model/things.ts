// The other things a row can be («Κάτι άλλο»).
//
// Purpose: `offeredThings` = the things the unit has and shows: no weapons chip without weapons, none for a closed
//   function.
// Does NOT: read their records (core/tableview does).
// Owner layer: renderer/pages/tableview (pure).
// Why: a chip that opens an empty table is noise.
// Covering test: test/tableview-things-screen.test.ts.
import { THINGS, type ThingKey } from '../../../../core/tableview';
import { registry } from '../../../../core/assets/assets';
import { measureItems } from '../../../../core/cadre/measureList';
import type { AppState } from '../../../../shared/domain';
import { thingShown } from './shownCols';

/** Whether the unit has any of each thing. */
const HAS: Record<ThingKey, (s: AppState) => boolean> = {
  cadre: (s) => !!s.cadreList?.length,
  status: () => true,
  seat: () => true,
  // an item whose category was deleted is a weapon, as on «Οπλισμός»
  weapon: (s) => registry(s).some((r) => (!r.cat || r.cat.kind === 'weapon') && !r.a.gone),
  material: (s) => registry(s).some((r) => r.cat?.kind === 'material' && !r.a.gone),
  aev: (s) => !!s.assetLog?.length,
  wmove: (s) => !!s.weaponLog?.length,
  out: () => true,
  vehicle: (s) => registry(s).some((r) => r.cat?.kind === 'vehicle' && !r.a.gone),
  req: (s) => !!s.requests.length,
  smove: (s) =>
    s.statuses.some((x) => x.type === 'APS') || s.people.some((p) => !!p.moves?.length || (!p.active && !!p.outOn)),
  end: () => true,
  note: (s) => !!s.notes?.length,
  cabs: (s) => !!s.cadreAbs?.length || !!s.cadreNoDuty?.length,
  cduty: (s) => !!s.cadreDuties?.length || !!s.cadreList?.some((c) => c.pid != null),
  cmeas: (s) => measureItems(s, '9999-12-31').some((m) => m.members.length),
  room: (s) => !!s.roomPlans?.length,
  bed: (s) => !!s.roomPlans?.length,
  locker: (s) => !!s.roomPlans?.length,
};

/** @param current - the kind of the table now: it stays offered */
export const offeredThings = (s: AppState, current?: ThingKey): ThingKey[] =>
  (Object.keys(THINGS) as ThingKey[]).filter((of) => of === current || (thingShown(s.settings, of) && HAS[of](s)));
