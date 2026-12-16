// Which of the new charts fit a question (L25.15): the 100% stacks, the distribution, the dots and the pie, and the two looks of the table.
//
// Purpose: pure `noFitMore(q, kind, t)` = the Greek reason a chart does not fit, or null; `SUMS` (the measures that add up);
//   `WHO_SOURCES` (sources whose rows belong to a person, so a distribution can count people); `lookOff` = the reason the colour
//   table or the small charts cannot be drawn.
// Does NOT: draw, ask the worker or know the older kinds (view.ts `noFit` calls this for the new ones).
// Owner layer: renderer/pages/analyses. Why: a chart that does not fit stays in the row, grey, with its reason in plain words
//   (a pie of 8 parts says «εδώ 8»), so the user learns the rule and never meets a chart that lies.
// Covering test: test/analyses-chart-kinds.test.ts.
import { PIE_MAX, PIE_MIN } from '../../../shared/ui/charts';
import type { Query, SourceId, Table } from '../../../../core/analytics/types';

/** The measures whose numbers add up (stacks, pie). */
export const SUMS = ['count', 'distinct', 'sum', 'shareRow', 'shareCol', 'shareTotal'];
/** The sources whose rows have a person (`who`) and are not the list of people itself: «πόσοι έκαναν 0, 1, 2…» is asked of them. */
export const WHO_SOURCES: SourceId[] = [
  'status',
  'cadreAbs',
  'requests',
  'duties',
  'cadreDuties',
  'exits',
  'weaponMoves',
];
/** The new kinds this file decides. */
export type MoreKind = 'stacked100' | 'dist' | 'dots' | 'pie';

const n = (q: Query): number => (q.by ?? []).length;
const adds = (q: Query): boolean => SUMS.includes(q.measure.kind);

function pieFit(q: Query, t?: Table): string | null {
  if (n(q) !== 1) return 'Πίτα: μόνο με μία ομάδα (τα κομμάτια ενός συνόλου)';
  if (!['count', 'distinct', 'sum'].includes(q.measure.kind))
    return 'Πίτα: μόνο για πλήθος, διαφορετικά άτομα ή άθροισμα';
  if (!t) return null;
  const values = t.rows.map((_, i) => t.rowTotals[i]);
  if (values.length < PIE_MIN || values.length > PIE_MAX)
    return `Πίτα: μόνο ${PIE_MIN} έως ${PIE_MAX} κομμάτια ενός συνόλου (εδώ ${values.length})`;
  if (values.some((v) => !(v > 0))) return 'Πίτα: κάθε κομμάτι πρέπει να είναι πάνω από 0';
  return null;
}

/** The reason chart `kind` does not fit question `q` (and its answer `t`, when it is known), or null. */
export function noFitMore(q: Query, kind: MoreKind, t?: Table): string | null {
  switch (kind) {
    case 'stacked100':
      if (n(q) < 2) return 'Σε σωρό 100%: χρειάζεται δεύτερη ομάδα';
      return adds(q) ? null : 'Σε σωρό 100%: μόνο για πλήθος, διαφορετικά άτομα ή άθροισμα';
    case 'dist':
      if (n(q) > 0) return 'Κατανομή: μόνο χωρίς ομάδα (μετρά τα άτομα)';
      if (!['count', 'sum'].includes(q.measure.kind)) return 'Κατανομή: μόνο για πλήθος ή άθροισμα';
      return WHO_SOURCES.includes(q.source)
        ? null
        : 'Κατανομή: διάλεξε κάτι που ανήκει σε άτομα (υπηρεσίες, έξοδοι, μέρες άδειας…)';
    case 'dots':
      if (n(q) < 2) return 'Σημεία: χρειάζεται δεύτερη ομάδα με δύο τιμές (πριν και τώρα)';
      return !t || t.cols.length === 2
        ? null
        : `Σημεία: η δεύτερη ομάδα να έχει ακριβώς 2 τιμές (εδώ ${t.cols.length})`;
    default:
      return pieFit(q, t);
  }
}

/** The reason the colour table or the small charts cannot be drawn: both need two groups; small charts also more than one row and column. */
export function lookOff(q: Query, look: 'colour' | 'small', t?: Table): string | null {
  const word = look === 'colour' ? 'Πίνακας με χρώμα' : 'Μικρά γραφήματα';
  if (n(q) < 2) return word + ': χρειάζεται δεύτερη ομάδα';
  if (look === 'small' && t && !(t.cols.length > 1 && t.rows.length > 1)) return word + ': χρειάζεται δεύτερη ομάδα';
  return null;
}
