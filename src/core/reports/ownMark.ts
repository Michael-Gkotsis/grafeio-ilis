// The mark of a count whose «Μόνο κάποιοι…» has conditions on own fields.
//
// Purpose: `storedMetric` (the id as a term keeps it) and `plainMetric` (the id of the count).
// Does NOT: read or judge the conditions (ownConds.ts, valueFilters.ts).
// Owner layer: core/reports (pure: no fs, no Electron, no React).
// Why: an older version ignores `filter.own` and would print a wrong number with no notice. With the mark it finds no
//   count of that id and warns.
// Covering test: test/of-s3b-values.test.ts.
import type { VFilter } from '../model/reportTypes';

const MARK = '+own:';

/** The id of the count, without the mark. */
export const plainMetric = (id: string): string => (id.startsWith(MARK) ? id.slice(MARK.length) : id);

/** The id a term with this filter keeps: marked while the filter has conditions on own fields. */
export const storedMetric = (id: string, filter: VFilter | undefined): string =>
  (filter?.own?.length ? MARK : '') + plainMetric(id);
