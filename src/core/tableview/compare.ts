// A table that compares named things: its shape, its reader and the pure rules of its lines.
//
// Purpose: `Comparison` (the optional `TableDef.cmp`), `readCompare`, `comparedDef`, `periodSpans`, `joinPeriods`,
//   `orderOffices`, `withDiff`.
// Does NOT: count anything (run.ts, rows.ts) or draw.
// Owner layer: core/tableview (pure).
// Why: a comparison is one kind of thing at a time: each thing is one line of the answer (the screen turns it into a
//   column). The definition is stored in saved views and forms, so the field is optional and additive: an older version
//   ignores it and shows the ordinary table.
// Covering test: test/tableview-compare.test.ts.
import { dayOrd, addDays, MONTHS, type ISODate } from '../lib/dates';
import type { CmpPeriod, CompareKind, Comparison } from './compareTypes';
import { fmtDay } from './fmt';
import { isOwnKey } from './ownGroups';
import { MAX_RANGE } from './period';
import type { CellV, RowSpec, TableAnswer, TableDef, TableResult, TRow, When } from './types';

export type { CmpPeriod, CompareKind, Comparison };

/** The most things of one comparison. */
export const CMP_MAX = 8;
/** The most soldiers of one comparison. */
export const CMP_MAX_MEN = 4;
/** Why a comparison of soldiers cannot be shared with another office. */
export const MEN_STAY = 'Μια σύγκριση στρατιωτών μένει στο γραφείο σου';
/** Why a table with soldiers picked by name cannot be shared. */
export const PICKED_STAY = 'Ένας πίνακας με διαλεγμένους στρατιώτες μένει στο γραφείο σου';
/** The column of the filter «Στρατιώτης»: its values are soldier ids. */
export const MAN_COL = 'f.man';

/** True when the filters name soldiers. */
export const picksMen = (def: Pick<TableDef, 'who' | 'rows'>): boolean =>
  [...(def.who ?? []), ...(def.rows ?? [])].some((g) => g.some((c) => c.f === MAN_COL));

/** Why this table cannot be shared because it names soldiers (their ids mean other men elsewhere), else ''. */
export const staysHome = (def: TableDef): string => {
  if (def.cmp?.by === 'person') return MEN_STAY;
  // an own row of a table of soldiers names them by their keys
  return picksMen(def) || (def.row.by === 'person' && def.ownRows?.length) ? PICKED_STAY : '';
};
/** The heading of the column of the difference. */
export const DIFF_HEAD = 'Διαφορά';
/** The furthest month back. */
export const BACK_MAX = 24;
/** The groups that can be compared. */
export const CMP_GROUPS = ['room', 'platoon', 'esso'] as const;

/** True when the lines of this group can be compared one with the other. */
export const canCompare = (key: string): boolean => (CMP_GROUPS as readonly string[]).includes(key) || isOwnKey(key);

/** How many things this comparison holds. */
export const cmpCount = (c: Comparison): number => (c.by === 'period' ? c.list.length : c.ids.length);
/** The most things of a comparison of this kind. */
export const cmpMax = (by: CompareKind): number => (by === 'person' ? CMP_MAX_MEN : CMP_MAX);

const NOUNS: Record<string, [string, string]> = {
  room: ['θάλαμος', 'θάλαμοι'],
  platoon: ['ουλαμός', 'ουλαμοί'],
  esso: ['σειρά ΕΣΣΟ', 'σειρές ΕΣΣΟ'],
  person: ['στρατιώτης', 'στρατιώτες'],
  office: ['γραφείο', 'γραφεία'],
  period: ['περίοδος', 'περίοδοι'],
  value: ['τιμή', 'τιμές'],
};

/**
 * «2 θάλαμοι», «3 στρατιώτες», «2 περίοδοι»: how many things the table compares.
 * @param offices - the noun of the offices below («λόχος», «λόχοι») in place of «γραφείο»
 */
export function cmpWords(def: TableDef, offices?: [string, string]): string {
  const c = def.cmp;
  if (!c) return '';
  const n = cmpCount(c);
  const key = c.by === 'group' && def.row.by === 'group' ? def.row.key : c.by;
  const nouns = key === 'office' && offices ? offices : (NOUNS[key] ?? (isOwnKey(key) ? NOUNS.value : NOUNS.period));
  return n + ' ' + nouns[n === 1 ? 0 : 1];
}

/** «ΝΙΚΑΣ Α.»: the short name of a soldier. */
export const shortName = (p: { last: string; first: string }): string =>
  p.last + (p.first ? ' ' + p.first.charAt(0) + '.' : '');

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x);
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** True for a real calendar day. */
const isDay = (x: unknown): x is ISODate => typeof x === 'string' && DAY.test(x) && addDays(x, 0) === x;

