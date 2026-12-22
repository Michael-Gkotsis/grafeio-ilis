// «Όλη η Μονάδα»: the tables of the offices joined into one.
//
// Purpose: `mergeAnswers` (rows by office, day, group or soldier), `mergeWho` (one list from the lists of the offices).
// Does NOT: read any database (main/shared/db/tableRun.ts runs each office and passes the answers here).
// Owner layer: core/tableview (pure).
// Why: every office is counted on its own state with its own settings; only the numbers are added. An office with no
//   app gives only the four numbers of the daily report, from the days it wrote.
// Covering test: test/tableview-ipc.test.ts.
import type { ISODate } from '../lib/dates';
import { defaultEnds, foldColumn, foldRows, sortRows, type Folded } from './ends';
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

/** The cells an office with no app has for `d`. */
const sumsCells = (def: TableDef, part: OfficePart, d: ISODate): CellV[] => {
  const s = part.sums?.(d);
  return def.cols.map((id) => (s && SUM_KEY[id] ? s[SUM_KEY[id]] : null));
};

const officeRows = (def: TableDef, parts: OfficePart[], ref: ISODate): TRow[] =>
  parts.map((p) => {
    const row = p.answer?.rows[0];
    return {
      key: p.id,
      label: p.name,
      kind: 'row',
      cells: row ? row.cells : sumsCells(def, p, ref),
      ...(row?.n !== undefined ? { n: row.n } : {}),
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
});

/** Person and group rows of all offices; with no group lines, each office gets its own line. */
function manyRows(def: TableDef, parts: OfficePart[]): TRow[] {
  const perOffice = def.row.by === 'person' && !def.row.under;
  return parts.flatMap((p) => {
    if (!p.answer) return [];
    const rows = p.answer.rows.map((r) => inOffice(p, r));
    const total = p.answer.ends.find((e) => e.key === 'total');
    if (!perOffice || !rows.length) return rows;
    const head: TRow = {
      key: p.id + '/g:',
      label: p.name,
      kind: 'group',
      n: rows.length,
      cells: total ? total.cells : def.cols.map(() => null),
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
    if (def.row.by === 'office') return add(rows.map((r) => r.cells[i]));
    return add(parts.map((p) => p.answer?.ends.find((e) => e.key === 'total')?.cells[i] ?? null));
  });
}

function closing(def: TableDef, cols: ColText[], parts: OfficePart[], rows: TRow[], folded: Folded): TEnd[] {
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
    return [{ key, label: folded.label(key), cells }];
  });
}

/**
 * Joins the answers of the offices. Each office answer must have been made with the «Σύνολο» line asked.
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
  const rows =
    def.row.by === 'office'
      ? officeRows(def, parts, ref)
      : def.row.by === 'day'
        ? dayRows(def, parts)
        : manyRows(def, parts);
  const at = def.sort && def.row.by === 'office' ? def.cols.indexOf(def.sort.col) : -1;
  const ages: OfficeAge[] = parts.map((p) => ({
    id: p.id,
    name: p.name,
    day: p.day,
    ...(p.noApp ? { noApp: true } : {}),
  }));
  const [duties, doers] = sumPairs(parts, '$mean');
  const today = todayOf(def, parts);
  const folded = foldRows(
    rows.filter((r) => r.kind === 'row'),
    def.row.by === 'day',
  );
  return {
    ok: true,
    ...(doers ? { mean: duties / doers } : {}),
    ...(today ? { todayNums: today } : {}),
    from,
    to,
    ref,
    rows: at >= 0 ? sortRows(rows, at, def.sort!.dir) : rows,
    ends: closing(def, cols, parts, rows, folded),
    ...(folded.endDays !== undefined ? { endDays: folded.endDays } : {}),
    ages,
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
