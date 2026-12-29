// The calendars of a total (several offices on one screen): the rows go by office, with one band for each.
// Purpose: `byOffice` (the rows in the order of the offices: own first, then the tree; inside an office as they were) and
//   `officeBands` (the grid rows with a band «1η ΙΛΗ · 146» before each office).
// Does NOT: count, filter or draw; it runs only when the state is a joined one (`state.joined`).
// Owner layer: renderer/pages/people (model). Why: room and platoon numbers of different offices must never be mixed.
// Covering test: test/office-row-calendar.test.ts.
import { createElement } from 'react';
import { officeFinder } from '../../../../core/org';
import type { JoinedInfo } from '../../../../core/model/joined';
import type { GridRow } from '../../../shared/ui';

/** The rows of a joined state by office; a stable sort, so the order inside an office stays. */
export function byOffice<R extends { p: { id: number } }>(rows: R[], joined: JoinedInfo): R[] {
  const { ofPid } = officeFinder(joined);
  const at = new Map(joined.parts.map((p, i) => [p.id, i]));
  const key = new Map(rows.map((r) => [r.p.id, at.get(ofPid(r.p.id)) ?? joined.parts.length]));
  return [...rows].sort((a, b) => (key.get(a.p.id) ?? 0) - (key.get(b.p.id) ?? 0));
}

/**
 * The grid rows with the office bands.
 * @param grid - one grid row for each of `rows`, in the same order (already `byOffice`)
 */
export function officeBands(grid: GridRow[], rows: { p: { id: number } }[], joined: JoinedInfo): GridRow[] {
  const { ofPid } = officeFinder(joined);
  const offices = rows.map((r) => ofPid(r.p.id));
  const count = offices.reduce((m, id) => m.set(id, (m.get(id) ?? 0) + 1), new Map<string, number>());
  const name = new Map(joined.parts.map((p) => [p.id, p.name]));
  return grid.flatMap((g, i) => {
    const id = offices[i];
    if (i && offices[i - 1] === id) return [g];
    const band: GridRow = {
      id: 'band:' + id,
      head: null,
      cells: [],
      band: createElement('b', null, (name.get(id) ?? '') + ' · ' + count.get(id)),
    };
    return [band, g];
  });
}