function readSpan(x: unknown): CmpPeriod | null {
  if (!isObj(x)) return null;
  if (x.k === 'back') {
    const n = x.n;
    return Number.isInteger(n) && (n as number) >= 0 && (n as number) <= BACK_MAX
      ? { k: 'back', n: n as number }
      : null;
  }
  if (x.k !== 'range' || !isDay(x.from) || !isDay(x.to)) return null;
  const days = dayOrd(x.to) - dayOrd(x.from) + 1;
  return days >= 1 && days <= MAX_RANGE ? { k: 'range', from: x.from, to: x.to } : null;
}

/** The first of each value (by `key`), at most `max`. */
function unique<T>(l: T[], max: number, key: (x: T) => string = String): T[] {
  const seen = new Set<string>();
  return l.filter((x) => !seen.has(key(x)) && !!seen.add(key(x))).slice(0, max);
}

const texts = (x: unknown): string[] =>
  Array.isArray(x)
    ? unique(
        x.filter((v): v is string => typeof v === 'string' && !!v),
        CMP_MAX,
      )
    : [];

/** The comparison of a stored definition with these rows; junk gives none. Never throws. */
export function readCompare(x: unknown, row: RowSpec): Comparison | undefined {
  if (!isObj(x)) return undefined;
  const diff = x.diff === true ? { diff: true as const } : {};
  if (x.by === 'group') {
    if (row.by !== 'group' || !canCompare(row.key)) return undefined;
    const ids = texts(x.ids);
    return ids.length ? { by: 'group', ids, ...diff } : undefined;
  }
  if (x.by === 'person') {
    if (row.by !== 'person' || !Array.isArray(x.ids)) return undefined;
    const ids = unique(
      x.ids.filter((v): v is number => Number.isInteger(v) && (v as number) > 0),
      CMP_MAX_MEN,
    );
    return ids.length ? { by: 'person', ids, ...diff } : undefined;
  }
  if (row.by !== 'office') return undefined;
  if (x.by === 'office') {
    const ids = texts(x.ids);
    return ids.length ? { by: 'office', ids, ...diff } : undefined;
  }
  if (x.by !== 'period' || !Array.isArray(x.list)) return undefined;
  const spans = x.list.flatMap((v) => readSpan(v) ?? []);
  const list = unique(spans, CMP_MAX, (p) => JSON.stringify(p));
  return list.length ? { by: 'period', list, ...diff } : undefined;
}

/**
 * The definition the engine works on: a comparison keeps its own order and has no sorting, row filter, hidden rows,
 * reference day, own rows or closing lines (they stay in the stored definition). Any other definition is returned as it is.
 */
export function comparedDef(def: TableDef): TableDef {
  if (!def.cmp) return def;
  const { sort: _sort, then: _then, rows: _rows, hide: _hide, day: _day, ownRows: _own, ...all } = def;
  const { split: _split, ...rest } = all;
  const row: RowSpec = rest.row.by === 'person' ? { by: 'person' } : rest.row;
  return { ...rest, row, ends: [] };
}

/** One period of a comparison, as days and words. */
export interface Span {
  from: ISODate;
  to: ISODate;
  /** The name: the month, or the days of a range. */
  label: string;
  /** The days under the name of a month («01/11–23/11»). */
  sub?: string;
}

const pad = (n: number) => String(n).padStart(2, '0');
/** The first day of the month `n` months before the month of `day`. */
const monthBack = (day: ISODate, n: number): ISODate => {
  const m = +day.slice(0, 4) * 12 + (+day.slice(5, 7) - 1) - n;
  return Math.floor(m / 12) + '-' + pad((m % 12) + 1) + '-01';
};
const monthLast = (first: ISODate): number => +addDays(monthBack(first, -1), -1).slice(8, 10);
const span = (from: ISODate, to: ISODate): string => fmtDay(from) + '–' + fmtDay(to);

function monthSpan(today: ISODate, n: number, cut: number | null): Span {
  const from = monthBack(today, n);
  const last = monthLast(from);
  const to = from.slice(0, 8) + pad(Math.min(cut ?? last, last));
  const year = from.slice(0, 4) === today.slice(0, 4) ? '' : ' ' + from.slice(0, 4);
  return { from, to, label: MONTHS[+from.slice(5, 7) - 1] + year, sub: span(from, to) };
}

const rangeSpan = (from: ISODate, to: ISODate, today: ISODate): Span => {
  const year = to.slice(0, 4) === today.slice(0, 4) ? '' : ' ' + to.slice(0, 4);
  return { from, to, label: span(from, to) + year };
};

