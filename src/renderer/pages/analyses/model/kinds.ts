// The six kinds of question of the start page «Τι θέλεις να μάθεις;» and the question each one starts with.
//
// Purpose: `KINDS` (mark, title and example of each card) and `kindQuery(id, today)` (the starting question and chart
//   of a kind). The user then changes every part of it in the steps. «Ποιοι…» is the exception (L25.14b): `startKind` opens the
//   «Πίνακας ατόμων» for it (model/peopleDef.ts), so its query here is only the count behind it, used by the test.
// Does NOT: run the question (useAnalysis.ts) or draw the cards (ui/KindCards.tsx).
// Owner layer: renderer/pages/analyses. Why: a kind is only a starting point, plain data on sources and fields that
//   exist (the test runs each through `checkQuery`); «Ποιοι…» starts with a number and its «Ποιοι είναι» list, because
//   a name is never a group (no name field in the engine).
// Covering test: test/analyses-steps.test.ts.
import type { ISODate } from '../../../../core/lib/dates';
import type { ChartKind, Filter, Query } from '../../../../core/analytics/types';
import { quickRange } from './words';

/** The id of a kind. */
export type AskKind = 'howMany' | 'howOften' | 'howLong' | 'fair' | 'when' | 'who';
/** One card of the start page. */
export interface KindDef {
  id: AskKind;
  /** One or two characters, drawn in the round mark of the card (no emoji). */
  mark: string;
  title: string;
  example: string;
}

/** The six cards, in the order of the mockup. */
export const KINDS: KindDef[] = [
  {
    id: 'howMany',
    mark: '#',
    title: 'Πόσοι είναι…',
    example: 'Άτομα σε μια μέρα ή κάθε μέρα: διαθέσιμοι, απόντες, σε άδεια, ένοπλοι, ανά θάλαμο.',
  },
  {
    id: 'howOften',
    mark: '×',
    title: 'Πόσες φορές…',
    example: 'Υπηρεσίες, έξοδοι, ΔΝ, ποινές, αιτήσεις, κινήσεις όπλων σε ένα διάστημα.',
  },
  {
    id: 'howLong',
    mark: '⌚',
    title: 'Πόσες μέρες…',
    example: 'Μέρες άδειας, νοσοκομείου, ποινής: ανά θάλαμο ή είδος.',
  },
  {
    id: 'fair',
    mark: '=',
    title: 'Μοιράζονται ίσια;',
    example: 'Ποιος θάλαμος κάνει περισσότερες ή λιγότερες υπηρεσίες από τον μέσο όρο, και πόσο.',
  },
  {
    id: 'when',
    mark: '▦',
    title: 'Πότε…',
    example: 'Ποιες μέρες ή μήνες είχαμε λίγους διαθέσιμους, κενές θέσεις, πολλές εξόδους.',
  },
  {
    id: 'who',
    mark: '≡',
    title: 'Ποιοι…',
    example: 'Λίστα ανθρώπων: χωρίς όπλο, χωρίς θάλαμο, σε άδεια.',
  },
];

const is = (field: string, value: boolean | string): Filter => ({ op: 'is', field, value });
// an absence, not an exit (an exit is «away» too, so it would fill the absences of every evening)
const NOT_EXIT: Filter[] = [is('away', true), { op: 'noneOf', field: 'cat', values: ['Έξοδοι'] }];

type Start = Omit<Query, 'range'> & { chart: ChartKind };
const STARTS: Record<AskKind, Start> = {
  // people on each day: the available ones of the ΗΚΑΙ count
  howMany: {
    source: 'hkai',
    measure: { kind: 'sum', field: 'avail' },
    by: [{ field: 'day', by: 'day' }],
    chart: 'line',
  },
  // events in the period: the duties done, by service
  howOften: {
    source: 'duties',
    measure: { kind: 'count' },
    by: [{ field: 'service' }],
    filters: [is('filled', true)],
    chart: 'bars',
  },
  // days of an absence, by room
  howLong: {
    source: 'status',
    measure: { kind: 'sum', field: 'days' },
    by: [{ field: 'room' }],
    filters: NOT_EXIT,
    chart: 'bars',
  },
  // the same count as the mean of its group: how far each room is from the mean
  fair: {
    source: 'duties',
    measure: { kind: 'diffMean', of: { kind: 'count' } },
    by: [{ field: 'room' }],
    filters: [is('filled', true)],
    chart: 'bars',
  },
  // a split in time: the days that kept seats empty
  when: {
    source: 'duties',
    measure: { kind: 'count' },
    by: [{ field: 'day', by: 'day' }],
    filters: [is('filled', false)],
    chart: 'map',
  },
  // the number of people (the card itself opens the table of people, L25.14b)
  who: { source: 'people', measure: { kind: 'count' }, filters: [is('hasWeapon', false)], chart: 'tiles' },
};

/** The question a kind starts with, for this month up to `today`, and the chart it opens with. */
export function kindQuery(id: AskKind, today: ISODate): { q: Query; chart: ChartKind } {
  const { chart, ...rest } = STARTS[id];
  return { q: { ...rest, range: quickRange('month', today) }, chart };
}
