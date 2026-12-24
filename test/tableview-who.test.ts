// «Ποιοι είναι»: the list adds up to the number of the cell, and no private value ever leaves.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  catalogueOf,
  optionsOf,
  runTable,
  whoList,
  type TableDef,
  type TableAnswer,
  type TRow,
} from '../src/core/tableview';
import type { AppState } from '../src/shared/domain';
import { SECRETS, WHEN, world } from './support/tableview-world';
import { sampleViews } from './support/sample-views';

let s: AppState;
beforeAll(() => {
  s = world();
});

/** The rows of a table worth pressing: the first, the middle, the last and the closing «Σύνολο». */
/** Columns with numbers that have no list by design: none today. */
const NO_LIST: string[] = [];

const pick = (r: TableAnswer): TRow[] => {
  const n = r.rows.length;
  const l = [r.rows[0], r.rows[Math.floor(n / 2)], r.rows[n - 1]];
  const total = r.ends.find((e) => e.key === 'total');
  return [...new Set(l), ...(total ? [{ key: 'total', label: '', kind: 'row' as const, cells: total.cells }] : [])];
};

describe('the list adds up to the cell', () => {
  it('in every column of every ready view', () => {
    let checked = 0;
    for (const v of sampleViews(true)) {
      const r = runTable(s, v.def, WHEN);
      if (!r.ok) throw new Error(r.error);
      for (const row of pick(r))
        for (const [i, col] of v.def.cols.entries()) {
          const cell = row.cells[i];
          if (typeof cell !== 'number') continue;
          const w = whoList(s, v.def, row.key, col, WHEN);
          if (!w.ok) {
            // only a zero (or a column named above) may have no list
            expect([v.id, row.key, col, cell <= 0 || NO_LIST.includes(col)]).toEqual([v.id, row.key, col, true]);
            continue;
          }
          checked += 1;
          expect([v.id, row.key, col, w.n]).toEqual([v.id, row.key, col, cell]);
        }
    }
    expect(checked).toBeGreaterThan(100);
  });
});

describe('private fields', () => {
  it('never appear in a cell, a group or a list of any column', () => {
    const ids = catalogueOf(s).map((c) => c.id);
    const defs: TableDef[] = [
      { v: 1, row: { by: 'day' }, cols: ids, period: { k: 'today' } },
      { v: 1, row: { by: 'person', under: 'room' }, cols: ids, period: { k: 'month' } },
      { v: 1, row: { by: 'group', key: 'esso' }, cols: ids, period: { k: 'month' } },
      { v: 1, row: { by: 'group', key: 'si' }, cols: ids, period: { k: 'today' } },
      { v: 1, row: { by: 'office' }, cols: ids, period: { k: 'month' } },
    ];
    let lists = 0;
    for (const d of defs) {
      // a column that does not fit a kind of row stays empty: ask only for the columns that fit
      const def = {
        ...d,
        cols: ids.filter((id) =>
          catalogueOf(s)
            .find((c) => c.id === id)!
            .rows.includes(d.row.by),
        ),
      };
      const r = runTable(s, def, WHEN);
      if (!r.ok) throw new Error(r.error);
      const seen = JSON.stringify(r);
      for (const x of SECRETS) expect(seen).not.toContain(x);
      for (const row of pick(r))
        for (const col of def.cols) {
          const w = whoList(s, def, row.key, col, WHEN);
          lists += w.ok ? 1 : 0;
          for (const x of SECRETS) expect(JSON.stringify(w)).not.toContain(x);
        }
    }
    expect(lists).toBeGreaterThan(50);
  });
  it('never appear in a choice of a column, its label or the value of a condition', () => {
    const all = catalogueOf(s).flatMap((c) => optionsOf(s, c.id, WHEN.today));
    expect(all.length).toBeGreaterThan(9);
    for (const x of SECRETS) expect(JSON.stringify(all)).not.toContain(x);
    // the text conditions compare group ids: none of them reads a private field
    // a text column with no group (a day, «έχει», an own field) offers no value to choose
    const texts = catalogueOf(s).filter((c) => c.val === 'text' && !c.group);
    expect(texts.flatMap((c) => optionsOf(s, c.id, WHEN.today))).toEqual([]);
  });
});
