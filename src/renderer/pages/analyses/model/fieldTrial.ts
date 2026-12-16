// The trial of an own field: the questions it asks, and the small table it shows from the answers.
//
// Purpose: pure functions. `trialQueries` (ONE question for the formula and one for each source it reads, all cut by the person or
//   by the day), `trialRange` (the month so far), `buildTrial` (the first rows with the value of each source and the result, and
//   the «Όλοι» row), and `fmtVal` (a number the Greek way, a decimal comma and a dot for the thousands).
// Does NOT: ask the worker (useFieldTrial.ts), judge the numbers (fieldChecks.ts) or draw (ui/FieldTrial.tsx).
// Owner layer: renderer/pages/analyses. Why: the trial must be the SAME engine as the real answer, so the formula goes as a
//   `FormulaMeasure` cut by the pseudo group `$who` (one row for each person, total = the tree on the totals of the sources,
//   never a mean of the rows) or by `day`. A person's name is looked up on the screen from the key (`whoRows`).
// Covering test: test/analyses-own-field.test.ts.
import { leavesOf } from '../../../../core/analytics/formulaShape';
import type { FormulaMeasure, Query, Table, Term } from '../../../../core/analytics/types';
import { daysBetween, type ISODate } from '../../../../core/lib/dates';
import type { AppState } from '../../../../shared/domain';
import { chipOf, type FieldPer } from './fieldTerms';
import { whoRows } from './view';

/** The days of the trial: the first of this month up to today. */
export const trialRange = (today: ISODate): { from: ISODate; to: ISODate } => ({
  from: (today.slice(0, 8) + '01') as ISODate,
  to: today,
});
const BY: Record<FieldPer, NonNullable<Query['by']>> = {
  person: [{ field: '$who' }],
  total: [{ field: 'day', by: 'day' }],
};

/** The questions of a trial: `main` is the formula, `leaves` the sources it reads, in the order of the formula. */
export interface TrialQueries {
  main: Query;
  leaves: Query[];
}
/** The questions for formula `expr` named `name`, over `range`; every one is cut by the person or by the day. */
export function trialQueries(expr: Term, per: FieldPer, name: string, range: Query['range']): TrialQueries {
  const leaves = leavesOf(expr);
  const measure: FormulaMeasure = { kind: 'formula', expr, label: name || 'Δικό μου πεδίο' };
  return {
    main: { source: leaves[0]?.source ?? 'people', range, by: BY[per], measure },
    leaves: leaves.map((l) => ({
      source: l.source,
      range,
      ...(l.only?.length ? { filters: l.only } : {}),
      by: BY[per],
      measure: l.measure,
    })),
  };
}

/** A number the Greek way: «2,7», «2.010», «−1,5». */
export function fmtVal(v: number, dec: number): string {
  const [whole, frac] = Math.abs(v).toFixed(dec).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (v < 0 ? '−' : '') + grouped + (frac ? ',' + frac : '');
}
/** How the result shows: «Δείξε ως» and the decimals. */
export interface Look {
  show?: 'num' | 'pct' | 'people';
  dec?: 0 | 1 | 2;
}
/** The result written as the field says: a % adds «%», «Άτομα» has no decimals. */
export function fmtResult(v: number, look: Look): string {
  const dec = look.show === 'people' ? 0 : (look.dec ?? 1);
  return fmtVal(v, dec) + (look.show === 'pct' ? '%' : '');
}
const fmtLeaf = (v: number): string => fmtVal(v, Number.isInteger(v) ? 0 : 2);

/** The answers of a trial; a source that failed is null. */
export interface TrialData {
  main: Table;
  leaves: (Table | null)[];
  range: Query['range'];
}
/** One row of the small table. */
export interface TrialRow {
  key: string;
  label: string;
  cells: string[];
}
/** What the panel draws, and what the checks read. */
export interface TrialView {
  heads: string[];
  rows: TrialRow[];
  total: TrialRow;
  /** How many rows (people or days) the whole answer has. */
  count: number;
  /** The label of the first row with no value (a division by 0), or null. */
  noneFirst: string | null;
  /** The total of each source, in the order of the formula, and of the formula (null = no value). */
  leafTotals: (number | null)[];
  result: number | null;
  days: number;
}
const SHOWN = 5;
const cell = (t: Table | null, key: string, fmt: (v: number) => string): string => {
  const at = t ? t.rows.findIndex((r) => r.key === key) : -1;
  return at < 0 ? '0' : fmt((t as Table).cells[at][0]);
};
/** The label of a row: a person as rank and name, a day as it is. */
const labelOf = (
  per: FieldPer,
  state: Pick<AppState, 'people' | 'gone' | 'cadreList'>,
  key: string,
  label: string,
): string => {
  if (per === 'total') return label;
  const w = whoRows(state, [key])[0];
  return w && (w.rank || w.name) ? (w.rank + ' ' + w.name).trim() : '—';
};
/**
 * The small table of a trial: the first rows (four with a value and the first with no value, when there is one), a column for
 * each of the first three sources, the result, and the total row made from the totals of the sources.
 */
export function buildTrial(
  per: FieldPer,
  expr: Term,
  data: TrialData,
  state: Pick<AppState, 'people' | 'gone' | 'cadreList'>,
  look: Look,
): TrialView {
  const { main, leaves } = data;
  const mask = main.none?.cells ?? [];
  const noneAt = main.rows.map((_, i) => i).filter((i) => mask[i]?.[0]);
  const withValue = main.rows.map((_, i) => i).filter((i) => !mask[i]?.[0]);
  const picked = [...withValue.slice(0, noneAt.length ? SHOWN - 1 : SHOWN), ...noneAt.slice(0, 1)].sort(
    (a, b) => a - b,
  );
  const items = leavesOf(expr);
  // a count is named by its source («Υπηρεσίες»), a number by its field
  const shown = items.slice(0, 3).map((l, k) => {
    const c = chipOf(l);
    return { at: k, name: l.t === 'leaf' && l.measure.kind === 'count' ? c.top : c.main };
  });
  const row = (i: number): TrialRow => ({
    key: main.rows[i].key,
    label: labelOf(per, state, main.rows[i].key, main.rows[i].label),
    cells: [
      ...shown.map((s) => cell(leaves[s.at], main.rows[i].key, fmtLeaf)),
      mask[i]?.[0] ? '—' : fmtResult(main.cells[i][0], look),
    ],
  });
  const result = main.none?.total ? null : main.total;
  return {
    heads: [per === 'person' ? 'Άτομο' : 'Μέρα', ...shown.map((s) => s.name), 'Αποτέλεσμα'],
    rows: picked.map(row),
    total: {
      key: 'total',
      label: (per === 'person' ? 'Όλοι' : 'Σύνολο') + ' (' + main.rows.length + ')',
      cells: [
        ...shown.map((s) => (leaves[s.at] ? fmtLeaf(leaves[s.at]?.total ?? 0) : '—')),
        result === null ? '—' : fmtResult(result, look),
      ],
    },
    count: main.rows.length,
    noneFirst: noneAt.length ? labelOf(per, state, main.rows[noneAt[0]].key, main.rows[noneAt[0]].label) : null,
    leafTotals: items.map((_, k) => leaves[k]?.total ?? null),
    result,
    days: daysBetween(data.range.from, data.range.to),
  };
}
