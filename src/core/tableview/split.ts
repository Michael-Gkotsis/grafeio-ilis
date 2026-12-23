// One column of a table given also for each step of the period (`TableDef.split`).
//
// Purpose: `splitPlan` = what to ask the engine for the steps and how to make `answer.split` from it; `joinBuckets` =
//   the steps of «Όλη η Μονάδα».
// Does NOT: count (stepColumns.ts counts, tree.ts joins the offices).
// Owner layer: core/tableview (pure).
// Why: an own column is its formula on each step, so the steps carry the columns of the formula and are finished by the
//   same plan as the whole table.
// Covering test: test/tableview-time-split.test.ts.
import { defaultEnds } from './ends';
import type { OfficePart, SumsDay } from './merge';
import { onlyKey, treeAnswers } from './tree';
import { checkedPlan } from './own/checked';
import { isOwnId } from './own/types';
import { combineDays, roundMean } from './overDays';
import { periodOf, type Period } from './period';
import { bucketDays, bucketsOf, type Bucket } from './time';
import { fitsRow } from './things/catalogue';
import type { AppState } from '../model/state';
import type {
  CellV,
  ColText,
  SplitAnswer,
  SplitHead,
  TableAnswer,
  TableDef,
  TableError,
  TableResult,
  When,
} from './types';

/** The most steps of a split. */
export const MAX_BUCKETS = 62;

export interface SplitPlan {
  ok: true;
  /** The table to ask, with `per` when there is a split. */
  base: TableDef;
  finish: (r: TableResult) => TableResult;
}

const fail = (error: string): TableError => ({ ok: false, error });
const same = (base: TableDef): SplitPlan => ({ ok: true, base, finish: (r) => r });

/** Cadre members and the groups of other things can be split; a single record of the others cannot. */
export const thingSplits = (row: TableDef['row']): boolean => row.by !== 'thing' || row.of === 'cadre' || !!row.fold;

/** Does the column count something that changes with the days? */
export const countsOverTime = (t: ColText, row: TableDef['row']): boolean =>
  row.by === 'thing' ? !!t.steps : !(t.shape === 'fact' || t.val === 'text' || t.date);

/** Why the columns of the formula of `col` cannot be given step by step, or ''. */
function termsWhy(cols: string[], texts: ColText[], def: TableDef, name: string): string {
  const bad = cols
    .map((id) => texts.find((t) => t.id === id))
    .find((t) => t && (!countsOverTime(t, def.row) || !fitsRow(t, def.row)));
  if (!bad) return '';
  const own = bad.name === name ? '' : ' (η «' + bad.name + '»)';
  return !fitsRow(bad, def.row)
    ? 'Η στήλη «' + name + '»' + own + ' δεν μπαίνει σε αυτές τις γραμμές'
    : 'Η στήλη «' + name + '»' + own + ' δεν μετράει κάτι με τον χρόνο, οπότε δεν χωρίζεται';
}

const heads = (buckets: Bucket[], today: string, holds: boolean): SplitHead[] =>
  buckets.map((b) => ({
    ...b,
    ...(holds && b.from <= today && today <= b.to ? { tag: 'today' as const } : {}),
    ...(holds && b.from > today ? { future: true as const } : {}),
  }));

/** The duties written for a whole month (or before the app) have no day, so they are in no step. */
const DUTY_COLS = /^(pd\.(duty|hol|week|diff|per)|ps:)/;
const HAND_NOTE =
  'Οι υπηρεσίες χωρίς ημερομηνία (με το χέρι για έναν μήνα, ή προηγούμενες) δεν ανήκουν σε κάποιο διάστημα, οπότε το άθροισμα μπορεί να βγαίνει πιο μικρό από το σύνολο.';
const BOTH_NOTE =
  'Κάτι που κρατάει πολλές μέρες μετράει σε κάθε διάστημα που πιάνει, οπότε το άθροισμα μπορεί να βγαίνει πιο μεγάλο από το σύνολο.';

