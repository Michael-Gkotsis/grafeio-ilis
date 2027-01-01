// Whose θάλαμοι the screen shows: the soldiers', the στελέχη's or both.
//
// Purpose: `openKinds` (the open functions), `viewOf` (the kinds on the overview and whether the switch shows).
// Does NOT: draw the switch (ui/Overview.tsx) or keep the choice (route param `rmK`: 's' | 'c', missing = both).
// Owner layer: renderer/pages/rooms (pure). Why: the overview, the drawing and the lists follow one rule.
// @decision Michael 1/1/2027: the same θάλαμοι for the στελέχη.
// Covering test: test/rooms-cadre.test.ts.
import type { Settings } from '../../../../core/model/settings';
import { roomCfg } from '../../../../core/model/settingsAccess';
import type { AppState } from '../../../../core/model/state';
import { cadrePlans, soldierPlans } from '../../../../core/rooms/plans';
import { fnShown } from '../../../shared/lib/functions';

/** `s` = soldiers, `c` = στελέχη. */
export interface Kinds {
  s: boolean;
  c: boolean;
}

/** The one side that shows, undefined = both. */
export const oneKind = (k: Kinds): 's' | 'c' | undefined => (k.s && k.c ? undefined : k.s ? 's' : 'c');

export const BOTH: Kinds = { s: true, c: true };

/** The sides of the unit whose functions are open. */
export const openKinds = (settings: Pick<Settings, 'hide'>): Kinds => ({
  s: fnShown(settings, 'rooms', 'p'),
  c: fnShown(settings, 'rooms', 'c'),
});

/**
 * What the overview shows. A side shows when it is open and has something: soldiers a room, στελέχη a κάτοψη or a man
 * in strength. `choice` = both have, so the switch shows and `pick` cuts them. Neither = the unit has no θάλαμοι.
 */
export function viewOf(s: AppState, pick: unknown): { kinds: Kinds; choice: boolean } {
  const open = openKinds(s.settings);
  const soldiers = open.s && (roomCfg(s.settings).n > 0 || soldierPlans(s).length > 0);
  const cadre = open.c && (cadrePlans(s).length > 0 || s.cadreList.some((c) => c.active));
  const choice = soldiers && cadre;
  return { kinds: { s: soldiers && !(choice && pick === 'c'), c: cadre && !(choice && pick === 's') }, choice };
}