/**
 * The days of each period on the day of the question (or of the paper). When this month is compared and it is not over,
 * every month is cut to the same number of days (or its own last day when it is shorter).
 */
export function periodSpans(list: CmpPeriod[], when: When): Span[] {
  const today = when.paper ?? when.today;
  const day = +today.slice(8, 10);
  const running = list.some((p) => p.k === 'back' && p.n === 0) && day < monthLast(monthBack(today, 0));
  return list.map((p) =>
    p.k === 'back' ? monthSpan(today, p.n, running ? day : null) : rangeSpan(p.from, p.to, today),
  );
}

/** The definition that asks the numbers of one period: everybody in one line, with «Σύνολο». */
export function spanDef(def: TableDef, s: Span): TableDef {
  const { cmp: _cmp, turned: _turned, ...rest } = def;
  return {
    ...rest,
    row: { by: 'office' },
    period: { k: 'range', from: s.from, to: s.to },
    ends: ['total'],
    everybody: true,
  };
}

/** The numbers of everybody of one answer of `spanDef`: «Σύνολο», else the only line. */
function everybody(a: TableAnswer, cols: number): CellV[] {
  const total = a.ends.find((e) => e.key === 'total')?.cells;
  const only = a.rows.length === 1 ? a.rows[0].cells : undefined;
  return Array.from({ length: cols }, (_, i) => total?.[i] ?? only?.[i] ?? null);
}

/** One line for each period, from the answer of each; the first error stops. */
export function joinPeriods(def: TableDef, spans: Span[], answers: TableResult[]): TableResult {
  const bad = answers.find((a) => !a.ok);
  if (bad) return bad;
  const good = answers as TableAnswer[];
  const rows = good.map(
    (a, i): TRow => ({
      key: 'c:' + i,
      label: spans[i].label,
      kind: 'row',
      ...(spans[i].sub ? { sub: spans[i].sub } : {}),
      cells: everybody(a, def.cols.length),
    }),
  );
  const uncut = [...new Set(good.flatMap((a) => a.uncut ?? []))];
  const { uncut: _uncut, mean: _mean, ratios: _ratios, shown: _shown, todayNums: _today, ...first } = good[0];
  return {
    ...first,
    from: spans.map((s) => s.from).sort()[0],
    to: spans.map((s) => s.to).sort()[spans.length - 1],
    rows,
    ends: [],
    ...(uncut.length ? { uncut } : {}),
  };
}

/** The lines of the compared offices, in their order; an office that is gone has its id and no numbers. */
export function orderOffices(def: TableDef, a: TableResult): TableResult {
  if (!a.ok || def.cmp?.by !== 'office') return a;
  const byKey = new Map(a.rows.map((r) => [r.key, r]));
  const rows = def.cmp.ids.map((id): TRow => {
    const found = byKey.get(id);
    if (!found) return { key: id, label: id, kind: 'row', cells: def.cols.map(() => null) };
    // an office with offices below is compared as its whole line, on the level of the others
    const { depth: _depth, up: _up, opens: _opens, ...row } = found;
    // two offices below may share a name: the label says whose each one is
    return { ...row, label: a.ages.find((x) => x.id === id)?.name ?? row.label };
  });
  const { shown: _shown, ...rest } = a;
  return { ...rest, rows, ends: [] };
}

const round = (v: number, dec: number) => Math.round(v * 10 ** dec) / 10 ** dec;

/**
 * Adds `diff` (second line minus first) to the answer of a comparison of two that asks for it. Only two numbers make a
 * difference; it is taken from the numbers as they are shown (`decOf` decimals of each column).
 */
export function withDiff(def: TableDef, a: TableResult, decOf: (id: string) => number): TableResult {
  if (!a.ok || !def.cmp?.diff || a.rows.length !== 2) return a;
  const [x, y] = a.rows;
  const diff = def.cols.map((id, i): CellV => {
    const from = x.cells[i];
    const to = y.cells[i];
    const dec = decOf(id);
    return typeof from === 'number' && typeof to === 'number' ? round(round(to, dec) - round(from, dec), dec) : null;
  });
  return { ...a, diff, ...(a.pct ? { pct: pctDiff(a.pct, x.key, y.key) } : {}) };
}

/** The difference of the two percentages of each column, in points, from the numbers as they are shown. */
function pctDiff(pct: NonNullable<TableAnswer['pct']>, from: string, to: string): NonNullable<TableAnswer['pct']> {
  return Object.fromEntries(
    Object.entries(pct).map(([id, p]) => {
      const x = p.rows[from]?.v;
      const y = p.rows[to]?.v;
      const diff = typeof x === 'number' && typeof y === 'number' ? round(round(y, 1) - round(x, 1), 1) : null;
      return [id, { ...p, diff }];
    }),
  );
}
