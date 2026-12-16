// The left list «Όλοι οι δείκτες»: the measures of the catalogue and the user's own, by group, filtered by the search.
//
// Purpose: pure `measureGroups(defs, text)` gives the groups (label in CAPITALS) with their measures; the search matches
//   the name and the meaning like the rest of the app (`normGreek`: no accents, no case).
// Does NOT: draw (ui/MeasureList.tsx) or know which are followed.
// Owner layer: renderer/pages/analyses. Why: the list is testable without a render.
// Covering test: test/analyses-home.test.ts.
import type { AnaDef, MeasureDef } from '../../../../core/analytics/defs';
import { MEASURES } from '../../../../core/analytics/measureCat';
import { QGROUPS } from '../../../../core/analytics/questions';
import { normGreek, upper } from '../../../../core/lib/text';

/** A group of the list. */
export interface MeasureGroup {
  id: string;
  /** In CAPITALS. */
  label: string;
  items: MeasureDef[];
}
/** The groups that have at least one measure matching `text` (an empty text matches all). */
export function measureGroups(defs: readonly AnaDef[], text: string): MeasureGroup[] {
  const own = defs.filter((d): d is MeasureDef => d.kind === 'measure');
  const want = normGreek(text.trim());
  const ok = (m: MeasureDef): boolean => !want || normGreek(m.name + ' ' + m.meaning).includes(want);
  const groups = [...QGROUPS.map((g) => ({ id: g.id as string, label: g.label })), { id: 'mine', label: 'Δικά μου' }];
  return groups
    .map((g) => ({
      id: g.id,
      label: upper(g.label),
      items: [...MEASURES, ...own].filter((m) => m.group === g.id && ok(m)),
    }))
    .filter((g) => g.items.length > 0);
}
