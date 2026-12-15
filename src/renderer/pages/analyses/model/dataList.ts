// The list of data (B3): the three groups «ΤΙ ΜΕΤΡΑΣ», «ΑΝΑ…», «ΜΟΝΟ…», the search, and what a press does to the question.
//
// Purpose: pure functions. `dataGroups` (the items of each group, with the ones that are on marked, filtered by the
//   search text), `pressSource` / `pressBy` (the new question and a short note when something went), `byChips` (the
//   groups of the question as chips), `onlyOf`.
// Does NOT: draw (ui/DataList.tsx, ui/Shelves.tsx), open the filter window (the screen does) or run the question.
// Owner layer: renderer/pages/analyses. Why: the list and the sentence edit the SAME question (`edit.ts` decides every
//   change), so a user moves between them at any time; the search matches like the rest of the app (`normGreek`).
// Covering test: test/analyses-datalist.test.ts.
import { normGreek } from '../../../../core/lib/text';
import type { FieldDef, Query, SourceId } from '../../../../core/analytics/types';
import { withDim, withSource } from './edit';
import { dimText, fieldOf, filterFields, filterText, groupFields, opWords, sourceChoices } from './words';

/** The most groups («ανά») a question has. */
export const MAX_BY = 2;
/** The small text mark of a field type: a number, a list, a day, a yes-no. No emoji. */
export const TYPE_MARK: Record<FieldDef['type'], string> = { cat: 'Αα', num: '#', date: 'ημ.', bool: 'Ν/Ο' };

/** The three groups of the list. */
export type DataGroupId = 'measure' | 'by' | 'only';
/** One item: a source, or a field. `on` = it is in the question now. */
export interface DataItem {
  key: string;
  label: string;
  mark: string;
  on: boolean;
}
/** A titled group of items. */
export interface DataGroup {
  id: DataGroupId;
  title: string;
  items: DataItem[];
}

const matches = (label: string, text: string): boolean => !text.trim() || normGreek(label).includes(normGreek(text));
const fieldItem = (f: FieldDef, on: boolean): DataItem => ({ key: f.key, label: f.label, mark: TYPE_MARK[f.type], on });

/** The three groups for question `q`; `text` keeps only the items whose words hold it (case and accents do not count). */
export function dataGroups(q: Query, all: boolean, text: string): DataGroup[] {
  const by = new Set((q.by ?? []).map((d) => d.field));
  const only = new Set((q.filters ?? []).map((f) => f.field));
  return [
    {
      id: 'measure' as const,
      title: 'ΤΙ ΜΕΤΡΑΣ',
      items: sourceChoices().map((s) => ({ key: s.id, label: s.label, mark: '#', on: s.id === q.source })),
    },
    { id: 'by' as const, title: 'ΑΝΑ…', items: groupFields(q.source, all).map((f) => fieldItem(f, by.has(f.key))) },
    {
      id: 'only' as const,
      title: 'ΜΟΝΟ…',
      items: filterFields(q.source, all).map((f) => fieldItem(f, only.has(f.key))),
    },
  ].map((g) => ({ ...g, items: g.items.filter((i) => matches(i.label, text)) }));
}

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
    ...(before.measure.kind !== after.measure.kind ? ['πράξη ' + opWords(before.source, before.measure)] : []),
  ];
  return gone.length ? 'Βγήκαν από την ερώτηση, γιατί δεν υπάρχουν εδώ: ' + gone.join(', ') + '.' : null;
}
/** A press on a source of «ΤΙ ΜΕΤΡΑΣ»: the groups and filters the new source does not have go, and the note says which. */
export function pressSource(q: Query, src: SourceId, all: boolean): Press {
  if (src === q.source) return { q, note: null };
  const next = withSource(q, src, all);
  return { q: next, note: lostNote(q, next) };
}
/** A press on a field of «ΑΝΑ…»: it goes in as the next group, or out when it is one already (two at most). */
export function pressBy(q: Query, key: string): Press {
  const by = q.by ?? [];
  const at = by.findIndex((d) => d.field === key);
  if (at >= 0) return { q: withDim(q, at as 0 | 1, ''), note: null };
  if (by.length >= MAX_BY) return { q, note: 'Το πολύ δύο ομάδες: βγάλε μία πρώτα.' };
  return { q: withDim(q, by.length as 0 | 1, key), note: null };
}
/** The groups of the question as chips: its place in `by`, its words, and whether it is a date (it asks the cut). */
export function byChips(q: Query): { i: 0 | 1; text: string; date: boolean }[] {
  return (q.by ?? []).map((d, i) => {
    const def = fieldOf(q.source, d.field);
    const date = def?.type === 'date';
    return { i: i as 0 | 1, text: date && def ? def.label : dimText(q.source, d), date };
  });
}
/** The field of «ΜΟΝΟ…» with this key, for the filter window. */
export const onlyField = (q: Query, key: string): FieldDef | undefined => fieldOf(q.source, key);
