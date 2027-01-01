// A table of «Αναλύσεις» as plain text for a paper of Έντυπα.
//
// Purpose: `paperGrid(state, def, when)` = the heads, rows, group lines and closing lines of `runTable` as texts, in the
//   order of the Excel of the page.
// Does NOT: write an Excel (main/reports.ts, through core/reports/anaResolve.ts) or draw.
// Owner layer: core/tableview (pure). Why: the paper must say what the screen says; the test compares the two texts.
// Covering test: test/tableview-paper.test.ts.
import type { AnaGrid } from '../analytics/anaGrid';
import { NOBODY } from '../analytics/anaGrid';
import { dow } from '../lib/dates';
import type { AppState } from '../model/state';
import { thingCol, thingCount, THINGS } from './things/catalogue';
import { colById } from './catalogue';
import { withoutCols } from './fitDef';
import { DIFF_HEAD } from './compare';
import { diffText, endDec, fmtCell, fmtDay } from './fmt';
import { ownError, ownText } from './own/fit';
import { rowCellText } from './ownrow/words';
import { spread } from './paperTime';
import { withPctText } from './percent/paper';
import { pctHead } from './percent/words';
import { runTable, textsOf } from './run';
import type { CellV, ColText, LineGroup, TableAnswer, TableDef, TableResult, TRow, When } from './types';

const GROUP_HEAD: Record<LineGroup, string> = {
  room: 'Θάλαμος',
  platoon: 'Ουλαμός',
  rank: 'Βαθμός',
  esso: 'ΕΣΣΟ',
  si: 'Σ.Ι.',
  eid: 'Ειδικότητα',
  spec: 'Ο/Σ',
  post: 'Πόστο',
  role: 'Ρόλος',
};

/** The heading of the first column (as the page). */
function rowHead(def: TableDef): string {
  const row = def.row;
  if (row.by === 'day') return row.step ? (row.step === 'week' ? 'Εβδομάδα' : 'Μήνας') : 'Μέρα';
  if (row.by === 'person') return 'Στρατιώτης';
  if (row.by === 'office') return 'Γραφείο';
  if (row.by === 'thing') return row.fold ? 'Ομάδα' : THINGS[row.of].name;
  return GROUP_HEAD[row.key];
}

const soldiers = (n: number): string => n + (n === 1 ? ' στρατιώτης' : ' στρατιώτες');

function countOf(def: TableDef, r: TRow): string {
  if (r.of !== undefined) return (r.n ?? 0) + ' από ' + r.of;
  return def.row.by === 'thing' ? thingCount(def.row.of, r.n ?? 0) : soldiers(r.n ?? 0);
}

/** The name of a line; `count` adds «(18 στρατιώτες)» to a group line, as the Excel of the page does. */
function labelOf(def: TableDef, r: TRow, count: boolean): string {
  if (def.row.by === 'day')
    return def.row.step ? [r.label, r.sub].filter(Boolean).join(' ') : dow(r.key) + ' ' + fmtDay(r.key);
  const folded = def.row.by === 'thing' && !!def.row.fold;
  const counted = r.kind === 'group' || (folded && r.n !== undefined);
  return count && counted ? r.label + ' (' + countOf(def, r) + ')' : r.label;
}

/** A yes / no of one record reads as a word. */
function cellText(col: ColText, v: CellV, record: boolean): string {
  if (record && col.of && col.val === 'set' && typeof v === 'number') return v ? 'Ναι' : 'Όχι';
  return fmtCell(v, col.dec, !!col.signed, col.pct);
}

interface Line {
  /** The row key, the own row id or the closing line: where its percentage is. */
  key: string;
  label: string;
  texts: string[];
  group?: boolean;
}
interface Parts {
  rows: Line[];
  /** The rows the user made: after the rows, before the closing lines. */
  mine: Line[];
  ends: Line[];
}

