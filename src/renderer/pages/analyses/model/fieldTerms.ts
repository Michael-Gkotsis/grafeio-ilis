// The things a user may press into a formula: a count of a source, a sum of a number field, the days of the period.
//
// Purpose: pure functions. `termChoices(per)` lists every item the engine can use for «Για κάθε άτομο» ('person') or «Για το
//   σύνολο, κάθε μέρα» ('total'), `searchTerms` filters it by the typed text, `chipOf` = the two lines of a chip (the source in
//   small grey, the field in bold), `nextFieldId` = a new id for an own field.
// Does NOT: build the formula (fieldDraft.ts), run anything or draw (ui/FieldItems.tsx).
// Owner layer: renderer/pages/analyses. Why: a person's formula needs rows that have a person (`who`); a formula for the whole
//   unit by day needs a source with a `day` field (every leaf is cut by the same group). Offering only the sources that fit
//   keeps the user from pressing what the engine would refuse; the engine still checks, and says why.
// Covering test: test/analyses-own-field.test.ts.
import type { AnaDef } from '../../../../core/analytics/defs';
import { SOURCES } from '../../../../core/analytics/sources';
import { SOURCE_IDS, type SourceId } from '../../../../core/analytics/types';
import { normGreek } from '../../../../core/lib/text';
import type { Item } from './fieldDraft';

/** Where an own field is calculated: for each person, or for the whole group, each day. */
export type FieldPer = 'person' | 'total';
/** The sources whose rows have a person behind them. */
const PERSON_SOURCES: readonly SourceId[] = [
  'people',
  'cadre',
  'status',
  'cadreAbs',
  'requests',
  'duties',
  'cadreDuties',
  'caps',
  'exits',
  'weaponMoves',
];
/** One thing that can be pressed. */
export interface TermChoice {
  /** Stable key (the source and the field). */
  key: string;
  item: Item;
  /** The small grey line of the chip: the source (or «Ημερολόγιο» for the days). */
  top: string;
  /** The bold line: «Πλήθος» or the number field. */
  main: string;
  /** The text of the list «+ …» and of the search. */
  label: string;
}

const DAYS: TermChoice = {
  key: 'days',
  item: { t: 'days' },
  top: 'Ημερολόγιο',
  main: 'Μέρες περιόδου',
  label: 'Μέρες περιόδου',
};
/** The count and the sums of one source. A number that is a person field (`src`) is left out: every source would repeat it. */
function sourceChoices(id: SourceId): TermChoice[] {
  const src = SOURCES[id];
  const make = (key: string, main: string, measure: Extract<Item, { t: 'leaf' }>['measure']): TermChoice => ({
    key: id + ':' + key,
    item: { t: 'leaf', source: id, measure },
    top: src.label,
    main,
    label: src.label + ' · ' + main,
  });
  return [
    make('count', 'Πλήθος', { kind: 'count' }),
    ...src.fields
      .filter((f) => f.type === 'num' && !f.src)
      .map((f) => make('sum:' + f.key, f.label, { kind: 'sum', field: f.key })),
  ];
}
const hasDay = (id: SourceId): boolean => SOURCES[id].fields.some((f) => f.key === 'day');

/** Every item for `per`, the days of the period first. */
export function termChoices(per: FieldPer): TermChoice[] {
  const ids = SOURCE_IDS.filter((id) => (per === 'person' ? PERSON_SOURCES.includes(id) : hasDay(id)));
  return [DAYS, ...ids.flatMap(sourceChoices)];
}
/** The items whose words contain `text` (no accents, no case); an empty text keeps all. */
export function searchTerms(all: readonly TermChoice[], text: string): TermChoice[] {
  const want = normGreek(text.trim());
  return want ? all.filter((c) => normGreek(c.label).includes(want)) : [...all];
}
/** The two lines of the chip of an item. A field the catalogue does not know reads as its key. */
export function chipOf(item: Item): { top: string; main: string } {
  if (item.t === 'days') return { top: DAYS.top, main: DAYS.main };
  const src = SOURCES[item.source];
  const m = item.measure;
  if (m.kind === 'count') return { top: src.label, main: 'Πλήθος' };
  const label = src.fields.find((f) => f.key === m.field)?.label ?? m.field;
  const word = m.kind === 'sum' ? label : label + ' (' + m.kind + ')';
  return { top: src.label, main: word };
}
/** The text of an item for the checks: the source for a count, the field for a number, in lower case. */
export function itemNoun(item: Item): string {
  const c = chipOf(item);
  return (item.t === 'leaf' && item.measure.kind === 'count' ? c.top : c.main).toLowerCase();
}
/** 'f' + the next number after the biggest 'f<number>' among the definitions. */
export function nextFieldId(defs: readonly AnaDef[]): string {
  const used = defs.flatMap((d) => (/^f(\d+)$/.test(d.id) ? [+d.id.slice(1)] : []));
  return 'f' + (Math.max(0, ...used) + 1);
}
