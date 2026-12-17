// The five steps of a question: their names, the underlined sentence, and the choices of each step.
//
// Purpose: pure functions. `STEPS`, `sentenceParts` (the question as words, each part with the step it opens),
//   `chipNote`, `markSeen`, and the choices of a step as rows (`whatChoices`, `opChoices`, `splitChoices`,
//   `rangeChoices`, `showChoices`) with a count at the right when it is known, and the reason when a row is off.
// Does NOT: run the question, draw (ui/Step*.tsx) or change the question (edit.ts does; `applySplit` only picks the call).
// Owner layer: renderer/pages/analyses. Why: the steps edit the SAME `Query` as the old sentence, so every change goes
//   through `edit.ts`; a choice that does not fit is a row with its reason, never a row that is missing.
// Covering test: test/analyses-steps.test.ts.
import { dayOrd, daysBetween, type ISODate } from '../../../../core/lib/dates';
import { SOURCES } from '../../../../core/analytics/sources';
import type { ChartKind, DateBy, FieldDef, Query, Table } from '../../../../core/analytics/types';
import { byAsk, rangeAsk, whatAsk } from './askWords';
import { withDim, withDimBy } from './edit';
import { isOwnPick } from './fieldPick';
import { kindButtons, kindOfButton, noFit, shownKind, type KindId } from './view';
import { BY_ORDER, BY_WORDS, dimText, filterText, groupFields, opsFor, QUICK, quickOf, sourceChoices } from './words';

/** The five steps, in the order of the page. */
export const STEPS = [
  { id: 'what', name: 'Τι μετράς' },
  { id: 'only', name: 'Ποιες / Ποιοι' },
  { id: 'split', name: 'Πώς να τις χωρίσω' },
  { id: 'range', name: 'Για πότε' },
  { id: 'show', name: 'Πώς φαίνεται' },
] as const;
/** The index of a step. */
export type StepAt = 0 | 1 | 2 | 3 | 4;

/** One row of a step: radio, label, a note at the right, and `off` = the reason it cannot be chosen. */
export interface Choice {
  key: string;
  label: string;
  note?: string;
  on: boolean;
  off?: string;
}
/** What the counts at the right read: the people (their field values) and the number of rooms of the unit. */
export interface Facts {
  people: readonly object[];
  rooms: number;
  /** The own person fields of the office shown (L3.8); none in «Όλη η Μονάδα». */
  own?: readonly FieldDef[];
}

/** One underlined part of the sentence; a press opens `step`. */
export interface SentencePart {
  step: StepAt;
  text: string;
}
/** The question as parts: «Πόσες υπηρεσίες», «ανά «Θάλαμος»», «από 01/12 ως 15/12», «μόνο …» (words of askWords.ts). */
export function sentenceParts(q: Query): SentencePart[] {
  const only = (q.filters ?? []).map((f) => filterText(q.source, f));
  return [
    { step: 0, text: whatAsk(q) },
    { step: 2, text: byAsk(q) || 'χωρίς χώρισμα' },
    { step: 3, text: rangeAsk(q.range) },
    { step: 1, text: only.length ? 'μόνο ' + only.join(', ') : 'όλα' },
  ];
}

/** The short answer of a step for its chip: «Υπηρεσίες», «όλα», «ανά Θάλαμος», «αυτός ο μήνας», «Στήλες». */
export function chipNote(q: Query, at: StepAt, today: ISODate, chart: ChartKind): string {
  if (at === 0) return SOURCES[q.source].label;
  if (at === 1) return (q.filters ?? []).length ? (q.filters ?? []).length + ' φίλτρα' : 'όλα';
  if (at === 2) return (q.by ?? []).map((d) => dimText(q.source, d)).join(' / ') || 'καθόλου';
  if (at === 3) return QUICK.find((r) => r.id === quickOf(q.range, today))?.label.toLowerCase() ?? 'δικές μου μέρες';
  return showChoices(q, chart).find((c) => c.on)?.label ?? 'αυτόματα';
}
/** The steps the user has opened, plus `at`; a chip shows ✓ for an opened step that is not the open one. */
export const markSeen = (seen: StepAt[], at: StepAt): StepAt[] => (seen.includes(at) ? seen : [...seen, at]);

