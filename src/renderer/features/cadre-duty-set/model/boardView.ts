// The board «Ομάδες» of the cadre duties (PR 2.35): who is in which group, in words.
// Purpose: `boardOf` (the column «Όλα τα στελέχη» and one column per group, with the members in the order of the hierarchy),
//   `groupLimitText` («όριο 6/μήνα») and `multiText` («σε 2 ομάδες»).
// Does NOT: write anything (model/useBoard.ts sends the commands) or judge who may do a duty (core/cadre/dutyEligible.ts).
// Owner layer: renderer/features/cadre-duty-set. Why: one member can be in many groups, so the screen reads
//   `groupsOf` / `inGroup`, never `.group` alone; the words are pure so a test can check them.
// Covering test: test/pr235-groups-board.test.ts.
import { orderedCadre } from '../../../../core/cadre/cadre';
import { dutyCfgOf, groupsOf, inGroup, personOf, svcLimitOf } from '../../../../core/cadre/dutyCfg';
import { rankTxt } from '../../../../core/people/ranks';
import type { CadreDutyCfg, CadreDutyGroup } from '../../../../core/model/cadreRecord';
import type { AppState } from '../../../../core/model/state';

/** One member in a column: his name, and how many groups he is in. */
export interface BoardMember {
  id: string;
  name: string;
  groups: number;
}
/** One group column: the name, the limit in words and the members. */
export interface BoardGroup {
  id: string;
  name: string;
  limit: string;
  members: BoardMember[];
}
/** The whole board. */
export interface Board {
  all: BoardMember[];
  groups: BoardGroup[];
}

/** «σε 2 ομάδες» for a member in two or more groups; empty for one or none. */
export const multiText = (n: number): string => (n > 1 ? 'σε ' + n + ' ομάδες' : '');

const stat = (x: { base: number; extra: number }): string => x.base + (x.extra ? '+' + x.extra : '');

/**
 * The limit of a group in words. A service with its own limit says «όριο 6/μήνα» (two different ones: «ΑΥ 6, Λ/Υ 8»);
 * services with none follow the limit of the group: officers and NCOs.
 */
export function groupLimitText(cfg: CadreDutyCfg, g: CadreDutyGroup): string {
  const own = g.services.filter((v) => svcLimitOf(v) != null);
  const ownText = (): string => {
    const limits = [...new Set(own.map((v) => svcLimitOf(v)))];
    return limits.length === 1
      ? 'όριο ' + limits[0] + '/μήνα'
      : own.map((v) => v.short + ' ' + svcLimitOf(v)).join(', ');
  };
  const rule = 'όριο ' + stat(cfg.limits.off) + ' αξ. · ' + stat(cfg.limits.nco) + ' υπαξ.';
  if (!own.length) return rule;
  return own.length === g.services.length ? ownText() : ownText() + ' · οι άλλες ' + rule;
}

/** The board for the state: active members only, in the order of the hierarchy. */
export function boardOf(s: Pick<AppState, 'cadreList' | 'cadreDutyOf' | 'settings'>): Board {
  const cfg = dutyCfgOf(s.settings);
  const known = new Set(cfg.groups.map((g) => g.id));
  const people = orderedCadre(s.cadreList || []).filter((c) => c.active);
  const member = (c: (typeof people)[number]): BoardMember => ({
    id: c.id,
    name: [rankTxt(c), c.last, c.first].filter(Boolean).join(' '),
    groups: groupsOf(personOf(s, c.id)).filter((id) => known.has(id)).length,
  });
  const all = people.map(member);
  return {
    all,
    groups: cfg.groups.map((g) => ({
      id: g.id,
      name: g.name,
      limit: groupLimitText(cfg, g),
      members: people.filter((c) => inGroup(personOf(s, c.id), g.id)).map(member),
    })),
  };
}