function noteOf(a: TableAnswer, at: number, col: ColText | undefined, parts: SplitAnswer['rows']): string {
  if (col?.shape !== 'period' || col.total !== 'count') return '';
  const off = a.rows.filter((r) => {
    const whole = r.cells[at];
    const sum = (parts[r.key] ?? []).reduce<number>((n, v) => n + (typeof v === 'number' ? v : 0), 0);
    return typeof whole === 'number' && Math.abs(sum - whole) > 1e-9;
  });
  if (!off.length) return '';
  return DUTY_COLS.test(col.id) ? HAND_NOTE : BOTH_NOTE;
}

interface Splitting {
  def: TableDef;
  col: string;
  text: ColText | undefined;
  buckets: Bucket[];
  steps: SplitAnswer['heads'];
  /** The cells of the column are means over days. */
  means: boolean;
  finishStep: (r: TableResult) => TableResult;
}

/** `answer.split` from the tables of the steps. */
function answerWith(w: Splitting, a: TableAnswer): TableAnswer {
  const { buckets = [], ...rest } = a;
  const done = buckets.map((b) => w.finishStep(b) as TableAnswer);
  const at = w.def.cols.indexOf(w.col);
  const show = (v: CellV | undefined): CellV => (w.means ? roundMean(v ?? null) : (v ?? null));
  const byKey = done.map((d) => new Map(d.rows.map((r) => [r.key, r.cells[0]])));
  const rows = Object.fromEntries(a.rows.map((r) => [r.key, byKey.map((m) => show(m.get(r.key)))]));
  const ends = Object.fromEntries(
    a.ends.map((e) => [e.key, done.map((d) => show(d.ends.find((x) => x.key === e.key)?.cells[0]))]),
  );
  const own = a.ownRows?.map((r) => [r.id, done.map((d) => show(d.ownRows?.find((x) => x.id === r.id)?.cells[0]))]);
  const split: SplitAnswer = {
    col: w.col,
    heads: w.steps,
    rows,
    ends,
    ...(own ? { own: Object.fromEntries(own) } : {}),
  };
  const round = (cells: CellV[]) => (w.means ? cells.map((v, i) => (i === at ? roundMean(v) : v)) : cells);
  const note = noteOf(a, at, w.text, rows);
  return {
    ...rest,
    rows: a.rows.map((r) => ({ ...r, cells: round(r.cells) })),
    ends: a.ends.map((e) => ({ ...e, cells: round(e.cells) })),
    ...(a.ownRows ? { ownRows: a.ownRows.map((r) => ({ ...r, cells: round(r.cells) })) } : {}),
    split,
    ...(w.means ? { averaged: [...(a.averaged ?? []), w.col] } : {}),
    ...(note ? { note } : {}),
  };
}

/**
 * @param def - the table as asked
 * @param base - the table that gives its columns (after the own columns)
 * @param texts - the columns of the office that asks
 * @param all - «Όλη η Μονάδα»
 */
export function splitPlan(
  s: AppState,
  def: TableDef,
  base: TableDef,
  texts: () => ColText[],
  when: When,
  all = false,
): SplitPlan | TableError {
  const split = def.split;
  if (!split || !def.cols.includes(split.col) || def.cmp) return same(base);
  if (def.row.by === 'day')
    return fail('Ο χρόνος είναι ήδη στις γραμμές: άλλαξε τις γραμμές για να τον βάλεις σε στήλες');
  if (!thingSplits(def.row)) return fail('Σε αυτές τις γραμμές ο χρόνος δεν μπαίνει σε στήλες');
  const period = periodOf(s, def, when);
  if (!period.ok) return same(base);
  const list = texts();
  // the steps stay numbers: a percentage is of the whole period only
  const { split: _split, sort: _sort, then: _then, bars: _bars, pct: _pct, ...alone } = def;
  const one = checkedPlan({ ...alone, cols: [split.col] }, texts, all);
  if (!one.ok) return one;
  const name =
    def.own?.find((c) => c.id === split.col)?.name ?? list.find((t) => t.id === split.col)?.name ?? split.col;
  const why = termsWhy(one.base.cols, list, def, name);
  if (why) return fail(why);
  const buckets = bucketsOf(period.from, period.to, split.step);
  if (buckets.length > MAX_BUCKETS)
    return fail('Πάρα πολλές στήλες (' + buckets.length + '): διάλεξε πιο μεγάλο βήμα, ως ' + MAX_BUCKETS);
  return planned(one, split, buckets, list, period, def, base, when);
}

