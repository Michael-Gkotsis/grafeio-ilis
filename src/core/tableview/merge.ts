// «Όλη η Μονάδα»: the tables of the offices joined into one.
//
// Purpose: `mergeAnswers` (rows by office, day, group or soldier), `mergeWho` (one list from the lists of the offices).
// Does NOT: read any database (main/shared/db/tableRun.ts runs each office and passes the answers here).
// Owner layer: core/tableview (pure).
// Why: every office is counted on its own state with its own settings; only the numbers are added. An office with no
//   app gives only the four numbers of the daily report, from the days it wrote.
// Covering test: test/tableview-ipc.test.ts.
import type { UnitKind } from '../model/settings';
import type { ISODate } from '../lib/dates';
import type { Tiered } from '../org/tiers';
import { defaultEnds, foldColumn, foldRows, sortKeys, sortRows, totalOf, type Folded } from './ends';
import { narrows, passesRow } from './filter';
import { askCols } from './officeDef';
import { joinedSources } from './ownrow/sources';
import { thingCount } from './things/catalogue';
import type { CellV, ColText, OfficeAge, TableAnswer, TableDef, TEnd, TRow, WhoAnswer } from './types';

/** The four numbers an office with no app sends for a day. */
export interface SumsDay {
  total: number;
  kol: number;
  apo: number;
  avail: number;
}
/** One office: its answer, or only its sums. */
export interface OfficePart {
  id: string;
  name: string;
  day: ISODate | null;
  noApp?: boolean;
  answer?: TableAnswer;
  sums?: (d: ISODate) => SumsDay | null;
  /** The office this one sends its packages to, when it is two or more steps down (tree.ts). */
  up?: string;
  /** The name without «(office above)», for its own line in a tree of offices. */
  plain?: string;
  /** The level of the office, for the noun of the lines. */
  office?: Tiered;
  /** The unit kind of its copy, for the noun of the lines (a squadron is «ίλη»). */
  kind?: UnitKind;
  /** The own office: a line of the total, not an office below. */
  self?: boolean;
}

/** The line of the list of an office with no app. */
export const NO_APP_NOTE = 'Το γραφείο στέλνει μόνο νούμερα';

const SUM_KEY: Record<string, keyof SumsDay> = {
  'hk.total': 'total',
  'hk.kol': 'kol',
  'hk.apo': 'apo',
  'hk.avail': 'avail',
};

const add = (l: CellV[]): CellV => {
  const n = l.filter((v): v is number => typeof v === 'number');
  return n.length ? n.reduce((a, b) => a + b, 0) : null;
};

/** The cells an office with no app has for `d`; none while `who` is set (it has no soldiers). */
const sumsCells = (def: TableDef, part: OfficePart, d: ISODate): CellV[] => {
  const s = def.who ? null : part.sums?.(d);
  return def.cols.map((id) => (s && SUM_KEY[id] ? s[SUM_KEY[id]] : null));
};

/** One line for each office, before the filters. */
export const officeRows = (def: TableDef, parts: OfficePart[], ref: ISODate): TRow[] =>
  parts.map((p) => {
    const row = p.answer?.rows[0];
    return {
      key: p.id,
      label: p.name,
      kind: 'row',
      cells: row ? row.cells : sumsCells(def, p, ref),
      ...(row?.n !== undefined ? { n: row.n } : {}),
      ...(p.self ? { self: true as const } : {}),
    };
  });

/** Day by day; a day has no duties yet only when every office that has the day says so. */
function dayRows(def: TableDef, parts: OfficePart[]): TRow[] {
  const days = new Map<string, TRow>();
  for (const p of parts) for (const r of p.answer?.rows || []) if (!days.has(r.key)) days.set(r.key, r);
  return [...days.values()]
    .sort((a, b) => a.key.localeCompare(b.key))
    .map(({ unplanned: _u, ...base }) => {
      const has = parts.flatMap((p) => p.answer?.rows.find((r) => r.key === base.key) ?? []);
      const all = parts.map((p) =>
        p.answer ? p.answer.rows.find((r) => r.key === base.key)?.cells : sumsCells(def, p, base.key),
      );
      return {
        ...base,
        ...(has.every((r) => r.unplanned) ? { unplanned: true as const } : {}),
        cells: def.cols.map((_, i) => add(all.map((c) => c?.[i] ?? null))),
      };
    });
}

const inOffice = (p: OfficePart, r: TRow): TRow => ({
  ...r,
  key: p.id + '/' + r.key,
  label: r.kind === 'group' || (r.key.startsWith('g:') && r.kind === 'row') ? p.name + ' · ' + r.label : r.label,
  pid: undefined,
  cid: undefined,
});