/** «Τι μετράς»: the sources. */
export const whatChoices = (q: Query): Choice[] =>
  sourceChoices().map((s) => ({ key: s.id, label: s.label, on: s.id === q.source && !isOwnPick(q) }));
/** The operations of the source; a derived one (share, difference from the mean) needs a split. */
export function opChoices(q: Query): Choice[] {
  const derived = new Set(['shareRow', 'shareCol', 'shareTotal', 'diffMean']);
  return opsFor(q.source).map((o) => ({
    key: o.id,
    label: o.label,
    on: o.id === q.measure.kind,
    ...(derived.has(o.id) && !(q.by ?? []).length ? { off: 'χρειάζεται χώρισμα (ανά …)' } : {}),
  }));
}

const WORDS: Record<string, [one: string, many: string]> = {
  rank: ['βαθμός', 'βαθμοί'],
  unit: ['ουλαμός', 'ουλαμοί'],
  room: ['θάλαμος', 'θάλαμοι'],
  essos: ['ΕΣΣΟ', 'ΕΣΣΟ'],
  spec: ['ειδικότητα', 'ειδικότητες'],
};
const countWord = (key: string, n: number): string =>
  n + ' ' + (WORDS[key]?.[n === 1 ? 0 : 1] ?? (n === 1 ? 'τιμή' : 'τιμές'));
const distinct = (people: readonly object[], key: string): number =>
  new Set(people.map((p) => (p as Record<string, unknown>)[key]).filter((v) => v != null && v !== '')).size;
/** Weeks (Monday to Sunday) the range touches. */
const weeksOf = (from: ISODate, to: ISODate): number => {
  // day 0 (1/1/1970) is a Thursday, so `ord + 3` days have passed since the Monday of its week
  const mon = (d: ISODate): number => dayOrd(d) - ((dayOrd(d) + 3) % 7);
  return (mon(to) - mon(from)) / 7 + 1;
};
/** The count at the right of a split row, or undefined when the app cannot know it without asking the worker. */
function splitNote(
  q: Query,
  key: string,
  type: string,
  src: string | undefined,
  cut: DateBy | null,
  facts: Facts,
): string | undefined {
  if (type === 'bool') return '2';
  if (type === 'date') {
    if (key !== 'day' || !cut) return undefined;
    const days = daysBetween(q.range.from, q.range.to);
    if (cut === 'day') return days + ' μέρες';
    if (cut === 'week') return weeksOf(q.range.from, q.range.to) + ' εβδομάδες';
    if (cut === 'month')
      return (
        +q.range.to.slice(5, 7) -
        +q.range.from.slice(5, 7) +
        12 * (+q.range.to.slice(0, 4) - +q.range.from.slice(0, 4)) +
        1 +
        ' μήνες'
      );
    return '7';
  }
  if (key === 'room') return facts.rooms > 0 ? countWord('room', facts.rooms) : undefined;
  return src ? countWord(key, distinct(facts.people, src)) : undefined;
}
const cutKey = (field: string, cut: DateBy): string => field + '|' + cut;

/**
 * «Πώς να τις χωρίσω»: the rows for split number `slot` (0 or 1). A row that cannot be chosen says why: «Γραφείο» only
 * in «Όλη η Μονάδα», a field the other split uses, any row of the second split before the first is chosen.
 */
