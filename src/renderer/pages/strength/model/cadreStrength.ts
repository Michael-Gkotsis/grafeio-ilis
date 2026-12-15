// The cadre side of «Δύναμη» (PA.3): who is present, prevented or absent, by ΗΚΑΙ rank row and by reason.
// Purpose: `cadreDay` (one member per row with his ΗΚΑΙ column), `countOf`, `groupRows`, `reasonsOf`, `sexCounts`,
//   `dutyChips`, `filterMembers`, `cadreSeries` (Παρόντες / Απόντες of the last days) and `sameAsHkai`.
// Does NOT: count by its own rule. The row and column of every member come from `cadreClassify` (core/duty/hkaiCount),
//   the code `hkaiClassify` and `hkaiCounts` run, so «Δύναμη» and the ΗΚΑΙ always agree. Does not draw or save anything.
// Owner layer: renderer/pages/strength (pure: no React, no store).
// Why: @decision Michael 15/12 (PA.3): the numbers of the cadre are the ones of the ΗΚΑΙ. A column of the ΗΚΑΙ decides:
//   no column = present; «ΕΥ» = present (shown apart, like the soldiers); another prevented column = Κωλυόμενος;
//   an absent column = Απών. Total and Απόντες equal the cadre part of `hkaiCounts` (`sameAsHkai`).
// Covering test: test/pa3-cadre-strength.test.ts.
import { dmy, addDays, type ISODate } from '../../../../shared/dates';
import type { AppState, Cadre } from '../../../../shared/domain';
import { cadreSearch, cadreStateOn } from '../../../../core/cadre/cadre';
import { cadreClassify, type Hkai } from '../../../../core/duty/hkaiCount';
import { dutyColsOn } from '../../../../core/duty/kolyomenoi';
import { DEFAULT_HK_TIME } from '../../../../core/duty/statuses';
import { hkColLabel, hkRowList, isKolCol } from '../../../../core/people/hkRows';
import { rankTxt } from '../../../../core/people/ranks';
import { hkRowLabel } from '../../../../core/model/unit';
import { collator } from '../../../../core/lib/text';
import type { SvCat } from '../../../../shared/strengthView';

/** What a member is on the day: `ey` counts as present but is shown apart. */
export type CadreKind = 'present' | 'ey' | 'kol' | 'away';

/** One active cadre member on the day, with the ΗΚΑΙ row and column the paper gives him. */
export interface CadreMember {
  c: Cadre;
  /** ΗΚΑΙ row key (`hkaiClassify` row). */
  row: string;
  /** ΗΚΑΙ column, null = counts in no column (present). */
  col: string | null;
  kind: CadreKind;
  /** The status or duty in words, '' when present. */
  reason: string;
  /** «ως 18/12» for a declared status, '' otherwise. */
  range: string;
  /** The name of the duty of the cadre schedule (only when the day's state comes from it): «ΑΥ», «Λ/Υ»… */
  duty: string;
}

/** The cadre of a day. `named` false = the unit keeps only numbers in Ρυθμίσεις (no list with names). */
export interface CadreDay {
  date: ISODate;
  named: boolean;
  members: CadreMember[];
  /** The total the ΗΚΑΙ uses when `named` is false (the numbers of Ρυθμίσεις). */
  fixedTotal: number;
}

/** The four numbers of a group of members. `present` includes `ey`. */
export interface CadreCounts {
  total: number;
  present: number;
  kol: number;
  away: number;
  ey: number;
}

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

/** The kind of a ΗΚΑΙ column, exactly as `hkaiCounts` splits it (prevented, else absent). */
export function kindOfCol(col: string | null, lists: AppState['settings']['lists']): CadreKind {
  if (!col) return 'present';
  if (col === 'ey') return 'ey';
  return isKolCol(col, lists) ? 'kol' : 'away';
}

/** «rank last first» of a member, as `dutyNcos` writes him. */
export const memberName = (c: Cadre): string => [rankTxt(c), c.last, c.first].filter(Boolean).join(' ');

/**
 * The active cadre of `date`, in the order of the list.
 * @param onDuty `dutyColsOn(s, date)`, passed by `cadreSeries` so a day is built once
 */
export function cadreMembersOn(s: AppState, date: ISODate, onDuty = dutyColsOn(s, date)): CadreMember[] {
  const lists = s.settings.lists;
  return cadreClassify(s, date, onDuty).map((w) => {
    const c = w.c as Cadre;
    const kind = kindOfCol(w.col, lists);
    if (kind === 'present') return { c, row: w.row, col: w.col, kind, reason: '', range: '', duty: '' };
    const st = cadreStateOn(s, c.id, date);
    const declared = st && !st.roster;
    return {
      c,
      row: w.row,
      col: w.col,
      kind,
      reason: st?.label || hkColLabel(w.col as string, lists),
      range: declared ? 'ως ' + dmy(st.abs.to) : '',
      duty: st?.roster ? st.label : '',
    };
  });
}

/** The cadre of `date`; with no list of names only the total of Ρυθμίσεις is known. */
export function cadreDay(s: AppState, date: ISODate): CadreDay {
  const named = (s.cadreList || []).some((c) => c.active);
  const fixedTotal = hkRowList(s.settings.lists).reduce((a, r) => a + (s.settings.cadre[r] || 0), 0);
  return { date, named, members: named ? cadreMembersOn(s, date) : [], fixedTotal };
}

/** Present, prevented and absent of some members (`present` also holds the `ey`). */
export function countOf(ms: CadreMember[]): CadreCounts {
  const n = { total: ms.length, present: 0, kol: 0, away: 0, ey: 0 };
  for (const m of ms) {
    if (m.kind === 'kol') n.kol++;
    else if (m.kind === 'away') n.away++;
    else {
      n.present++;
      if (m.kind === 'ey') n.ey++;
    }
  }
  return n;
}

/** One row for each ΗΚΑΙ row that has members, in the order of the form. */
export function groupRows(ms: CadreMember[], s: Pick<AppState, 'settings'>): GroupRow[] {
  return hkRowList(s.settings.lists).flatMap((row) => {
    const mine = ms.filter((m) => m.row === row);
    return mine.length ? [{ row, label: hkRowLabel(row, s.settings), ...countOf(mine) }] : [];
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
export function filterMembers(ms: CadreMember[], f: CadreFind): CadreMember[] {
  if (!f.q.trim() && !f.cat && !f.sex) return ms;
  return ms.filter(
    (m) =>
      (!f.q.trim() || cadreSearch(m.c, f.q)) &&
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
  const counts = dates.map((d) => countOf(cadreMembersOn(s, d)));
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
  return h.cadreN === day.members.length && away === countOf(day.members).away;
}