function planned(
  one: { base: TableDef; finish: (r: TableResult) => TableResult },
  split: NonNullable<TableDef['split']>,
  buckets: Bucket[],
  list: ColText[],
  period: Period,
  def: TableDef,
  base: TableDef,
  when: When,
): SplitPlan {
  const today = when.paper ?? when.today;
  const holds = period.from <= today && today <= period.to;
  const day = (id: string) => list.find((t) => t.id === id)?.shape === 'day';
  // the number at the left of a day column is the number of the whole period, by the rule of its days
  const fold = one.base.cols.filter((id) => day(id) && (id === split.col || !def.cols.includes(id)));
  const text = isOwnId(split.col) ? undefined : list.find((t) => t.id === split.col);
  const w: Splitting = {
    def,
    col: split.col,
    text,
    buckets,
    steps: heads(buckets, today, holds),
    means: text?.shape === 'day' && text.overDays === 'mean' && period.from < period.to,
    finishStep: one.finish,
  };
  // the split is done here: a table that is asked again (an office of «Όλη η Μονάδα») only counts the steps
  const { split: _asked, ...engine } = base;
  return {
    ok: true,
    base: { ...engine, per: { step: split.step, cols: one.base.cols, ends: defaultEnds(one.base), fold } },
    finish: (r) => (r.ok && r.buckets ? answerWith(w, r) : r),
  };
}

/** The mean of the numbers an office with no app sent for some days. */
function meanSums(sums: (d: string) => SumsDay | null, days: string[]): () => SumsDay | null {
  const got = days.flatMap((d) => sums(d) ?? []);
  const mean = (k: keyof SumsDay) =>
    combineDays(
      got.map((x) => x[k]),
      'mean',
    ) as number;
  const out = got.length ? { total: mean('total'), kol: mean('kol'), apo: mean('apo'), avail: mean('avail') } : null;
  return () => out;
}

/** The offices with no app give the mean of their days in place of one day. */
export function sumsOver(parts: OfficePart[], from: string, to: string, when: When): OfficePart[] {
  const today = when.paper ?? when.today;
  const days = bucketDays({ from, to }, today, from <= today && today <= to);
  return parts.map((p) => (p.sums ? { ...p, sums: meanSums(p.sums, days) } : p));
}

/**
 * The steps of «Όλη η Μονάδα»: the tables of the offices joined, one step at a time.
 * @param def - the table that was asked of the offices (it has `per`)
 * @param joined - the joined table of the whole period
 * @param rooted - as in `treeAnswers`
 */
export function joinBuckets(
  def: TableDef,
  cols: ColText[],
  parts: OfficePart[],
  joined: TableAnswer,
  period: { from: string; to: string },
  when: When,
  rooted = false,
): TableAnswer[] {
  const per = def.per!;
  const { per: _per, split: _split, sort: _sort, then: _then, rows: _rows, hide: _hide, ...rest } = def;
  const asked: TableDef = { ...rest, cols: per.cols, ends: per.ends };
  const kept = new Set(joined.rows.map((r) => r.key));
  // an office that is hidden or filtered out of the lines also leaves their «Σύνολο»
  const gone = parts.flatMap((p) => [p.id, onlyKey(p.id)]).filter((key) => !kept.has(key));
  const lines: TableDef = def.row.by === 'office' ? { ...asked, hide: gone } : asked;
  return bucketsOf(period.from, period.to, per.step).map((b, i) =>
    treeAnswers(
      lines,
      cols,
      sumsOver(parts, b.from, b.to, when).map((p) => ({ ...p, answer: p.answer?.buckets?.[i] })),
      { from: b.from, to: b.to, ref: b.to },
      rooted,
    ),
  );
}