export function splitChoices(q: Query, slot: 0 | 1, all: boolean, facts: Facts): Choice[] {
  const mine = q.by?.[slot];
  const other = q.by?.[slot === 0 ? 1 : 0];
  const lonely = slot === 1 && !(q.by ?? []).length;
  const none: Choice = {
    key: '',
    label: slot === 0 ? 'Καθόλου, ένας αριθμός' : 'Κανένα δεύτερο χώρισμα',
    on: !mine,
    ...(lonely ? { off: 'διάλεξε πρώτα το πρώτο χώρισμα' } : {}),
  };
  const rows = [...groupFields(q.source, true), ...groupFields(q.source, false, all ? [] : facts.own).filter((f) => f.grp)].flatMap((f): Choice[] => {
    const noOffice = f.key === 'office' && !all ? 'μόνο στην «Όλη η Μονάδα»' : undefined;
    const cuts: (DateBy | null)[] = f.type === 'date' ? BY_ORDER : [null];
    return cuts.map((cut) => {
      // a yes/no field splits in two: «Ανά Με δικές του ώρες» read badly (real-app check 16/12)
      const label =
        f.type === 'bool'
          ? f.label + ': ναι ή όχι'
          : 'Ανά ' + (cut === null ? f.label : f.key === 'day' ? BY_WORDS[cut] : f.label + ' (' + BY_WORDS[cut] + ')');
      const same = other?.field === f.key && (cut === null || (other.by ?? 'day') === cut);
      const off = noOffice ?? (lonely ? 'διάλεξε πρώτα το πρώτο χώρισμα' : same ? 'το έχεις ήδη διαλέξει' : undefined);
      return {
        key: cut === null ? f.key : cutKey(f.key, cut),
        label,
        note: splitNote(q, f.key, f.type, f.src, cut, facts),
        on: !!mine && mine.field === f.key && (cut === null || (mine.by ?? 'day') === cut),
        ...(off ? { off } : {}),
      };
    });
  });
  return [none, ...rows];
}
/** The question after the user picks row `key` of split `slot` ('' = no split; 'field|cut' = a date cut). */
export function applySplit(q: Query, slot: 0 | 1, key: string, own: readonly FieldDef[] = []): Query {
  const [field, cut] = key.split('|');
  const next = withDim(q, slot, field, own);
  return cut ? withDimBy(next, slot, cut as DateBy) : next;
}

/** «Για πότε»: the quick choices with their days, then «Άλλες μέρες» when the range is none of them. */
export function rangeChoices(q: Query, today: ISODate): Choice[] {
  const now = quickOf(q.range, today);
  const days = daysBetween(q.range.from, q.range.to);
  return [
    ...QUICK.map((r) => ({ key: r.id, label: r.label, on: r.id === now })),
    { key: 'own', label: 'Άλλες μέρες', note: now ? undefined : days + ' μέρες', on: !now },
  ];
}

const reasonOf = (tip: string): string => tip.slice(tip.indexOf(': ') + 2);
/** «Πώς φαίνεται»: the charts, the one that is drawn on, and the reason of each that does not fit. */
export function showChoices(q: Query, chart: ChartKind, t?: Table): Choice[] {
  const drawn = shownKind(q, chart, t);
  const tiles = noFit(q, 'tiles');
  // the two looks of the table need the look the answer page keeps: the steps offer the kinds only
  const buttons = kindButtons(q, chart, t).filter((b) => b.id !== 'colour' && b.id !== 'small');
  return [
    { key: 'tiles', label: 'Ένας αριθμός', on: drawn === 'tiles', ...(tiles ? { off: reasonOf(tiles) } : {}) },
    ...buttons.map((b) => ({
      key: b.id,
      label: b.label,
      on: b.on && drawn !== 'tiles',
      note: b.suggested && !b.off ? 'προτείνεται' : undefined,
      ...(b.tip ? { off: reasonOf(b.tip) } : {}),
    })),
  ];
}
/** The chart that a «Πώς φαίνεται» row asks for. */
export const chartOfRow = (key: string): ChartKind => (key === 'tiles' ? 'tiles' : kindOfButton(key as KindId));
