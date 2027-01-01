// The cadre side of «Δύναμη» (PA.3): who is present, prevented or absent, by ΗΚΑΙ rank row and by reason.
// Purpose: `groupRows`, `reasonsOf`, `sexCounts` (the day and its counts are core/cadre/cadreDay.ts),
//   `dutyChips`, `filterMembers`, `cadreSeries` (Παρόντες / Απόντες of the last days) and `sameAsHkai`.
// Does NOT: count by its own rule. The row and column of every member come from `cadreClassify` (core/duty/hkaiCount),
//   the code `hkaiClassify` and `hkaiCounts` run, so «Δύναμη» and the ΗΚΑΙ always agree. Does not draw or save anything.
// Owner layer: renderer/pages/strength (pure: no React, no store).
// Why: @decision Michael 15/12 (PA.3): the numbers of the cadre are the ones of the ΗΚΑΙ. A column of the ΗΚΑΙ decides:
//   no column = present; «ΕΥ» = present (shown apart, like the soldiers); another prevented column = Κωλυόμενος;
//   an absent column = Απών. Total and Απόντες equal the cadre part of `hkaiCounts` (`sameAsHkai`).
// Covering test: test/pa3-cadre-strength.test.ts.
import type { OwnField } from '../../../../core/model/ownField';
import { dmy, addDays, type ISODate } from '../../../../shared/dates';
import type { AppState } from '../../../../shared/domain';
import { cadreSearch } from '../../../../core/cadre/cadre';
import {
  cadreDay,
  cadreMembersOn,
  countOf,
  memberName,
  unnamedOf,
  type CadreCounts,
  type CadreDay,
  type CadreMember,
} from '../../../../core/cadre/cadreDay';
import type { Hkai } from '../../../../core/duty/hkaiCount';
import { DEFAULT_HK_TIME } from '../../../../core/duty/statuses';
import { hkRowList, isKolCol } from '../../../../core/people/hkRows';
import { hkRowLabel } from '../../../../core/model/unit';
import { collator } from '../../../../core/lib/text';
import type { SvCat } from '../../../../shared/strengthView';

export { cadreDay, cadreMembersOn, countOf, kindOfCol, memberName, unnamedOf } from '../../../../core/cadre/cadreDay';
export type { CadreCounts, CadreDay, CadreKind, CadreMember } from '../../../../core/cadre/cadreDay';

/** A row of the table «Ανά ομάδα βαθμών». */
export interface GroupRow extends CadreCounts {
  row: string;
  label: string;
}

/** A reason with the number of members who have it. */
export interface Reason {
  label: string;
  n: number;
}

/** What the screen filters the cadre by: the search text, the counter pressed and the sex. */
export interface CadreFind {
  q: string;
  cat: SvCat | '';
  sex: '' | 'Α' | 'Θ';
}

/**
 * One row for each ΗΚΑΙ row that has members, in the order of the form.
 * @param unnamed ΗΚΑΙ row → cadre with no name (a total with an office that has no list)
 */
export function groupRows(
  ms: CadreMember[],
  s: Pick<AppState, 'settings'>,
  unnamed: Record<string, number> = {},
): GroupRow[] {
  return hkRowList(s.settings.lists).flatMap((row) => {
    const mine = ms.filter((m) => m.row === row);
    const more = unnamed[row] ?? 0;
    return mine.length || more ? [{ row, label: hkRowLabel(row, s.settings), ...countOf(mine, more) }] : [];
  });
}

/** The reasons of the members of one kind, the most common first (then by name). */
export function reasonsOf(ms: CadreMember[], kind: 'kol' | 'away'): Reason[] {
  const by = new Map<string, number>();
  for (const m of ms) if (m.kind === kind) by.set(m.reason, (by.get(m.reason) || 0) + 1);
  return [...by].map(([label, n]) => ({ label, n })).sort((a, b) => b.n - a.n || collator.compare(a.label, b.label));
}

/** «Άνδρες n · Γυναίκες n» from `Cadre.sex`; null when nobody has it (the field is optional and never guessed). */
export function sexCounts(ms: CadreMember[]): { men: number; women: number } | null {
  const men = ms.filter((m) => m.c.sex === 'Α').length;
  const women = ms.filter((m) => m.c.sex === 'Θ').length;
  return men + women ? { men, women } : null;
}

/** «ΑΥ: ΛΓΟΣ ΑΛΦΑ Α.» for each member who has a duty of the schedule on the day. */
export function dutyChips(ms: CadreMember[]): string[] {
  return ms.filter((m) => m.duty).map((m) => m.duty + ': ' + memberName(m.c));
}

/** The members that pass the search, the pressed counter and the sex. Nothing set = the same array. */
export function filterMembers(ms: CadreMember[], f: CadreFind, own?: readonly OwnField[]): CadreMember[] {
  if (!f.q.trim() && !f.cat && !f.sex) return ms;
  return ms.filter(
    (m) =>
      (!f.q.trim() || cadreSearch(m.c, f.q, own)) &&
      (!f.sex || m.c.sex === f.sex) &&
      (!f.cat || (f.cat === 'present' ? m.kind === 'present' || m.kind === 'ey' : f.cat === m.kind)),
  );
}

/** Παρόντες and Απόντες for each of the last `days` days up to `end` (cadre only; no soldier is classified). */
export interface CadreSeries {
  labels: string[];
  dates: ISODate[];
  present: number[];
  away: number[];
}

/**
 * The cadre numbers of every day from `end - days + 1` to `end`. Each day is `cadreMembersOn`, so a day equals the
 * counters the screen shows for it. Cost: one `dutyColsOn` and the cadre list per day, no soldiers.
 * @param days default 30
 */
export function cadreSeries(s: AppState, end: ISODate, days = 30): CadreSeries {
  const dates = Array.from({ length: days }, (_, i) => addDays(end, i - days + 1));
  const unnamed = unnamedOf(cadreDay(s, end));
  const counts = dates.map((d) => countOf(cadreMembersOn(s, d), unnamed));
  return {
    labels: dates.map((d) => dmy(d).slice(0, 5)),
    dates,
    present: counts.map((c) => c.present),
    away: counts.map((c) => c.away),
  };
}

/** The moment the ΗΚΑΙ counts at, for the title of the chart («08:00»). */
export const hkTimeOf = (s: Pick<AppState, 'rules'>): string => s.rules?.hkTime || DEFAULT_HK_TIME;

/**
 * Whether the numbers of the screen are the ones of the ΗΚΑΙ: the same total of cadre and the same absent. Run after
 * the first paint with the full `hkaiCounts` of the day.
 * @param h `hkaiCounts(state, date)`
 */
export function sameAsHkai(
  day: CadreDay,
  h: Pick<Hkai, 'cadreN' | 'cadre'>,
  lists: AppState['settings']['lists'],
): boolean {
  if (!day.named) return h.cadreN === day.fixedTotal;
  const away = Object.entries(h.cadre).reduce((a, [col, ms]) => a + (isKolCol(col, lists) ? 0 : ms.length), 0);
  return h.cadreN === day.members.length + unnamedOf(day) && away === countOf(day.members).away;
}