function linesOf(def: TableDef, a: TableAnswer, cols: ColText[]): Parts {
  // a column of words has nothing to add up: a «—» there would look like a missing number
  const words = cols.map((c, i) => (!!c.of && c.val !== 'num') || a.rows.some((r) => typeof r.cells[i] === 'string'));
  const blank = (texts: string[], cells: CellV[]): string[] =>
    texts.map((t, i) => (words[i] && (cells[i] ?? null) === null ? '' : t));
  const folded = def.row.by === 'thing' && !!def.row.fold;
  const rows = a.rows.map((r): Line => {
    const record = def.row.by === 'thing' && !folded && r.kind === 'row';
    const texts = cols.map((c, i) => cellText(c, r.cells[i] ?? null, record));
    const group = r.kind === 'group';
    return { key: r.key, label: labelOf(def, r, true), texts: group ? blank(texts, r.cells) : texts, group };
  });
  const men = a.rows.filter((r) => r.kind === 'row').length;
  const ends = a.ends.map((e) => ({
    key: e.key,
    label:
      e.key === 'total' && def.row.by === 'person'
        ? 'Σύνολο ' + men + (men === 1 ? ' στρατιώτη' : ' στρατιωτών')
        : e.label,
    texts: blank(
      cols.map((c, i) => fmtCell(e.cells[i] ?? null, endDec(e.key, c), !!c.signed, c.pct)),
      e.cells,
    ),
  }));
  const mine = (a.ownRows ?? []).map((r): Line => {
    const texts = cols.map((_, i) => rowCellText(r.cells[i] ?? null, r.fmt[i]));
    return { key: r.id, label: r.name, texts: blank(texts, r.cells) };
  });
  return { rows, mine, ends };
}

/** Rows that are groups and offices go sideways: one column for each line, the total last. */
function turned(def: TableDef, a: TableAnswer, names0: string[], p: Parts, diff?: string[]): Omit<AnaGrid, 'problem'> {
  const total = p.rows.length > 1 ? p.ends.find((e) => e.key === 'total') : undefined;
  const names = [
    ...a.rows.map((r) => [labelOf(def, r, false), r.sub].filter(Boolean).join(' ')),
    ...p.mine.map((m) => m.label),
  ];
  return {
    heads: ['', ...names, ...(total ? [total.label] : []), ...(diff ? [DIFF_HEAD] : [])],
    rows: names0.map((name, i) => [
      name,
      ...[...p.rows, ...p.mine].map((r) => r.texts[i]),
      ...(total ? [total.texts[i]] : []),
      ...(diff ? [diff[i]] : []),
    ]),
    lines: [],
  };
}

function upright(def: TableDef, names: string[], p: Parts): Omit<AnaGrid, 'problem'> {
  const total = p.ends.find((e) => e.key === 'total');
  const closing = [...p.ends.filter((e) => e !== total), ...(total ? [total] : [])];
  const lines = p.rows.flatMap((r, i) => (r.group ? [i] : []));
  const heads = [rowHead(def), ...names];
  const body = [...p.rows, ...p.mine, ...closing].map((l) => [l.label, ...l.texts]);
  if (p.rows.length) return { heads, rows: body, lines };
  const person = def.row.by === 'person' || def.row.by === 'group';
  const none = [person ? NOBODY : 'ΚΑΜΙΑ ΓΡΑΜΜΗ', ...heads.slice(1).map(() => '')];
  return { heads, rows: [none, ...body], lines };
}

const failed = (problem: string): AnaGrid => ({ heads: [], rows: [], lines: [], problem });

/** The columns of the table as the page names them; an own column says its own decimals and «%». */
function textsFor(state: AppState, def: TableDef): (ColText | undefined)[] {
  const thing = def.row.by === 'thing';
  const own = new Map((def.own ?? []).map((c) => [c.id, c]));
  const list = own.size ? textsOf(state, def) : [];
  return def.cols.map((id) => {
    const mine = own.get(id);
    if (mine) return ownText(mine, list);
    return thing ? thingCol(state, id) : colById(state, id);
  });
}

