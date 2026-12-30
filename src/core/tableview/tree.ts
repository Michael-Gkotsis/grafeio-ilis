// A table of offices when some offices have offices below them: one line for each direct office with the numbers of
// everything under it, and under each line its parts.
//
// Purpose: `treeAnswers` (in place of `mergeAnswers` for «Όλη η …» and `sub:<child>`), `officesUnder` (the offices
//   behind one line), `treeSpot`.
// Does NOT: read a database: every office is asked once by the caller; a line of several offices joins their answers.
// Owner layer: core/tableview (pure).
// Why: the numbers of a line must be made like «Σύνολο» (counts add, ratios are made again from the people), and only
//   the first level may count in the closing lines, or people would count twice. With no office two or more steps down
//   the answer is that of `mergeAnswers`, byte for byte.
// Covering test: test/tableview-tree.test.ts.
import type { ISODate } from '../lib/dates';
import { officeWords } from '../org/officeWord';
import { upperKey } from '../lib/text';
import { sortKeys, sortRows } from './ends';
import { mergeAnswers, officeRows, type OfficePart } from './merge';
import { askCols } from './officeDef';
import type { ColText, RowSource, TableAnswer, TableDef, TRow } from './types';

/** The key of the line «this office alone». */
const ONLY = 'only:';
/** The key of the line of the office `id` alone. */
export const onlyKey = (id: string): string => ONLY + id;
/** The nouns a name may hold, with the article of «Μόνο …». */
const NOUNS: [string, string][] = [
  ['Φυλάκιο', 'το'],
  ['Διμοιρία', 'η'],
  ['Ουλαμός', 'ο'],
  ['Λόχος', 'ο'],
  ['Ίλη', 'η'],
  ['Πυροβολαρχία', 'η'],
  ['Μονάδα', 'η'],
  ['Τάγμα', 'το'],
  ['Μοίρα', 'η'],
  ['Επιλαρχία', 'η'],
  ['Σύνταγμα', 'το'],
  ['Ταξιαρχία', 'η'],
  ['Μεραρχία', 'η'],
];

/** «Μόνο το Τάγμα» for «501 Τάγμα»; a name with no known noun says «… (μόνο αυτό)». */
export function onlyLabel(name: string): string {
  const words = name.split(/\s+/).map(upperKey);
  const found = NOUNS.find(([noun]) => words.includes(upperKey(noun)));
  return found ? 'Μόνο ' + found[1] + ' ' + found[0] : name + ' (μόνο αυτό)';
}

/** The offices behind a line: an office with everything under it, or the office alone for «only». */
export function officesUnder(offices: readonly { id: string; up?: string }[], key: string): string[] {
  if (key.startsWith(ONLY)) return [key.slice(ONLY.length)];
  const under = (id: string): string[] => [id, ...offices.filter((o) => o.up === id).flatMap((o) => under(o.id))];
  return offices.some((o) => o.id === key) ? under(key) : [];
}

type Period = { from: ISODate; to: ISODate; ref: ISODate };

interface Work {
  def: TableDef;
  cols: ColText[];
  parts: OfficePart[];
  period: Period;
}

/** The ratios of several offices together. */
function ratiosOf(members: OfficePart[]): Record<string, [number, number]> {
  const out: Record<string, [number, number]> = {};
  for (const m of members)
    for (const [id, [n, d]] of Object.entries(m.answer?.ratios ?? {})) {
      const a = out[id] ?? [0, 0];
      out[id] = [a[0] + n, a[1] + d];
    }
  return out;
}

/** The offices of a line as one office: its cells are the «Σύνολο» of their lines. */
function joined(w: Work, head: OfficePart, members: OfficePart[]): OfficePart {
  const { rows: _rows, hide: _hide, ownRows: _own, sort: _sort, then: _then, ...rest } = w.def;
  const all = mergeAnswers({ ...rest, cols: askCols(w.def), ends: ['total'] }, w.cols, members, w.period);
  const cells = all.ends.find((e) => e.key === 'total')!.cells;
  const base = { id: head.id, name: head.name, day: head.day, plain: head.plain, office: head.office };
  if (!members.some((m) => m.answer)) {
    // offices with no app (and offices with no copy): only the numbers they sent
    const sums = (d: ISODate) => {
      const found = members.flatMap((m) => m.sums?.(d) ?? []);
      if (!found.length) return null;
      return found.reduce((a, b) => ({
        total: a.total + b.total,
        kol: a.kol + b.kol,
        apo: a.apo + b.apo,
        avail: a.avail + b.avail,
      }));
    };
    return { ...base, sums };
  }
  const n = members.reduce((t, m) => t + (m.answer?.rows[0]?.n ?? 0), 0);
  const ratios = ratiosOf(members);
  const source: RowSource = { key: 'office', label: '', cells, ratios };
  const answer: TableAnswer = {
    ok: true,
    from: all.from,
    to: all.to,
    ref: all.ref,
    rows: [{ key: 'office', label: '', kind: 'row', cells, n }],
    ends: [{ key: 'total', label: 'Σύνολο', cells }],
    ratios,
    ages: [],
    ...(all.uncut ? { uncut: all.uncut } : {}),
    sources: { rows: [source] },
  };
  return { ...base, answer };
}