/** Person and group rows of all offices; with no group lines, each office gets its own line. */
function manyRows(def: TableDef, parts: OfficePart[]): TRow[] {
  const perOffice = (def.row.by === 'person' || def.row.by === 'thing') && !def.row.under;
  return parts.flatMap((p) => {
    if (!p.answer) return [];
    const rows = p.answer.rows.map((r) => inOffice(p, r));
    const count = rows.filter((r) => r.kind === 'row').length;
    const total = p.answer.ends.find((e) => e.key === 'total');
    if (!perOffice || !rows.length) return rows;
    const of = p.answer.shown?.of;
    const head: TRow = {
      key: p.id + '/g:',
      label: p.name,
      kind: 'group',
      n: count,
      cells: total ? total.cells : def.cols.map(() => null),
      ...(of !== undefined && of !== count ? { of } : {}),
    };
    return [head, ...rows];
  });
}

const sumPairs = (parts: OfficePart[], id: string): [number, number] =>
  parts.reduce<[number, number]>(
    (a, p) => {
      const r = p.answer?.ratios?.[id];
      return r ? [a[0] + r[0], a[1] + r[1]] : a;
    },
    [0, 0],
  );

/** Today's numbers of all offices; none when one of them cannot say them (no app, or no copy). */
function todayOf(def: TableDef, parts: OfficePart[]): TableAnswer['todayNums'] {
  const list = parts.map((p) => p.answer?.todayNums);
  if (def.row.by !== 'day' || !list.length || list.some((n) => !n)) return undefined;
  return list.reduce((a, b) => ({
    total: a!.total + b!.total,
    present: a!.present + b!.present,
    away: a!.away + b!.away,
    free: a!.free + b!.free,
  }));
}

/** The «Σύνολο» of the offices: counts are added, ratios are made again from the totals. */
function totalCells(def: TableDef, cols: ColText[], parts: OfficePart[], rows: TRow[]): CellV[] {
  return def.cols.map((id, i) => {
    const col = cols.find((c) => c.id === id);
    if (col?.total === 'ratio') {
      const [n, d] = sumPairs(parts, id);
      return d ? n / d : null;
    }
    if (col?.total !== 'count') return null;
    const totals = () => add(parts.map((p) => p.answer?.ends.find((e) => e.key === 'total')?.cells[i] ?? null));
    if (def.row.by !== 'office') return totals();
    // a column of groups has no number in the line of an office: its «Σύνολο» is the sum of the totals of the offices
    return add(rows.map((r) => r.cells[i])) ?? (def.everybody ? totals() : null);
  });
}

function closing(def: TableDef, cols: ColText[], parts: OfficePart[], rows: TRow[], folded: Folded): TEnd[] {
  const men = rows.filter((r) => r.kind === 'row').length;
  // «Μόνο οι ομάδες»: the lines are groups, so the records are counted inside them
  const records = def.row.by === 'thing' && def.row.fold ? rows.reduce((n, r) => n + (r.n ?? 0), 0) : men;
  return defaultEnds(def).flatMap((key): TEnd[] => {
    if (key === 'total' && def.row.by === 'day') return [];
    const cells =
      key === 'total'
        ? totalCells(def, cols, parts, rows)
        : def.cols.map((_, i) =>
            foldColumn(
              folded.rows.map((r) => r.cells[i]),
              key,
            ),
          );
    const label =
      key === 'total' && narrows(def) && def.row.by === 'person'
        ? totalOf(men)
        : key === 'total' && def.row.by === 'thing'
          ? 'Σύνολο ' + thingCount(def.row.of, records)
          : folded.label(key);
    return [{ key, label, cells }];
  });
}

/** The lines of the offices as one list, before `rows` and `hide` of days and offices. */
const joinRows = (def: TableDef, parts: OfficePart[], ref: ISODate): TRow[] =>
  def.row.by === 'office'
    ? officeRows(def, parts, ref)
    : def.row.by === 'day'
      ? dayRows(def, parts)
      : manyRows(def, parts);

interface Judged {
  rows: TRow[];
  hidden: number;
}
/** `rows` and `hide` on the joined lines of days and offices (the offices judged their own groups and soldiers). */
function judge(def: TableDef, all: TRow[]): Judged {
  if (def.row.by !== 'day' && def.row.by !== 'office') return { rows: all, hidden: 0 };
  const ids = askCols(def);
  const passed = all.filter((r) => passesRow(r.cells, def.rows, ids));
  const rows = passed.filter((r) => !def.hide?.includes(r.key));
  const cut = (r: TRow) => (ids.length === def.cols.length ? r : { ...r, cells: r.cells.slice(0, def.cols.length) });
  return { rows: rows.map(cut), hidden: passed.length - rows.length };
}

