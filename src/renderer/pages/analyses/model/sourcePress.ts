// What a press on a source or a group does to the question (the steps «Τι μετράς» and «Πώς να τις χωρίσω»).
//
// Purpose: pure functions. `pressSource` (the new question and a short note when something went) and `TYPE_MARK` (the small text mark of a field type, used by the filter window).
// Does NOT: draw (ui/StepWhat.tsx), open the filter window or run the question.
// Owner layer: renderer/pages/analyses. Why: the steps edit the SAME question (`edit.ts` decides every change), so a new
//   source keeps what it still has and SAYS what it took away.
// Covering test: test/analyses-steps.test.ts.
import type { FieldDef, Query, SourceId } from '../../../../core/analytics/types';
import { withSource } from './edit';
import { dimText, filterText, opLabel } from './words';

/** The small text mark of a field type: a number, a list, a day, a yes-no. No emoji. */
export const TYPE_MARK: Record<FieldDef['type'], string> = { cat: 'Αα', num: '#', date: 'ημ.', bool: 'Ν/Ο' };

/** A new question and, when something of the old one went, a short Greek note. */
export interface Press {
  q: Query;
  note: string | null;
}
/** What the new source took away: the groups, the filters and the number field it does not have. */
function lostNote(before: Query, after: Query): string | null {
  const keptBy = new Set((after.by ?? []).map((d) => d.field));
  const keptOnly = new Set((after.filters ?? []).map((f) => f.field));
  const gone = [
    ...(before.by ?? []).filter((d) => !keptBy.has(d.field)).map((d) => 'ανά ' + dimText(before.source, d)),
    ...(before.filters ?? []).filter((f) => !keptOnly.has(f.field)).map((f) => 'μόνο ' + filterText(before.source, f)),
    ...(before.measure.kind !== after.measure.kind ? ['πράξη ' + opLabel(before.measure.kind)] : []),
  ];
  return gone.length ? 'Βγήκαν από την ερώτηση, γιατί δεν υπάρχουν εδώ: ' + gone.join(', ') + '.' : null;
}
/** A press on a source of «Τι μετράς»: the groups and filters the new source does not have go, and the note says which. */
export function pressSource(q: Query, src: SourceId, all: boolean): Press {
  if (src === q.source) return { q, note: null };
  const next = withSource(q, src, all);
  return { q: next, note: lostNote(q, next) };
}
