// The press on a tile: the question that finds the people of today, and the groups the panel shows.
//
// Purpose: pure `pressJob` (the ONE question: the measure of today split by its reason `why`, else by its first split, else
//   not split), `pressView` (the people grouped by reason, each group header in CAPITALS with its count, or the words that
//   say there are no people), `PRESS_KEY` (the key of the answer).
// Does NOT: ask the worker (useTiles.ts) or draw (ui/PressPanel.tsx).
// Owner layer: renderer/pages/analyses. Why: the people come with the answer (`Table.who`), like «Ποιοι είναι»; a measure
//   over a period, or one that counts days of the ΗΚΑΙ (no person behind the number), says so in words and offers the page.
// Covering test: test/analyses-tiles.test.ts.
import type { MeasureDef } from '../../../../core/analytics/defs';
import { measureQuery } from '../../../../core/analytics/measureUse';
import type { Table } from '../../../../core/analytics/types';
import { upper } from '../../../../core/lib/text';
import type { AppState } from '../../../../shared/domain';
import type { Job } from './measureAsk';
import { WHOLE_ROW, whoKeysOf, whoRows, type WhoRow } from './view';

/** The words when a measure has no people behind its number. */
export const NO_PEOPLE = 'Αυτό το μέγεθος δεν έχει άτομα';
/** The field the people are split by: the reason, else the first split, else none. */
const splitOf = (def: MeasureDef): string | undefined => def.why ?? def.splits?.[0];

/** The question for the people of today; null for a measure over a period (it has no people to list). */
export function pressJob(def: MeasureDef, today: string): Job | null {
  if (def.per !== 'day') return null;
  const f = splitOf(def);
  const q = measureQuery(def, { from: today, to: today }, f ? { field: f } : undefined).main;
  return { key: 'press|' + def.id + '|' + today, query: q };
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
  | { kind: 'people'; total: number; groups: PressGroup[] };

/** The panel from the answer `t` (undefined = not yet, null = failed). `value` is the number of the measure (to tell «no one» from «no people»). */
export function pressView(
  def: MeasureDef,
  t: Table | null | undefined,
  s: Pick<AppState, 'people' | 'gone' | 'cadreList'>,
  value: number | null,
): PressView {
  if (def.per !== 'day') return { kind: 'none', words: NO_PEOPLE };
  if (t === undefined) return { kind: 'wait' };
  if (t === null) return { kind: 'none', words: 'Δεν βρέθηκαν τα άτομα.' };
  const whole = t.cols.length < 2 || !splitOf(def);
  const groups = (
    whole
      ? [{ key: 'all', label: '', cols: [WHOLE_ROW] }]
      : t.cols.map((c, j) => ({ key: c.key, label: c.label, cols: [j] }))
  ).map((g) => ({
    key: g.key,
    label: g.label,
    people: whoRows(s, whoKeysOf(t, { i: 0, j: g.cols[0] })),
  }));
  const total = new Set(groups.flatMap((g) => g.people.map((p) => p.key))).size;
  if (total === 0) return { kind: 'none', words: value === 0 ? 'Κανένα άτομο σήμερα.' : NO_PEOPLE };
  return {
    kind: 'people',
    total,
    groups: groups
      .filter((g) => g.people.length > 0)
      .map((g) => ({ ...g, label: upper(g.label) }))
      .sort((a, b) => b.people.length - a.people.length),
  };
}
