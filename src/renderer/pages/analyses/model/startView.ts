// The lists of the start page: the kept analyses, the frequent questions, all the ready questions by group, and the search.
//
// Purpose: pure `keptRows`, `readyRows` (the first `FREQUENT` or all), `groupedRows` (all, by group) and `searchRows` (text over
//   the kept and the ready ones, case and accents do not count); a row says where it goes (`go`) and its small word at the right.
// Does NOT: draw (ui/StartLists.tsx) or open anything (useStarts.ts).
// Owner layer: renderer/pages/analyses. Why: the same rows serve the two boxes and the search, so a question is found the same way.
// Covering test: test/analyses-steps.test.ts.
import { QGROUPS, READY, type QGroupId, type ReadyQuestion } from '../../../../core/analytics/questions';
import type { SavedAnalysis } from '../../../../core/analytics/types';
import { dmy } from '../../../../core/lib/dates';
import { normGreek } from '../../../../core/lib/text';

/** How many ready questions the box «Συχνές ερωτήσεις» shows before «Όλες (N)». */
export const FREQUENT = 6;

/** One row: its words, its small word at the right, and what a press opens. */
export interface QRow {
  key: string;
  title: string;
  tag: string;
  go: { kind: 'ready'; q: ReadyQuestion } | { kind: 'kept'; a: SavedAnalysis };
}
/** The word of a group. */
export const groupWord = (id: QGroupId): string => QGROUPS.find((g) => g.id === id)?.label ?? id;

/** The kept analyses, newest change first; the tag says when it changed. */
export const keptRows = (kept: SavedAnalysis[], mark: (a: SavedAnalysis) => string = () => ''): QRow[] =>
  [...kept]
    .sort((a, b) => (b.changed ?? b.made).localeCompare(a.changed ?? a.made))
    .map((a) => ({
      key: 'k:' + a.id,
      title: a.name,
      tag: [mark(a), 'άλλαξε ' + dmy(a.changed ?? a.made).slice(0, 5)].filter(Boolean).join(' · '),
      go: { kind: 'kept', a },
    }));
/** The ready questions in the order of the catalogue, the first `limit` when given. */
export const readyRows = (ready: ReadyQuestion[] = READY, limit?: number): QRow[] =>
  ready
    .slice(0, limit)
    .map((q) => ({ key: 'r:' + q.id, title: q.title, tag: groupWord(q.group), go: { kind: 'ready', q } }));
/** Every ready question under the name of its group. */
export const groupedRows = (ready: ReadyQuestion[] = READY): { id: QGroupId; label: string; rows: QRow[] }[] =>
  QGROUPS.map((g) => ({ id: g.id, label: g.label, rows: readyRows(ready.filter((q) => q.group === g.id)) })).filter(
    (g) => g.rows.length > 0,
  );
/** The kept and the ready questions whose title holds `text`; an empty text finds nothing. */
export function searchRows(
  text: string,
  kept: SavedAnalysis[],
  ready: ReadyQuestion[] = READY,
  mark?: (a: SavedAnalysis) => string,
): QRow[] {
  const t = normGreek(text.trim());
  if (!t) return [];
  return [...keptRows(kept, mark), ...readyRows(ready)].filter((r) => normGreek(r.title).includes(t));
}
