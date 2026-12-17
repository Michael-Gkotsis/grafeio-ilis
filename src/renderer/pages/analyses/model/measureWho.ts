// The card «Ποιοι είναι» of the page of ONE measure: the people behind the number, with the reason and the value of each.
//
// Purpose: pure `whoData(def, answers, state)` makes the lines (rank, name, the reason(s) the person is in, the value of
//   the person) and the words of the two optional columns; `WHO_FIRST` is the number of lines shown before «Δείξε όλους».
// Does NOT: ask the worker (the answers `main`, `why` and `who` come from `pageJobs`) or draw (ui/MeasureWho.tsx).
// Owner layer: renderer/pages/analyses. Why: the people of a measure show on EVERY page that has people, also when the
//   measure has no «Γιατί» field (Michael 17/12). A reason comes from the answer split by `why` (else the first split):
//   per 'day' the groups are the columns of the row of the last day, per 'period' they are the rows. The value of a person
//   exists only for a sum (e.g. days of leave): one more answer split by the hidden group `$who`.
// Covering test: test/analyses-measure-who.test.ts.
import type { MeasureDef } from '../../../../core/analytics/defs';
import { SOURCES, fieldIn } from '../../../../core/analytics/sources';
import type { Table } from '../../../../core/analytics/types';
import type { AppState } from '../../../../shared/domain';
import { fmtNum } from '../../../shared/ui/charts';
import { hkaiMeasureOf, hkaiPeople } from '../../../../core/analytics/hkaiPeople';
import { dmy } from '../../../../core/lib/dates';
import type { Answers } from './measureAsk';
import { handText } from './tilePress';
import { WHOLE_ROW, whoKeysOf, whoRows } from './view';

/** The lines shown before «Δείξε όλους (n)». */
export const WHO_FIRST = 25;

/** One person of the card. */
export interface WhoLine {
  key: string;
  rank: string;
  name: string;
  /** The group(s) he is in, joined with «, »; '' when the measure has no reason. */
  reason: string;
  /** The number of the person; null when the measure has none for him. */
  value: number | null;
  /** The number as the screen writes it; '' when there is none. */
  valueText: string;
}
/** What the card draws. */
export interface WhoData {
  lines: WhoLine[];
  /** The heading of the reason column; null = no such column. */
  reasonHead: string | null;
  /** The heading of the value column; null = no such column. */
  valueHead: string | null;
  /** Lines under the table (the day of a ΗΚΑΙ number, the cells written by hand); none = nothing. */
  notes?: string[];
}

const labelOf = (def: MeasureDef, key: string): string => fieldIn(SOURCES[def.base.source], key)?.label ?? key;

/** The groups of a table with the people of each: per 'day' the columns of the last row, per 'period' the rows. */
function groupsWith(def: MeasureDef, t: Table): { label: string; keys: string[] }[] {
  if (def.per === 'day') {
    const i = t.rows.length - 1;
    return t.cols.map((c, j) => ({ label: c.label, keys: whoKeysOf(t, { i, j }) }));
  }
  return t.rows.map((r, i) => ({ label: r.label, keys: whoKeysOf(t, { i, j: WHOLE_ROW }) }));
}
/** The number of each person from the answer split by `$who` (per 'day' the last row, per 'period' the rows). */
function valuesOf(def: MeasureDef, t: Table): Map<string, number> {
  if (def.per === 'day') {
    const i = t.rows.length - 1;
    return new Map(i < 0 ? [] : t.cols.map((c, j) => [c.key, t.cells[i][j]] as [string, number]));
  }
  return new Map(t.rows.map((r, i) => [r.key, t.rowTotals[i]] as [string, number]));
}

/** The people of the main answer; null while it is not answered or when no person stands behind the number. */
export function whoData(
  def: MeasureDef,
  a: Answers,
  s: Pick<AppState, 'people' | 'gone' | 'cadreList'>,
): WhoData | null {
  const main = a.main;
  if (!main) return null;
  const at = def.per === 'day' ? main.rows.length - 1 : 0;
  const keys = at < 0 ? [] : whoKeysOf(main, { i: at, j: WHOLE_ROW });
  if (keys.length === 0) return null;
  const reasonKey = def.partOf ? undefined : (def.why ?? def.splits?.[0]);
  const reasons = new Map<string, string[]>();
  for (const g of a.why && reasonKey ? groupsWith(def, a.why) : [])
    for (const k of g.keys) reasons.set(k, [...(reasons.get(k) ?? []), g.label]);
  const values = a.who && def.base.measure?.kind === 'sum' ? valuesOf(def, a.who) : null;
  const lines = whoRows(s, keys)
    .map((p): WhoLine => {
      const v = values?.get(p.key) ?? null;
      return {
        ...p,
        reason: (reasons.get(p.key) ?? []).join(', '),
        value: v,
        valueText: v == null ? '' : fmtNum(v),
      };
    })
    // biggest value first, then the name order of `whoRows` (a stable sort keeps it)
    .sort((x, y) => (y.value ?? 0) - (x.value ?? 0));
  const field = def.base.measure?.kind === 'sum' ? def.base.measure.field : '';
  return {
    lines,
    reasonHead: reasonKey && a.why ? labelOf(def, reasonKey) : null,
    valueHead: values && a.who ? labelOf(def, field) : null,
  };
}

/**
 * The people of a ΗΚΑΙ number (Δύναμη, Διαθέσιμοι, Κωλυόμενοι, Απόντες) on `day`, from the classification of the ΗΚΑΙ, the
 * same as the press of its tile: the worker answer of these numbers has no person behind it. Null for any other measure
 * and when nobody is in the number.
 * @see test/analyses-measure-who.test.ts
 */
export function hkaiWho(def: MeasureDef, s: AppState, day: string): WhoData | null {
  const m = hkaiMeasureOf(def.id);
  if (!m) return null;
  const r = hkaiPeople(s, day, m);
  const reason = new Map(r.groups.flatMap((g) => g.keys.map((k) => [k, g.label] as [string, string])));
  const lines = whoRows(
    s,
    r.groups.flatMap((g) => g.keys),
  ).map((p): WhoLine => ({ ...p, reason: reason.get(p.key) ?? '', value: null, valueText: '' }));
  if (lines.length === 0) return null;
  const hand = handText(r.hand);
  return {
    lines,
    reasonHead: 'Στην ΗΚΑΙ',
    valueHead: null,
    notes: ['Στις ' + dmy(day) + ', όπως τους μετρά η ΗΚΑΙ.', ...(hand ? [hand] : [])],
  };
}
