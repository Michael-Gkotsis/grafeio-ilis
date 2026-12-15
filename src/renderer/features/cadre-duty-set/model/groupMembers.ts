// The list with tick boxes of the members of one cadre-duty group (PR 2.18, P-030).
// Purpose: `memberRows` (one row per member in the strength: ticked when in the group, with the name of another group he
//   would leave), `memberIds` (the ticked ids to send) and `memberLine` (the words under the list).
// Does NOT: write anything (the dialog sends the command `setCadreGroup`) or keep the ticks.
// Owner layer: renderer/features/cadre-duty-set. Why: a member joined a group only from his own card (5 presses each, 13 people).
// Covering test: test/pr218-cadre-group.test.ts.
import { orderedCadre } from '../../../../core/cadre/cadre';
import { dutyCfgOf, groupsOf, personOf } from '../../../../core/cadre/dutyCfg';
import { rankTxt } from '../../../../core/people/ranks';
import type { AppState } from '../../../../core/model/state';

/** One row of the list. `other`: the name of another group he is in now (ticking him here moves him). */
export interface MemberRow {
  id: string;
  name: string;
  in: boolean;
  other: string;
}

/** The rows of group `gid`: the active members of the cadre in the order of the hierarchy. */
export function memberRows(s: Pick<AppState, 'cadreList' | 'cadreDutyOf' | 'settings'>, gid: string): MemberRow[] {
  const cfg = dutyCfgOf(s.settings);
  return orderedCadre(s.cadreList || [])
    .filter((c) => c.active)
    .map((c) => {
      const mine = groupsOf(personOf(s, c.id));
      return {
        id: c.id,
        name: rankTxt(c) + ' ' + c.last + ' ' + c.first,
        in: mine.includes(gid),
        // the groups he would leave (this list moves a member: his other groups go)
        other: mine
          .filter((g) => g !== gid)
          .map((g) => cfg.groups.find((x) => x.id === g)?.name ?? '')
          .filter(Boolean)
          .join(', '),
      };
    });
}

/** The ids that stay ticked after `id` is switched. */
export const memberIds = (ticked: Set<string>, id: string): Set<string> => {
  const next = new Set(ticked);
  if (!next.delete(id)) next.add(id);
  return next;
};

/** «3 στελέχη στην ομάδα · 1 θα φύγει από άλλη ομάδα». */
export function memberLine(rows: MemberRow[], ticked: Set<string>): string {
  const n = ticked.size;
  const moved = rows.filter((r) => ticked.has(r.id) && r.other).length;
  return (
    n +
    (n === 1 ? ' στέλεχος' : ' στελέχη') +
    ' στην ομάδα' +
    (moved ? ' · ' + moved + (moved === 1 ? ' έρχεται από άλλη ομάδα' : ' έρχονται από άλλη ομάδα') : '')
  );
}
