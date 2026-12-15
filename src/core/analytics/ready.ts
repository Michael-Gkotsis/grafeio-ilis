// The six ready analyses of «Αναλύσεις» (L25.5, Michael 15/12): a page of parts, each part one question or one table.
//
// Purpose: `READY_SETS` (6 sets as plain data), `readySet(id)`, `partsOf(set, all)` (the parts shown in a scope) and
//   `partQuery(part, today, all)` (the full query of a part: the days of its span, and the office as first group in
//   «Όλη η Μονάδα» for a part marked `byOffice`).
// Does NOT: run a query (query.ts), build the table of the special parts (renderer/pages/analyses/model/readyView.ts)
//   or draw anything.
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: a part is plain data (no function), like a ready question, so «Άνοιξε στην επεξεργασία» opens it in the sentence
//   and the Excel gets the same table the screen shows. Every part must work on ONE company too: the office group is
//   added only in «Όλη η Μονάδα», and only for a source that has the field `office` (the ΗΚΑΙ days have none).
// Covering test: test/analytics-ready.test.ts.
import type { ISODate } from '../lib/dates';
import { spanRange, type QSpan } from './questions';
import { fieldIn, SOURCES } from './sources';
import type { ChartKind, Dim, Filter, Measure, Query } from './types';

/** A part that asks a question: `byOffice` = in «Όλη η Μονάδα» the office is the first group. */
export interface QueryPart {
  id: string;
  title: string;
  chart: ChartKind;
  span: QSpan;
  query: Omit<Query, 'range'>;
  byOffice?: true;
}
/** A part that is a table made by the screen: the offices and their numbers, or the day of the data of each office. */
export interface SpecialPart {
  id: string;
  title: string;
  kind: 'strength' | 'freshness';
}
/** One part of a ready analysis. */
export type ReadyPart = QueryPart | SpecialPart;
/** One ready analysis: a title, the sentence of what it answers, and its parts in order. */
export interface ReadySet {
  /** Stable: never changes, never reused. */
  id: string;
  title: string;
  line: string;
  parts: ReadyPart[];
}

/** True for a part that is a table of the screen, not a question. */
export const isSpecial = (p: ReadyPart): p is SpecialPart => 'kind' in p;

const count: Measure = { kind: 'count' };
const sum = (field: string): Measure => ({ kind: 'sum', field });
const is = (field: string, value: boolean | string | null): Filter => ({ op: 'is', field, value });
const done = is('filled', true);
// an absence, not an exit (an exit is «away» too, so it would fill the absences of every evening)
const notExit: Filter[] = [is('away', true), { op: 'noneOf', field: 'cat', values: ['Έξοδοι'] }];
const day: Dim = { field: 'day', by: 'day' };
const q = (source: Query['source'], by: Dim[] | undefined, measure: Measure, filters?: Filter[]) => ({
  source,
  measure,
  ...(by ? { by } : {}),
  ...(filters ? { filters } : {}),
});