/** The own columns of the table that cannot be made here, each with the sentence of the engine. */
function brokenOwn(state: AppState, def: TableDef): Map<string, string> {
  const shown = (def.own ?? []).filter((c) => def.cols.includes(c.id));
  const list = shown.length ? textsOf(state, def) : [];
  return new Map(
    shown.flatMap((c) => {
      const why = ownError(c, list, def.row, false, def.count);
      return why ? [[c.id, why]] : [];
    }),
  );
}

/** The answer with an empty cell at the place of each column that was not asked: the paper keeps its columns. */
function padded(a: TableAnswer, cols: string[], broken: ReadonlyMap<string, string>): TableAnswer {
  if (!broken.size) return a;
  const asked = cols.filter((id) => !broken.has(id));
  const pad = (cells: CellV[]) => cols.map((id) => (broken.has(id) ? null : (cells[asked.indexOf(id)] ?? null)));
  return {
    ...a,
    ...(a.diff ? { diff: pad(a.diff) } : {}),
    rows: a.rows.map((r) => ({ ...r, cells: pad(r.cells) })),
    ends: a.ends.map((e) => ({ ...e, cells: pad(e.cells) })),
    ...(a.ownRows
      ? {
          ownRows: a.ownRows.map((r) => ({
            ...r,
            cells: pad(r.cells) as (number | null)[],
            fmt: cols.map((id) => r.fmt[asked.indexOf(id)] ?? { dec: 0 as const }),
          })),
        }
      : {}),
  };
}

/** The same parts with no text in the columns that cannot be made (a «—» would read as «no value»). */
function silenced(p: Parts, cols: string[], broken: ReadonlyMap<string, string>): Parts {
  const quiet = <T extends Line>(l: T): T => ({ ...l, texts: l.texts.map((t, i) => (broken.has(cols[i]) ? '' : t)) });
  return { rows: p.rows.map(quiet), mine: p.mine.map(quiet), ends: p.ends.map(quiet) };
}

/**
 * What `paperGrid` asks the engine for `def`: no day of the view (a «Σήμερα» the user moved does not follow a paper) and
 * without the own columns that cannot be made here. `broken` = those columns, each with why.
 */
export function paperAsk(state: AppState, def: TableDef) {
  const { day: _day, ...own } = def;
  // the page leaves such a column out and names it; the paper has fixed headings, so its cells stay empty
  const broken = brokenOwn(state, own);
  const gone = new Set(broken.keys());
  return { own, broken, asked: broken.size ? withoutCols(own, gone, (id) => !gone.has(id)) : own };
}

/**
 * The table `def` as texts for the moment `when` (`when.paper` = the day of the paper).
 * @param answer - the answer to `paperAsk(state, def).asked` that is there already (the table of many offices)
 */
export function paperGrid(state: AppState, def: TableDef, when: When, answer?: TableResult): AnaGrid {
  const { own, broken, asked } = paperAsk(state, def);
  const a = answer ?? runTable(state, asked, when);
  if (!a.ok) return failed(a.error);
  const cols = textsFor(state, own);
  if (cols.some((c) => !c)) return failed('Μια στήλη του πίνακα δεν υπάρχει πια.');
  const known = cols as ColText[];
  const full = padded(a, own.cols, broken);
  if (full.diff) full.diff = full.diff.map((v, i) => (broken.has(own.cols[i]) ? null : v));
  const wide = spread(full, known, own.cols);
  const parts = silenced(linesOf(own, wide.answer, wide.cols), wide.ids, broken);
  const diff = wide.answer.diff?.map((v, i) => diffText(v, wide.cols[i].dec, wide.cols[i].pct));
  const names = wide.cols.map((c) => c.name);
  const shown = withPctText(wide.answer, wide.ids, names, wide.cols.map(pctHead), parts, diff);
  const grid =
    own.turned || own.cmp
      ? turned(own, wide.answer, shown.names, shown.parts, shown.diff)
      : upright(own, shown.names, shown.parts);
  return { ...grid, problem: [...broken.values()].join('. ') };
}