/** The line of one office or of a joined one, before the filters, with the cells of the table. */
function lineOf(w: Work, part: OfficePart, key: string, label: string): TRow {
  const one = officeRows({ ...w.def, cols: askCols(w.def) }, [part], part.answer?.ref ?? w.period.ref)[0];
  return { ...one, key, label, cells: one.cells.slice(0, w.def.cols.length) };
}

interface Below {
  rows: TRow[];
  sources: RowSource[];
}

/** The lines under the office `id`: the office alone, then each office under it with its own lines. */
function below(w: Work, id: string, depth: number): Below {
  const subs = w.parts.filter((p) => p.up === id);
  const own = w.parts.find((p) => p.id === id)!;
  const made = (part: OfficePart, key: string, label: string, up: string): [TRow, RowSource] => {
    const row: TRow = { ...lineOf(w, part, key, label), depth, up };
    const ratios = part.answer?.ratios;
    return [row, { key, label, cells: row.cells, up, ...(ratios ? { ratios } : {}) }];
  };
  const alone = made(own, ONLY + id, onlyLabel(own.plain ?? own.name), id);
  const lines = subs.map((p) => {
    const members = officesUnder(w.parts, p.id).map((x) => w.parts.find((q) => q.id === x)!);
    const has = members.length > 1;
    const [row, source] = made(has ? joined(w, p, members) : p, p.id, p.plain ?? p.name, id);
    return { row: has ? { ...row, opens: true as const } : row, source, has };
  });
  const order = sortRows(
    lines.map((l) => l.row),
    sortKeys(w.def),
  );
  const rest = order.map((row) => {
    const l = lines.find((x) => x.row === row)!;
    const under = l.has ? below(w, row.key, depth + 1) : { rows: [], sources: [] };
    return { rows: [row, ...under.rows], sources: [l.source, ...under.sources] };
  });
  return {
    rows: [alone[0], ...rest.flatMap((x) => x.rows)],
    sources: [alone[1], ...rest.flatMap((x) => x.sources)],
  };
}

/** The noun of the first-level lines: that of the common level of the offices below, else «γραφείο». */
export function nounOf(heads: OfficePart[]): [string, string] {
  const lines = heads.filter((p) => !p.self && !p.id.startsWith(ONLY) && p.office);
  const w = officeWords(
    lines.map((p) => p.office!),
    lines.flatMap((p) => (p.kind ? [p.kind] : [])),
  );
  return [w.one, w.many];
}

/**
 * `mergeAnswers` for offices that may have offices below them.
 * @param rooted - the first office of `parts` is the chosen one: its lines are the first level («Μόνο …» and then its
 *   offices). False for a comparison, where the chosen office is one line.
 */
export function treeAnswers(
  def: TableDef,
  cols: ColText[],
  parts: OfficePart[],
  period: Period,
  rooted = false,
): TableAnswer {
  const ids = new Set(parts.map((p) => p.id));
  if (def.row.by !== 'office' || !parts.some((p) => p.up && ids.has(p.up)))
    return mergeAnswers(def, cols, parts, period);
  const root = rooted ? parts[0] : null;
  const all = !root
    ? parts
    : parts.map((p) => {
        if (p === root) return { ...p, id: ONLY + p.id, plain: onlyLabel(p.plain ?? p.name) };
        return p.up === root.id ? { ...p, up: undefined } : p;
      });
  const w: Work = { def, cols, parts: all, period };
  const heads = all
    .filter((p) => !p.up || !ids.has(p.up))
    .map((p) => {
      const members = officesUnder(all, p.id.startsWith(ONLY) ? p.id.slice(ONLY.length) : p.id);
      if (p.id.startsWith(ONLY) || members.length < 2) return p;
      return joined(
        w,
        p,
        members.map((x) => all.find((q) => q.id === x)!),
      );
    });
  const top = mergeAnswers(
    def,
    cols,
    heads.map((p) => ({ ...p, name: p.plain ?? p.name })),
    period,
  );
  const extra: RowSource[] = [];
  const rows = top.rows.flatMap((row): TRow[] => {
    if (row.key.startsWith(ONLY) || !all.some((p) => p.up === row.key)) return [row];
    const under = below(w, row.key, 1);
    extra.push(...under.sources);
    return [{ ...row, opens: true }, ...under.rows];
  });
  const ages = parts.map((p) => ({ id: p.id, name: p.name, day: p.day, ...(p.noApp ? { noApp: true as const } : {}) }));
  return {
    ...top,
    rows,
    ages,
    officeWords: nounOf(heads),
    ...(top.sources ? { sources: { ...top.sources, rows: [...top.sources.rows, ...extra] } } : {}),
  };
}
