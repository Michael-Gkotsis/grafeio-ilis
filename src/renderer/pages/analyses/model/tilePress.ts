// The press on a tile: the question that finds the people of today, and the groups the panel shows.
//
// Purpose: pure `pressJob` (the ONE question: the measure of today split by its reason `why`, else by its first split, else
//   not split), `pressView` (the people grouped by reason, each group header in CAPITALS with its count, or the words that
//   say there are no people).
// Does NOT: ask the worker (useTiles.ts) or draw (ui/PressPanel.tsx).
// Owner layer: renderer/pages/analyses. Why: the people come with the answer (`Table.who`), like «Ποιοι είναι». A day
//   measure asks today (the groups are the columns of the row); a period measure asks the days its tile shows (the groups
//   are the ROWS, as the page reads a period split, Michael 17/12). A number with no person behind it (the ΗΚΑΙ days, the
//   metrics, the papers) says so in words and offers the page.
// Covering test: test/analyses-tiles.test.ts.
import type { MeasureDef } from '../../../../core/analytics/defs';
import { hkaiMeasureOf, hkaiPeople } from '../../../../core/analytics/hkaiPeople';
import { measureQuery } from '../../../../core/analytics/measureUse';
import type { Table } from '../../../../core/analytics/types';
import { upper } from '../../../../core/lib/text';
import type { AppState } from '../../../../shared/domain';
import type { Job } from './measureAsk';
import { tileRange } from './tileView';
import { WHOLE_ROW, whoKeysOf, whoRows, type WhoRow } from './view';

/** The words when a measure has no people behind its number. */
export const NO_PEOPLE = 'Αυτός ο δείκτης δεν έχει άτομα';
/** The field the people are split by: the reason, else the first split, else none. */
const splitOf = (def: MeasureDef): string | undefined => def.why ?? def.splits?.[0];

/** The question for the people: today for a day measure, the days of the tile for a period measure. */
export function pressJob(def: MeasureDef, today: string): Job {
  const f = splitOf(def);
  const range = def.per === 'day' ? { from: today, to: today } : tileRange(def, today);
  const q = measureQuery(def, range, f ? { field: f } : undefined).main;
  return { key: 'press|' + def.id + '|' + range.from + '|' + range.to, query: q };
}
/** «από 01/12 ως 17/12»: the days of a period tile; '' for a day measure. */
export function pressDays(def: MeasureDef, today: string): string {
  if (def.per === 'day') return '';
  const r = tileRange(def, today);
  const dm = (d: string): string => d.slice(8, 10) + '/' + d.slice(5, 7);
  return 'από ' + dm(r.from) + ' ως ' + dm(r.to);
}

/** One group of the panel. */
export interface PressGroup {
  key: string;
  /** In CAPITALS. */
  label: string;
  people: WhoRow[];
}
/** What the panel says. */
export type PressView =
  | { kind: 'wait' }
  | { kind: 'none'; words: string }
  | { kind: 'people'; total: number; groups: PressGroup[]; hand?: number; days?: string };

/** True when the press of `def` is answered from the ΗΚΑΙ classification of today (no question to the worker). */
export const isHkaiPress = (def: MeasureDef): boolean => hkaiMeasureOf(def.id) !== null;

/** The words for the number of cells written by hand that has no person; null for 0. */
export const handText = (n: number): string | null =>
  n === 0 ? null : (n > 0 ? '+ ' : '− ') + Math.abs(n) + ' από κελιά που γράφτηκαν με το χέρι';

/**
 * The panel of a ΗΚΑΙ measure (Δύναμη, Διαθέσιμοι, Κωλυόμενοι, Απόντες) from the classification of `today`, so the people
 * and `hand` add up to the number of the tile. Null for another measure. Call it only on a press.
 */
export function hkaiPressView(
  def: MeasureDef,
  s: AppState,
  today: string,
): Extract<PressView, { kind: 'people' | 'none' }> | null {
  const m = hkaiMeasureOf(def.id);
  if (!m) return null;
  const r = hkaiPeople(s, today, m);
  const groups = r.groups.map((g) => ({ key: g.key, label: g.label, people: whoRows(s, g.keys) }));
  const total = groups.reduce((a, g) => a + g.people.length, 0) + r.hand;
  if (total <= 0) return { kind: 'none', words: 'Κανένα άτομο σήμερα.' };
  return { kind: 'people', total, groups, ...(r.hand ? { hand: r.hand } : {}) };
}

/** The groups of the answer: a day measure = the columns of the row of today; a period measure = the rows. */
function groupsOf(def: MeasureDef, t: Table): { key: string; label: string; cell: { i: number; j: number } }[] {
  const split = !!splitOf(def);
  if (def.per === 'day')
    return split && t.cols.length >= 2
      ? t.cols.map((c, j) => ({ key: c.key, label: c.label, cell: { i: 0, j } }))
      : [{ key: 'all', label: '', cell: { i: 0, j: WHOLE_ROW } }];
  return split && t.rows.length >= 2
    ? t.rows.map((r, i) => ({ key: r.key, label: r.label, cell: { i, j: WHOLE_ROW } }))
    : [{ key: 'all', label: '', cell: { i: 0, j: WHOLE_ROW } }];
}

/**
 * The panel from the answer `t` (undefined = not yet, null = failed). `value` is the number of the measure (to tell «no one»
 * from «no people»); `today` gives a period tile its days line.
 */
export function pressView(
  def: MeasureDef,
  t: Table | null | undefined,
  s: Pick<AppState, 'people' | 'gone' | 'cadreList'>,
  value: number | null,
  today?: string,
): PressView {
  if (t === undefined) return { kind: 'wait' };
  if (t === null) return { kind: 'none', words: 'Δεν βρέθηκαν τα άτομα.' };
  const groups = groupsOf(def, t).map((g) => ({
    key: g.key,
    label: g.label,
    people: whoRows(s, whoKeysOf(t, g.cell)),
  }));
  const total = new Set(groups.flatMap((g) => g.people.map((p) => p.key))).size;
  if (total === 0)
    return {
      kind: 'none',
      words: value === 0 ? (def.per === 'day' ? 'Κανένα άτομο σήμερα.' : 'Κανένα άτομο στο διάστημα.') : NO_PEOPLE,
    };
  const days = today ? pressDays(def, today) : '';
  return {
    kind: 'people',
    total,
    ...(days ? { days } : {}),
    groups: groups
      .filter((g) => g.people.length > 0)
      .map((g) => ({ ...g, label: upper(g.label) }))
      .sort((a, b) => b.people.length - a.people.length),
  };
}
