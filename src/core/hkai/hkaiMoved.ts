// Who the ΗΚΑΙ writes as moved on a day, and who is there that day.
//
// Purpose: `movedOn` = the soldier as «1. ΕΓΓΡΑΦΕΣ» / «2. ΔΙΑΓΡΑΦΕΣ» of the day read him (also a move not applied yet);
//   `presentOn` = in the strength on the day.
// Does NOT: write the lines (hkaiText.ts) or apply a move (core/commands/handlers/unitMoves.ts).
// Owner layer: core/hkai (pure: no fs, no Electron, no React).
// Why: the counts of a day follow a planned move, so the names of that day must too.
// Covering test: test/strength-day.test.ts.
import type { ISODate } from '../lib/dates';
import { upper } from '../lib/text';
import { OUT_NOTE, type Person } from '../model/person';
import type { AppState } from '../model/state';
import { isUnit } from '../model/mode';
import { DEFAULT_HK_TIME } from '../duty/statuses';
import { hkOutDay } from '../people/leaveGroup';
import { soldierOn } from '../people/strengthDay';

/** True when there is such a soldier and he is in the strength on the day. */
export const presentOn = (s: AppState, p: Person | undefined, d: ISODate): boolean => !!p && soldierOn(s, p, d);
/**
 * The soldier when he moved on day `d`, else null. A done move is on the card; a move that is not applied yet is read as
 * it will be applied.
 */
export function movedOn(s: AppState, p: Person, field: 'inOn' | 'outOn', d: ISODate): Person | null {
  const hkTime = s.rules?.hkTime || DEFAULT_HK_TIME;
  const day = (on?: ISODate, at?: string) => (field === 'outOn' ? hkOutDay({ outOn: on, outAt: at }, hkTime) : on);
  if (day(p[field], p.outAt) === d) return p;
  const dir = field === 'outOn' ? 'out' : 'in';
  const m = p.moves?.find((x) => !x.done && x.dir === dir && (isUnit(s.settings) || x.at) && day(x.on, x.at) === d);
  if (!m) return null;
  if (dir === 'in') return { ...p, inOn: m.on };
  const why = upper([m.why, m.where].filter(Boolean).join(': '));
  return { ...p, outOn: m.on, notes: OUT_NOTE + (why ? ': ' + why : '') };
}
