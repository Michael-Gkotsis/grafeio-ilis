// Which row of the roster is which man (the index that `planPeopleWrite` uses).
//
// Purpose: `rowIndex` (the rows of a table by ΑΣΜ and by name) with `find` (the row of a man), `written` (a man the sergeant
//   already wrote by hand, as the app writes him) and `hasRow` (a man who has a row, for the men of a second file).
// Does NOT: plan a write (personnelBack.ts) or read a sheet (tableRows.ts).
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: moved out of `planPeopleWrite`, which may only shrink (rule 6); PR 2.3 added `hasRow` here.
// Covering tests: test/roster-sync.test.ts, test/new-soldier.test.ts, test/pr23-linked-excel.test.ts.
import { normGreek } from '../lib/text';
import { cellText } from './cellText';
import { key2 } from './peopleMatch';
import type { PersonSnap } from './peopleSnap';
import type { TableRow } from './tableRows';

/** The rows of a table by ΑΣΜ (no spaces) and by surname + name, and the three questions the roster write asks of them. */
export interface RowIndex {
  /** The row of the man: the same ΑΣΜ, else his name (with the father's name when two rows have it). */
  find: (v: PersonSnap) => TableRow | undefined;
  /** True when the sergeant wrote him already: the same ΑΣΜ, or the same name and father's name with no other ΑΣΜ (not a namesake's row). */
  written: (v: PersonSnap) => boolean;
  /** True when he has a row: the same ΑΣΜ, else the same name when the row has no other father's name or ΑΣΜ. */
  hasRow: (v: PersonSnap) => boolean;
}

/** Builds the index of `records` (the rows of the table). */
export function rowIndex(records: TableRow[]): RowIndex {
  const byAsm = new Map<string, TableRow>();
  const byName = new Map<string, TableRow[]>();
  for (const row of records) {
    const asm = cellText(row.v.asm).replace(/\s/g, '');
    if (asm) byAsm.set(asm, row);
    const k = key2(cellText(row.v.last), cellText(row.v.first));
    byName.set(k, [...(byName.get(k) || []), row]);
  }
  const named = (v: PersonSnap) => byName.get(key2(v.last, v.first)) || [];
  return {
    find: (v) => {
      if (v.asm && byAsm.has(v.asm)) return byAsm.get(v.asm);
      const l = named(v);
      return l.length === 1 ? l[0] : l.find((x) => normGreek(cellText(x.v.father)) === normGreek(v.father));
    },
    written: (v) =>
      !!(v.asm && byAsm.get(v.asm)) ||
      named(v).some((x) => normGreek(cellText(x.v.father)) === normGreek(v.father) && (!v.asm || !cellText(x.v.asm))),
    hasRow: (v) =>
      !!(v.asm && byAsm.has(v.asm)) ||
      named(v).some((x) => {
        const f = cellText(x.v.father);
        const a = cellText(x.v.asm).replace(/\s/g, '');
        return (!f || !v.father || normGreek(f) === normGreek(v.father)) && (!a || !v.asm || a === v.asm);
      }),
  };
}
