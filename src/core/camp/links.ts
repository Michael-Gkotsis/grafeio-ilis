// Which services a place of the camp can have, and which seats a link means.
//
// Purpose: `campChoices` (the services to tick), `linkPosts` (the seats of a link among the posts of a day), `sameLink`.
// Does NOT: say who is on a seat (day.ts) or keep the drawing.
// Owner layer: core/camp (pure).
// Why: a link keeps the id of the FIRST version of a service (`BlockDef.of`), so «Νέα έκδοση» keeps its place on the
//   sketch. A copied set of services keeps the ids, so one link serves every set. A deleted service gives no seats.
// Covering test: test/camp-links.test.ts.
import { LY_NAMES } from '../duty/lySeats';
import { JOINT_LY, LY_IDS, svcIds } from '../model/splitLy';
import { dutyCfgOf } from '../cadre/dutyCfg';
import { blocksOf, phaseList } from '../model/settingsAccess';
import type { BlockDef, Post } from '../model/duty';
import type { Settings } from '../model/settings';
import type { CampLink } from './types';

/** One service that can be ticked. `set` = its set of services, only when it is not in the set in force. */
export interface CampChoice {
  t: CampLink['t'];
  id: string;
  name: string;
  set?: string;
}

/** The services of the set in force, then those only other sets have, then the cadre duties. Each service once. */
export function campChoices(settings: Settings): CampChoice[] {
  const seen = new Set<string>();
  const sets = phaseList(settings);
  const now = sets.filter((x) => x.id === settings.phase);
  const svc = [...now, ...sets.filter((x) => x.id !== settings.phase)].flatMap((set) =>
    liveServices(blocksOf(settings, set.id) ?? []).flatMap(({ id, name }): CampChoice[] => {
      if (seen.has(id)) return [];
      seen.add(id);
      return [{ t: 'svc', id, name, ...(set.id !== settings.phase && { set: set.name }) }];
    }),
  );
  const cadre = dutyCfgOf(settings).groups.flatMap((g) =>
    g.services.map((s): CampChoice => ({ t: 'cadre', id: s.id, name: s.name })),
  );
  return [...svc, ...cadre];
}

/** An old link to «Λ/Υ και Δ/Υ» as the two links it stands for; any other link as it is. */
export function splitLink(link: CampLink): CampLink[] {
  if (link.t !== 'svc' || link.id !== JOINT_LY) return [link];
  return LY_IDS.map((id) => ({ ...link, id, name: LY_NAMES[id === 'ly1' ? 'ly' : 'dy'] }));
}

/**
 * The services of one set that can be ticked, each under the id of its first version. The first version speaks for the
 * service; when it is deleted, the newest version that is left does.
 */
function liveServices(blocks: readonly BlockDef[]): { id: string; name: string }[] {
  return blocks.flatMap((b) => {
    if (b.hidden) return [];
    if (!b.of) return [{ id: b.id, name: b.name }];
    const first = blocks.find((x) => x.id === b.of);
    if (first && !first.gone) return [];
    const newest = blocks.filter((x) => x.of === b.of && !x.hidden).at(-1);
    return newest === b ? [{ id: b.of, name: b.name }] : [];
  });
}

/** True when a link is this choice. */
export const sameLink = (link: CampLink, choice: Pick<CampChoice, 't' | 'id'>): boolean =>
  link.t === choice.t && (link.t === 'svc' ? svcIds(link.id) : [link.id]).includes(choice.id);

/**
 * The posts a link means, in the order of the day. With `seats` only those seats; a seat of a newer version counts as
 * the seat at the same place of the first version.
 * @param posts the posts of one day (`postsOn`)
 * @param alias new seat key → key of the first version (`seatAlias` of core/duty/posts.ts)
 */
export function linkPosts(link: CampLink, posts: readonly Post[], alias?: ReadonlyMap<string, string>): Post[] {
  if (link.t !== 'svc') return [];
  const ids = svcIds(link.id); // an old link to «Λ/Υ και Δ/Υ» means both
  const all = posts.filter((p) => ids.includes(p.of ?? p.block));
  const only = link.seats;
  return only?.length ? all.filter((p) => only.includes(p.k) || only.includes(alias?.get(p.k) ?? '')) : all;
}