/** Days and offices are counted on the joined lines; groups and soldiers are the sum of the offices. */
function shownOf(def: TableDef, parts: OfficePart[], all: TRow[], judged: Judged): TableAnswer['shown'] {
  if (!narrows(def)) return undefined;
  if (def.row.by === 'day' || def.row.by === 'office')
    return { n: judged.rows.length, of: all.length, hidden: judged.hidden };
  return parts.reduce(
    (a, p) => {
      const x = p.answer?.shown;
      return x ? { n: a.n + x.n, of: a.of + x.of, hidden: a.hidden + x.hidden } : a;
    },
    { n: 0, of: 0, hidden: 0 },
  );
}

/** What became of the line of the own office in a table of offices, so it is not counted as an office below. */
function ownMark(def: TableDef, parts: OfficePart[], all: TRow[], rows: TRow[]): Pick<TableAnswer, 'self'> {
  const id = def.row.by === 'office' ? parts.find((p) => p.self)?.id : undefined;
  const line = id && all.find((r) => r.key === id);
  if (!line) return {};
  if (rows.some((r) => r.key === id)) return { self: 'shown' };
  const byHand = def.hide?.includes(id) && passesRow(line.cells, def.rows, askCols(def));
  return { self: byHand ? 'hidden' : 'filtered' };
}

/** The mean of the whole unit (all offices) and today's numbers. */
function meanAndToday(def: TableDef, parts: OfficePart[]): Pick<TableAnswer, 'mean' | 'todayNums'> {
  const [duties, doers] = sumPairs(parts, '$mean');
  const wanted = def.cols.includes('pd.diff') || def.cols.includes('pd.duty');
  const today = todayOf(def, parts);
  return { ...(doers && wanted ? { mean: duties / doers } : {}), ...(today ? { todayNums: today } : {}) };
}

/**
 * Joins the answers of the offices. Each office answer must have been made with `officeDef` and the «Σύνολο» line.
 * @param period - the period when no office has an answer
 */
export function mergeAnswers(
  def: TableDef,
  cols: ColText[],
  parts: OfficePart[],
  period: { from: ISODate; to: ISODate; ref: ISODate },
): TableAnswer {
  const first = parts.find((p) => p.answer)?.answer;
  const froms = parts.flatMap((p) => (p.answer ? [p.answer.from] : []));
  const from = froms.length ? [...froms].sort()[0] : period.from;
  const to = first?.to ?? period.to;
  const ref = first?.ref ?? period.ref;
  const all = joinRows({ ...def, cols: askCols(def) }, parts, ref);
  const judged = judge(def, all);
  const rows = def.row.by === 'office' ? sortRows(judged.rows, sortKeys(def)) : judged.rows;
  // a hidden office leaves «Σύνολο»
  const counted = def.row.by === 'office' ? parts.filter((p) => rows.some((r) => r.key === p.id)) : parts;
  const ages: OfficeAge[] = parts.map((p) => ({
    id: p.id,
    name: p.name,
    day: p.day,
    ...(p.noApp ? { noApp: true } : {}),
  }));
  const folded = foldRows(
    rows.filter((r) => r.kind === 'row'),
    def.row.by === 'day',
    all.filter((r) => r.kind === 'row'),
  );
  const shown = shownOf(def, parts, all, judged);
  const uncut = [...new Set(parts.flatMap((p) => p.answer?.uncut ?? []))].filter((id) => def.cols.includes(id));
  return {
    ok: true,
    ...meanAndToday(def, parts),
    from,
    to,
    ref,
    rows,
    ends: closing(def, cols, counted, rows, folded),
    ...(folded.endDays !== undefined ? { endDays: folded.endDays } : {}),
    ages,
    ...(shown ? { shown } : {}),
    ...ownMark(def, parts, all, rows),
    ...(uncut.length ? { uncut } : {}),
    ...(def.ownRows ? { sources: joinedSources(def, parts, all) } : {}),
  };
}

/** One list from the lists of the offices: the office is the first column after the name. */
export function mergeWho(parts: { name: string; who: WhoAnswer }[]): WhoAnswer | null {
  if (!parts.length) return null;
  const head = parts[0].who;
  const notes = parts.flatMap((p) => (p.who.note ? [p.name + ': ' + p.who.note] : []));
  return {
    ok: true,
    title: head.title,
    heads: [head.heads[0], 'Γραφείο', ...head.heads.slice(1)],
    rows: parts.flatMap((p) => p.who.rows.map((r) => ({ name: r.name, cells: [p.name, ...r.cells] }))),
    n: parts.reduce((t, p) => t + p.who.n, 0),
    ...(notes.length ? { note: notes.join(' · ') } : {}),
  };
}
