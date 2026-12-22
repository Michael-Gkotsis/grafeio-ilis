// The other things a row can be («Κάτι άλλο»).
//
// Purpose: `offeredThings` = the things the unit has and shows: no weapons chip without weapons, none for a hidden
//   screen.
// Does NOT: read their records (core/tableview does).
// Owner layer: renderer/pages/tableview (pure).
// Why: a chip that opens an empty table is noise.
// Covering test: test/tableview-things-screen.test.ts.
import { THINGS, type ThingKey } from '../../../../core/tableview';
import { registry } from '../../../../core/assets/assets';
import type { AppState } from '../../../../shared/domain';
import { isShown } from '../../../shared/lib/shown';

/** The screen of each thing, and whether the unit has any. */
const SCREEN: Record<ThingKey, { view: string; tab?: string; has: (s: AppState) => boolean }> = {
  cadre: { view: 'cadre', has: (s) => !!s.cadreList?.length },
  status: { view: 'records', has: () => true },
  seat: { view: 'guard', has: () => true },
  weapon: { view: 'weapons', has: (s) => registry(s).some((r) => r.cat?.kind === 'weapon' && !r.a.gone) },
  wmove: { view: 'weapons', tab: 'moves', has: (s) => !!s.weaponLog?.length },
  out: { view: 'outs', has: () => true },
  vehicle: { view: 'vehicles', has: (s) => registry(s).some((r) => r.cat?.kind === 'vehicle' && !r.a.gone) },
};

/** @param current - the kind of the table now: it stays offered */
export const offeredThings = (s: AppState, current?: ThingKey): ThingKey[] =>
  (Object.keys(THINGS) as ThingKey[]).filter(
    (of) => of === current || (isShown(s.settings, SCREEN[of].view, SCREEN[of].tab) && SCREEN[of].has(s)),
  );
