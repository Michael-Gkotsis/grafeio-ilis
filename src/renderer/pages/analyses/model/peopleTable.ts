// The «Πίνακας ατόμων» as rows (the join lives in core/analytics/peopleTable.ts, shared with the paper) and its sheet.
//
// Purpose: re-exports the join and makes `viewSheet`, the sheet of «Αποθήκευση σε Excel».
// Does NOT: join the answers or draw.
// Owner layer: renderer/pages/analyses. Why: `AnalysisSheet` is an IPC shape of the screen.
// Covering test: test/analyses-people.test.ts.
import type { AnalysisSheet } from '../../../../shared/ipc/analysis';
import type { PCell, PeopleView } from '../../../../core/analytics/peopleTable';
import type { PeopleDef } from '../../../../core/analytics/peopleDef';

export * from '../../../../core/analytics/peopleTable';

/** The sheet for «Αποθήκευση σε Excel»: every person (not only the first rows of a group), the group in the first column. */
export function viewSheet(title: string, d: PeopleDef, v: PeopleView, span: string): AnalysisSheet {
  const grouped = !!d.groupBy;
  const cell = (c: PCell): string | number => (c.num !== null ? c.num : c.text);
  const rows = v.groups.flatMap((g) =>
    g.rows.map((r) => [...(grouped ? [g.title] : []), r.name, ...r.cells.map(cell)]),
  );
  return {
    title,
    heads: [...(grouped ? ['Ομάδα'] : []), ...v.heads],
    rows,
    span,
  };
}
