// Groups of a cadre member: one member can be in many groups (PR 2.35, Michael 12/12).
//
// Purpose: `groupsOf` (all his groups, the first one first), `inGroup` and `withGroups` (the fields `group` + `more` for a
//   list of groups). The ONLY place that reads `CadreDutyPerson.group` / `more` for membership.
// Does NOT: know the groups of the settings (dutyCfg.ts), count duties or write anything.
// Owner layer: core/cadre (pure: no fs, no Electron, no React). dutyCfg.ts re-exports these three.
// Why: an older version reads `group` as the one group, so `group` stays the FIRST group and `more` holds the others
//   (additive, rule 3). A separate file, because plan.ts needs it and dutyCfg.ts already imports plan.ts.
// Covering test: test/pr235-groups-core.test.ts.
import type { CadreDutyPerson } from '../model/cadreRecord';

/**
 * ALL the groups of a member in order: his first group (`group`), then `more` (PR 2.35: one member can be in many groups).
 * No empty ids, no repeats. The only way to read membership: never read `.group` alone.
 */
export function groupsOf(p: Pick<CadreDutyPerson, 'group' | 'more'>): string[] {
  const all = [p.group, ...(Array.isArray(p.more) ? p.more : [])].filter(
    (g): g is string => typeof g === 'string' && g !== '',
  );
  return all.length > 1 ? [...new Set(all)] : all;
}
/** Is the member in group `gid`? */
export const inGroup = (p: Pick<CadreDutyPerson, 'group' | 'more'>, gid: string): boolean =>
  !!gid && groupsOf(p).includes(gid);
/** The group fields for a list of groups: the first goes to `group`, the others to `more` (no `more` when only one). */
export const withGroups = (p: CadreDutyPerson, gids: string[]): CadreDutyPerson => {
  const list = [...new Set(gids.filter(Boolean))];
  const { group: _g, more: _m, ...rest } = p;
  return { ...rest, ...(list.length ? { group: list[0] } : {}), ...(list.length > 1 ? { more: list.slice(1) } : {}) };
};
