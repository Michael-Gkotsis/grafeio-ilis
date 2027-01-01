// Search and filters of the cadre month calendars (PE.2, Michael 15/12): pure rules.
// Purpose: `cadreFindOf` (route params → `CadreFind`), `matchCadre` (one member), `filterCadre` and `filterSections`
//   (the rows of «Πρόγραμμα αδειών» and of «Υπηρεσίες › Μήνας»), and the choices of the three selects.
// Does NOT: draw, read the store, or filter what the Excel and the print write (they get ALL the rows).
// Owner layer: renderer/pages/cadre (model). Why: one place for the match rules of both calendars, with a test.
// @decision Michael 15/12: the filters are route params (`cq`, `crank`, `cgrp`, `csex`; the duty view keeps its group in
//   `cdg`): kept while the app is open, clean after a restart, nothing saved. A member with no `sex` shows only under «όλοι».
//   Group membership is read ONLY through `core/cadre/groupsOf.ts` (`inGroup`).
// Covering test: test/pe2-cal-find.test.ts.
import { cadreSearch } from '../../../../shared/cadre';
import type { DutySection } from '../../../../shared/cadreDuty';
import type { Cadre, AppState } from '../../../../shared/domain';
import { sideOfListed } from '../../../../core/people/rankSide';
import { isOwnFilter, ownMatch } from '../../../../core/people/ownFilter';
import { inGroup } from '../../../../core/cadre/groupsOf';
import { planFilters } from '../../../../shared/cadrePlan';
import type { FindOption } from '../../../shared/ui';

/** The rank groups of the ΗΚΑΙ that the «Βαθμός» select offers. */
export type RankGroup = '' | 'off' | 'nco';
/** The search text and the filters; empty string = off. `grp` is a duty group id (not `g:` + id). */
export interface CadreFind {
  q: string;
  rank: RankGroup;
  grp: string;
  sex: '' | 'Α' | 'Θ';
  /** An `own:` filter key (core/people/ownFilter.ts); missing = off. */
  own?: string;
}

/** The words of the rank groups. */
export const RANK_WORDS: Record<RankGroup, string> = { '': 'όλοι', off: 'Αξιωματικοί', nco: 'Υπαξιωματικοί' };
/** The words of «Φύλο». */
export const SEX_WORDS: Record<'' | 'Α' | 'Θ', string> = { '': 'όλοι', Α: 'Άνδρες', Θ: 'Γυναίκες' };

const str = (v: unknown) => (typeof v === 'string' ? v : '');

/** The filters from the route params; a wrong value is the same as no value. */
export function cadreFindOf(params: Record<string, unknown>): CadreFind {
  const rank = str(params.crank);
  const sex = str(params.csex);
  const own = str(params.cown);
  return {
    ...(isOwnFilter(own) && { own }),
    q: str(params.cq),
    rank: rank === 'off' || rank === 'nco' ? rank : '',
    grp: str(params.cgrp),
    sex: sex === 'Α' || sex === 'Θ' ? sex : '',
  };
}

/** Is the search or any of the filters on? */
export const cadreFindOn = (f: CadreFind): boolean => !!(f.q.trim() || f.rank || f.grp || f.sex || f.own);

/** The data a match needs from the state. */
export type CadreCtx = Pick<AppState, 'settings' | 'cadreDutyOf' | 'ownFields'>;

/** Does the member match? `grp` is read through `inGroup`; a member with no sex never matches a sex filter. */
export function matchCadre(c: Cadre, f: CadreFind, ctx: CadreCtx): boolean {
  if (f.q.trim() && !cadreSearch(c, f.q, ctx.ownFields)) return false;
  if (f.own && !ownMatch(ctx.ownFields, f.own, 'c:' + c.id)) return false;
  if (f.rank && sideOfListed(ctx.settings.lists, c) !== f.rank) return false;
  if (f.sex && c.sex !== f.sex) return false;
  return !f.grp || inGroup(ctx.cadreDutyOf?.[c.id] || {}, f.grp);
}

/** The members that match, in the same order (the same objects). */
export function filterCadre(list: Cadre[], f: CadreFind, ctx: CadreCtx): Cadre[] {
  if (!cadreFindOn(f)) return list;
  return list.filter((c) => matchCadre(c, f, ctx));
}

/**
 * The sections of «Υπηρεσίες › Μήνας» «Ανά άτομο» with only the members that match; a section left empty goes away while
 * a filter is on (the group is chosen with `cdg`, which already cut the sections, so `grp` is not used here).
 */
export function filterSections(secs: DutySection[], f: CadreFind, ctx: CadreCtx): DutySection[] {
  if (!cadreFindOn({ ...f, grp: '' })) return secs;
  const own = { ...f, grp: '' };
  return secs
    .map((s) => ({ ...s, people: s.people.filter((c) => matchCadre(c, own, ctx)) }))
    .filter((s) => s.people.length > 0);
}

/** The duty groups as choices (empty list: the select is not drawn). */
export function groupChoices(settings: AppState['settings']): FindOption[] {
  return planFilters(settings)
    .filter((x) => x.id.startsWith('g:'))
    .map((x) => ({ value: x.id.slice(2), label: x.label }));
}

/** The choices of «Βαθμός». */
export const rankChoices = (): FindOption[] =>
  (Object.keys(RANK_WORDS) as RankGroup[]).map((value) => ({ value, label: RANK_WORDS[value] }));

/** The choices of «Φύλο», or none when nobody has a sex written (a filter that always shows nobody helps nobody). */
export function sexChoices(list: Cadre[]): FindOption[] {
  if (!list.some((c) => c.sex)) return [];
  return (['', 'Α', 'Θ'] as const).map((value) => ({ value, label: SEX_WORDS[value] }));
}
