// The rows of a table of «Αναλύσεις» for a paper day: heads, the lines of the groups and the people, as plain text.
//
// Purpose: `anaGrid(state, ana, day)` runs the SAME engine and the SAME join as the page (`buildPeople`, `plainOf`) over the days
//   of the period on `day`, and gives the heads, the rows (every person, no bar, no cut), the rows that are the line of a
//   group, and a sentence when it could not be made.
// Does NOT: draw, write an Excel or know the form (core/reports/anaResolve.ts puts the grid in the cells).
// Owner layer: core/analytics (pure). Why: the screen and the paper must say the same numbers; both join the answers of
//   `runQuery`. Numbers are written the Greek way by `numFmt`, «—» is no value.
// Covering test: test/analytics-paper.test.ts.
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { anaOn, type AnaTable } from './anaTable';
import { fmtNumGr } from './numFmt';
import { peopleAsks, askKey } from './peopleAsk';
import type { PeopleDef } from './peopleDef';
import { buildPeople } from './peopleTable';
import { plainOf } from './plain';
import { runQuery } from './query';
import type { Query, Table } from './types';

/** The text of a table, ready to be written. */
export interface AnaGrid {
  heads: string[];
  rows: string[][];
  /** The rows that are the line of a group («Θ7 · 15 άτομα …»): the first cell only. */
  lines: number[];
  /** Why the table is empty or incomplete; '' when it is whole. */
  problem: string;
}
/** The line a table with no row says. */
export const NOBODY = 'ΚΑΝΕΙΣ';
const SHARE = ['shareRow', 'shareCol', 'shareTotal'];

function peopleGrid(state: AppState, def: PeopleDef): AnaGrid {
  const kept = new Map<string, Table | null>();
  const answer = (q: Query): Table | null => {
    const key = askKey(q);
    if (!kept.has(key)) {
      const r = runQuery(state, q);
      kept.set(key, r.ok ? r : null);
    }
    return kept.get(key) ?? null;
  };
  for (const q of peopleAsks(def)) answer(q);
  const v = buildPeople(def, answer, state);
  const failed = peopleAsks(def).find((q) => answer(q) === null);
  if (failed || !v.ready)
    return { heads: v.heads, rows: [], lines: [], problem: 'Δεν βγήκαν όλοι οι αριθμοί του πίνακα.' };
  const lines: number[] = [];
  const rows: string[][] = [];
  const blank = (n: number): string[] => Array.from({ length: n }, () => '');
  for (const g of v.groups) {
    if (def.groupBy) {
      lines.push(rows.length);
      rows.push([g.line, ...blank(v.heads.length - 1)]);
    }
    for (const r of g.rows) rows.push([r.name, ...r.cells.map((c) => c.text)]);
  }
  if (!rows.length) rows.push([NOBODY, ...blank(v.heads.length - 1)]);
  return { heads: v.heads, rows, lines, problem: '' };
}
function answerGrid(state: AppState, q: Query): AnaGrid {
  const r = runQuery(state, q);
  if (!r.ok) return { heads: [], rows: [], lines: [], problem: r.error };
  const p = plainOf(q, r);
  const share = SHARE.includes(q.measure.kind);
  const signed = q.measure.kind === 'diffMean';
  const fmt = (v: string | number): string =>
    typeof v === 'string' ? v : share ? fmtNumGr(v) + '%' : signed && v > 0 ? '+' + fmtNumGr(v) : fmtNumGr(v);
  const rows = [...p.rows, ...(p.total ? [p.total] : [])].map((row) => row.map(fmt));
  if (!rows.length) rows.push([NOBODY, ...p.heads.slice(1).map(() => '')]);
  return { heads: p.heads, rows, lines: [], problem: '' };
}

/** The grid of table `ana` on the paper of day `day`. */
export function anaGrid(state: AppState, ana: AnaTable, day: ISODate): AnaGrid {
  const w = anaOn(ana, day);
  if (w.t === 'table' || w.t === 'offices')
    return { heads: [], rows: [], lines: [], problem: 'Ο πίνακας των Αναλύσεων δεν μετριέται εδώ.' };
  return w.t === 'people' ? peopleGrid(state, w.def) : answerGrid(state, w.q);
}
