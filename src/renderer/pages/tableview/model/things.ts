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
import type { AppState } from '../../../../shared/domain';
import { thingShown } from './shownCols';

/** Whether the unit has any of each thing. */
const HAS: Record<ThingKey, (s: AppState) => boolean> = {
  cadre: (s) => !!s.cadreList?.length,
  status: () => true,
  seat: () => true,
  weapon: (s) => registry(s).some((r) => r.cat?.kind === 'weapon' && !r.a.gone),
  wmove: (s) => !!s.weaponLog?.length,
  out: () => true,
  vehicle: (s) => registry(s).some((r) => r.cat?.kind === 'vehicle' && !r.a.gone),
  room: (s) => !!s.roomPlans?.length,
  bed: (s) => !!s.roomPlans?.length,
  locker: (s) => !!s.roomPlans?.length,
};

/** @param current - the kind of the table now: it stays offered */
export const offeredThings = (s: AppState, current?: ThingKey): ThingKey[] =>
  (Object.keys(THINGS) as ThingKey[]).filter((of) => of === current || (thingShown(s.settings, of) && HAS[of](s)));
