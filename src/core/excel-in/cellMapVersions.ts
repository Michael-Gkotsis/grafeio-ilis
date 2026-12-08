// Template map: a service with new versions («Νέα έκδοση από…») as ONE entry of the screen «Χάρτης…».
//
// Purpose: `foldVersions` = the targets of the services where a service and its new versions are one target with the seats
//   the form reads (`stateOn`): the keys of the first version for the first seats and the extra seats of the newest
//   version; `svcCaption` = the line of the list: «ΠΥΛΗ (από 15/01: 3 θέσεις)».
// Does NOT: read the map or fill a cell; the alias that lets an old map read the same keys is `seatAlias` (core/duty/posts.ts).
// Owner layer: core/excel-in (pure).
// Why: the screen offered «ΠΥΛΗ (2 θέσεις)» and «ΠΥΛΗ (3 θέσεις)» with the raw keys of each version, but the people of a day
//   with the new version sit under the keys of the FIRST version (`stateOn`). A map with the keys of the new version got
//   no name in its cells and the app said «✓ Πλήρης» (sim P-199).
// Covering test: test/cell-map-versions.test.ts.
import { dm, type ISODate } from '../lib/dates';
import type { BlockDef, Post } from '../model/duty';
import type { SvcTarget } from './listSvc';

/** A target of the services with the day its newest version starts (only when the service has a new version). */
export type VersionedTarget = SvcTarget & { from?: ISODate };

/**
 * The service targets with each service once: the new versions leave the list and the first one gets the seats of the
 * newest version (its first seats under its own keys, the others under the keys of the newest version) and its start day.
 * @param list the duties of the form (`blocksOf`), with the versions
 * @param targets `svcTargets` of the same form
 */
export function foldVersions(list: BlockDef[], targets: SvcTarget[]): VersionedTarget[] {
  const versions = list.filter((b) => b.of);
  if (!versions.length) return targets;
  const gone = new Set(versions.map((b) => 'blk:' + b.id));
  return targets
    .filter((target) => !gone.has(target.value))
    .map((target): VersionedTarget => {
      const newest = versions
        .filter((v) => 'blk:' + v.of === target.value)
        .sort((a, b) => (a.from || '').localeCompare(b.from || ''))
        .pop();
      const mine = newest && targets.find((x) => x.value === 'blk:' + newest.id);
      if (!newest || !mine) return target;
      const posts = mine.posts.map((post, i): Post => (target.posts[i] ? { ...post, k: target.posts[i].k } : post));
      return { ...target, groups: [posts], posts, ...(newest.from ? { from: newest.from } : {}) };
    });
}

/** The line of a service in the list: «ΠΥΛΗ (2 θέσεις)», or «ΠΥΛΗ (από 15/01: 3 θέσεις)» when a new version starts. */
export function svcCaption(svc: { label: string; seats: unknown[]; from?: ISODate }): string {
  const n = svc.seats.length;
  return svc.label + ' (' + (svc.from ? 'από ' + dm(svc.from) + ': ' : '') + n + (n === 1 ? ' θέση)' : ' θέσεις)');
}
