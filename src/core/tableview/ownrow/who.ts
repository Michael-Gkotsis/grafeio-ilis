// The list behind a number of an own row.
//
// Purpose: `ownRowAsk` (what to ask for a row that only adds), `unionWho` (the lists of its rows as one).
// Does NOT: run a table or ask a list (who.ts and main/shared/db/tableRun.ts do).
// Owner layer: core/tableview/ownrow (pure).
// Why: only a row that adds has people behind it: a difference or a percentage has no list.
// Covering test: test/tableview-own-row-offices.test.ts.
import type { ColText, TableDef, TableResult, WhoAnswer, WhoResult } from '../types';

const NOBODY: WhoResult = { ok: false, error: 'Δεν υπάρχουν άτομα για αυτόν τον αριθμό' };
const NO_LIST: WhoResult = { ok: false, error: 'Αυτός ο αριθμός δεν έχει λίστα ανθρώπων' };

/** The lists to ask, or the answer when there is nothing to ask. */
export type OwnRowAsk = { ready: WhoResult } | { def: TableDef; keys: string[]; title: string };

/**
 * @param def - the table of the number
 * @param table - its answer
 */
export function ownRowAsk(
  def: TableDef,
  rowKey: string,
  colId: string,
  table: TableResult,
  texts: ColText[],
): OwnRowAsk {
  if (!table.ok) return { ready: table };
  const row = table.ownRows?.find((r) => r.id === rowKey);
  const at = def.cols.indexOf(colId);
  if (!row || at < 0) return { ready: NOBODY };
  if (!row.adds) return { ready: NO_LIST };
  if (row.cells[at] === null) return { ready: NOBODY };
  const name = texts.find((t) => t.id === colId)?.name ?? '';
  const title = [name, row.name].filter(Boolean).join(' · ');
  const parts = row.parts.filter((p) => p.cells[at] !== null);
  // rows that are soldiers: the list is those soldiers with their numbers, not the days of each one
  if (def.row.by === 'person') {
    const men = parts.filter((p) => p.cells[at] !== 0);
    return {
      ready: {
        ok: true,
        title,
        heads: ['Όνομα', name],
        rows: men.map((p) => {
          const pid = /^p(\d+)$/.exec(p.key)?.[1];
          return { ...(pid ? { pid: Number(pid) } : {}), name: p.label, cells: [String(p.cells[at])] };
        }),
        n: Number(row.cells[at]),
      },
    };
  }
  // the lists are those of the rows before `rows` and `hide`
  const { rows: _rows, hide: _hide, ownRows: _own, ...all } = def;
  return { def: all, keys: parts.map((p) => p.key), title };
}

/** The lists of the rows together; a man who is in two of them is written once. */
export function unionWho(title: string, lists: WhoAnswer[]): WhoResult {
  if (!lists.length) return NOBODY;
  const seen = new Set<string>();
  let twice = false;
  const idOf = (r: WhoAnswer['rows'][number]): string =>
    r.pid !== undefined ? 'p' + r.pid : r.cid !== undefined ? 'c' + r.cid : '';
  // only across the lists: one list may name a man twice (two records)
  const rows = lists.flatMap((l) => {
    const fresh = l.rows.filter((r) => !seen.has(idOf(r)));
    twice ||= fresh.length < l.rows.length;
    const ids = fresh.map(idOf).filter(Boolean);
    for (const id of ids) seen.add(id);
    return fresh;
  });
  const notes = [...new Set(lists.flatMap((l) => l.note ?? [])), ...(twice ? ['Κάθε άτομο φαίνεται μία φορά'] : [])];
  return {
    ok: true,
    title,
    heads: lists[0].heads,
    rows,
    n: lists.reduce((t, l) => t + l.n, 0),
    ...(notes.length ? { note: notes.join(' · ') } : {}),
  };
}