/** The six ready analyses, in the order of the gallery. */
export const READY_SETS: ReadySet[] = [
  {
    id: 'strength',
    title: 'Δύναμη και στελέχωση',
    line: 'Πόσοι είμαστε, πώς μοιράζεται η δύναμη και πόσοι είναι διαθέσιμοι.',
    parts: [
      { id: 'strength-table', title: 'Δύναμη ανά γραφείο', kind: 'strength' },
      {
        id: 'strength-cadre',
        title: 'Στελέχη ανά γραμμή ΗΚΑΙ',
        chart: 'bars',
        span: 'today',
        query: q('cadre', [{ field: 'hkRow' }], count),
        byOffice: true,
      },
      {
        id: 'strength-rank',
        title: 'Στρατιώτες ανά βαθμό',
        chart: 'bars',
        span: 'today',
        query: q('people', [{ field: 'rank' }], count),
        byOffice: true,
      },
      {
        id: 'strength-avail',
        title: 'Διαθέσιμοι κάθε μέρα',
        chart: 'line',
        span: 'month',
        query: q('hkai', [day], sum('avail')),
      },
    ],
  },
  {
    id: 'fair',
    title: 'Δικαιοσύνη υπηρεσιών',
    line: 'Ποιοι θάλαμοι κάνουν περισσότερες ή λιγότερες υπηρεσίες από τον μέσο όρο.',
    parts: [
      {
        id: 'fair-room',
        title: 'Διαφορά από τον μέσο όρο ανά θάλαμο',
        chart: 'bars',
        span: 'month',
        query: q('duties', [{ field: 'room' }], { kind: 'diffMean', of: count }, [done]),
      },
      {
        id: 'fair-weekend',
        title: 'Υπηρεσίες ανά θάλαμο, καθημερινές και ΣΚ',
        chart: 'stacked',
        span: 'month',
        query: q('duties', [{ field: 'room' }, { field: 'weekend' }], count, [done]),
      },
      {
        id: 'fair-service',
        title: 'Υπηρεσίες ανά είδος, ένοπλες και άοπλες',
        chart: 'table',
        span: 'month',
        query: q('duties', [{ field: 'service' }, { field: 'armed' }], count, [done]),
      },
      {
        id: 'fair-holiday',
        title: 'Υπηρεσίες σε ΣΚ και αργίες ανά θάλαμο',
        chart: 'bars',
        span: 'quarter',
        query: q('duties', [{ field: 'room' }], count, [done, is('holiday', true)]),
        byOffice: true,
      },
    ],
  },
  {
    id: 'load',
    title: 'Χάρτης φόρτου και ετοιμότητας',
    line: 'Ποιες μέρες έχουμε λίγους διαθέσιμους, κενές θέσεις ή πολλές εξόδους.',
    parts: [
      {
        id: 'load-avail',
        title: 'Διαθέσιμοι κάθε μέρα',
        chart: 'map',
        span: 'quarter',
        query: q('hkai', [day], sum('avail')),
      },
      {
        id: 'load-empty',
        title: 'Κενές θέσεις κάθε μέρα',
        chart: 'map',
        span: 'quarter',
        query: q('duties', [day], count, [is('filled', false)]),
      },
      {
        id: 'load-exits',
        title: 'Έξοδοι κάθε μέρα',
        chart: 'line',
        span: 'month',
        query: q('exits', [day], count),
      },
    ],
  },
  {
    id: 'pool',
    title: 'Ένοπλοι, άοπλοι και ειδικότητες',
    line: 'Ποιοι έχουν όπλο, τι ειδικότητες έχουμε και σε τι κατάσταση είναι ο οπλισμός.',
    parts: [
      {
        id: 'pool-si',
        title: 'Στρατιώτες ανά Σ.Ι., με και χωρίς όπλο',
        chart: 'stacked',
        span: 'today',
        query: q('people', [{ field: 'si' }, { field: 'hasWeapon' }], count),
        byOffice: true,
      },
      {
        id: 'pool-spec',
        title: 'Στρατιώτες ανά Ο/Σ',
        chart: 'bars',
        span: 'today',
        query: q('people', [{ field: 'spec' }], count),
        byOffice: true,
      },
      {
        id: 'pool-eid',
        title: 'Στρατιώτες ανά ειδικότητα',
        chart: 'bars',
        span: 'today',
        query: q('people', [{ field: 'eid' }], count),
      },
      {
        id: 'pool-weapons',
        title: 'Οπλισμός ανά κατάσταση',
        chart: 'table',
        span: 'today',
        query: q('assets', [{ field: 'state' }], count),
      },
    ],
  },
  {
    id: 'absent',
    title: 'Απουσίες, άδειες και ποινές',
    line: 'Πόσες μέρες λείπουν οι άνδρες, ανά είδος απουσίας, θάλαμο και ποινή.',
    parts: [
      {
        id: 'absent-month',
        title: 'Μέρες απουσίας ανά μήνα και είδος',
        chart: 'stacked',
        span: 'quarter',
        query: q('status', [{ field: 'from', by: 'month' }, { field: 'cat' }], sum('days'), notExit),
      },
      {
        id: 'absent-room',
        title: 'Μέρες απουσίας ανά θάλαμο',
        chart: 'bars',
        span: 'month',
        query: q('status', [{ field: 'room' }], sum('days'), notExit),
        byOffice: true,
      },
      {
        id: 'absent-pun',
        title: 'Ποινές ανά είδος',
        chart: 'bars',
        span: 'year',
        query: q('status', [{ field: 'kind' }], count, [is('cat', 'Ποινές')]),
      },
      {
        id: 'absent-cadre',
        title: 'Απουσίες στελεχών ανά είδος',
        chart: 'bars',
        span: 'month',
        query: q('cadreAbs', [{ field: 'kind' }], count),
      },
    ],
  },
  {
    id: 'quality',
    title: 'Έλεγχος στοιχείων',
    line: 'Τι λείπει από τις καρτέλες των στρατιωτών, και πόσο νέα είναι τα στοιχεία κάθε γραφείου.',
    parts: [
      {
        id: 'quality-room',
        title: 'Στρατιώτες χωρίς θάλαμο',
        chart: 'tiles',
        span: 'today',
        query: q('people', undefined, count, [is('room', null)]),
      },
      {
        id: 'quality-esso',
        title: 'Στρατιώτες χωρίς ΕΣΣΟ',
        chart: 'tiles',
        span: 'today',
        query: q('people', undefined, count, [is('essos', null)]),
      },
      {
        id: 'quality-weapon',
        title: 'Στρατιώτες χωρίς αριθμό όπλου',
        chart: 'tiles',
        span: 'today',
        query: q('people', undefined, count, [is('hasWeapon', false)]),
      },
      { id: 'quality-fresh', title: 'Στοιχεία κάθε γραφείου', kind: 'freshness' },
    ],
  },
];

/** The ready analysis `id`, or undefined. */
export const readySet = (id: string): ReadySet | undefined => READY_SETS.find((s) => s.id === id);

/** The parts shown in a scope: «Στοιχεία κάθε γραφείου» (`freshness`) only in «Όλη η Μονάδα». */
export const partsOf = (set: ReadySet, all: boolean): ReadyPart[] =>
  set.parts.filter((p) => !(isSpecial(p) && p.kind === 'freshness' && !all));

/** The groups with the office first: the part's own first group moves to the second place, a third is dropped. */
const withOffice = (by: Dim[] | undefined): Dim[] => [{ field: 'office' }, ...(by ?? []).slice(0, 1)];

/**
 * The full query of a part for the days that end `today`; null for a special part (a table made by the screen).
 * @param all «Όλη η Μονάδα»: a part with `byOffice` gets the office as its first group (only when the source has the field)
 */
export function partQuery(part: ReadyPart, today: ISODate, all: boolean): Query | null {
  if (isSpecial(part)) return null;
  const office = all && part.byOffice && !!fieldIn(SOURCES[part.query.source], 'office');
  const by = office ? withOffice(part.query.by) : part.query.by;
  return { ...part.query, ...(by ? { by } : {}), range: spanRange(part.span, today) };
}
