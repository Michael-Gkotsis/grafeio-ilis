// The ready questions of «Αναλύσεις»: the catalogue behind «Νέα ανάλυση» (B1 of the plan, Michael 15/12).
//
// Purpose: `QGROUPS` (the groups of the gallery), `READY` (about 35 questions as plain data), `questionQuery(q, today)`
//   (the question with the days of its span, ending today).
// Does NOT: run a question (query.ts), draw a card or keep a picture (renderer/pages/analyses).
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: a question is plain data (no function), so it is saved, shown and opened in the sentence like any other query.
//   A question uses only sources and field keys that exist: the test runs every one through `checkQuery` and `runQuery`.
// Covering test: test/analytics-questions.test.ts.
import { addDays, type ISODate } from '../lib/dates';
import type { ChartKind, DayRange, Filter, FormulaPart, Measure, Query, SourceId } from './types';

/** The id of a group of the gallery. */
export type QGroupId = 'force' | 'duty' | 'status' | 'exit' | 'arms' | 'cadre' | 'hkai';
/** The groups, in the order of the chips. */
export const QGROUPS: { id: QGroupId; label: string }[] = [
  { id: 'force', label: 'Δύναμη' },
  { id: 'duty', label: 'Υπηρεσίες' },
  { id: 'status', label: 'Καταστάσεις' },
  { id: 'exit', label: 'Έξοδοι' },
  { id: 'arms', label: 'Οπλισμός' },
  { id: 'cadre', label: 'Στελέχη' },
  { id: 'hkai', label: 'ΗΚΑΙ' },
];
/** How many days a question looks at, ending today. */
export type QSpan = 'today' | 'week' | 'month' | 'quarter' | 'year';
/** One ready question: a Greek title, the chart it opens with, its span, and the question without days. */
export interface ReadyQuestion {
  /** Stable: never changes, never reused. */
  id: string;
  group: QGroupId;
  /** A Greek question: «Πόσοι είναι διαθέσιμοι κάθε μέρα;». */
  title: string;
  chart: ChartKind;
  span: QSpan;
  query: Omit<Query, 'range'>;
}

/**
 * The days of `span`, both ends counted: today; the last 7 days; from the 1st of this month; the last 3 months (from the
 * 1st of the month two months back, like the quick choice of the sentence); from 1/1.
 */
export function spanRange(span: QSpan, today: ISODate): DayRange {
  switch (span) {
    case 'today':
      return { from: today, to: today };
    case 'week':
      return { from: addDays(today, -6), to: today };
    case 'month':
      return { from: today.slice(0, 8) + '01', to: today };
    case 'quarter': {
      const m = +today.slice(5, 7) - 3;
      const y = +today.slice(0, 4) + (m < 0 ? -1 : 0);
      return { from: y + '-' + String(((m + 12) % 12) + 1).padStart(2, '0') + '-01', to: today };
    }
    default:
      return { from: today.slice(0, 4) + '-01-01', to: today };
  }
}
/** The question `q` as a full query for the days that end `today`. */
export const questionQuery = (q: ReadyQuestion, today: ISODate): Query => ({
  ...q.query,
  range: spanRange(q.span, today),
});

const count: Measure = { kind: 'count' };
const sum = (field: string): Measure => ({ kind: 'sum', field });
const is = (field: string, value: boolean | string): Filter => ({ op: 'is', field, value });
// «Υπηρεσίες» has a row for every seat, also an empty one: a question about duties DONE counts only seats with a man
const done = { filters: [is('filled', true)] };
// an absence, not an exit (an exit is «away» too, so it would fill the absences of every evening)
const notExit: Filter[] = [is('away', true), { op: 'noneOf', field: 'cat', values: ['Έξοδοι'] }];
const metricSum = (id: string): FormulaPart => ({ m: { kind: 'sum', field: 'value' }, only: [is('metricId', id)] });
const day = (by: 'day' | 'month' | 'weekday') => ({ field: 'day', by });
type Spec = [id: string, group: QGroupId, title: string, chart: ChartKind, span: QSpan, query: ReadyQuestion['query']];
const ask = (
  source: SourceId,
  by: Query['by'],
  extra: { measure?: Measure; filters?: Filter[] } = {},
): ReadyQuestion['query'] => ({
  source,
  measure: extra.measure ?? count,
  ...(by ? { by } : {}),
  ...(extra.filters ? { filters: extra.filters } : {}),
});

const SPECS: Spec[] = [
  // Δύναμη
  ['force-rank', 'force', 'Πόσους στρατιώτες έχουμε ανά βαθμό;', 'bars', 'today', ask('people', [{ field: 'rank' }])],
  [
    'force-room',
    'force',
    'Πόσους στρατιώτες έχει κάθε θάλαμος;',
    'columns',
    'today',
    ask('people', [{ field: 'room' }]),
  ],
  ['force-unit', 'force', 'Πόσοι είναι σε κάθε ουλαμό;', 'bars', 'today', ask('people', [{ field: 'unit' }])],
  ['force-esso', 'force', 'Πόσοι είναι από κάθε ΕΣΣΟ;', 'columns', 'today', ask('people', [{ field: 'essos' }])],
  [
    'force-noweapon',
    'force',
    'Σε ποιους θαλάμους υπάρχουν στρατιώτες χωρίς όπλο;',
    'bars',
    'today',
    ask('people', [{ field: 'room' }], { filters: [is('hasWeapon', false)] }),
  ],
  [
    'force-avail',
    'force',
    'Πόσοι είναι διαθέσιμοι κάθε μέρα;',
    'line',
    'month',
    ask('hkai', [day('day')], { measure: sum('avail') }),
  ],
  [
    'force-absent',
    'force',
    'Πόσοι είναι απόντες κάθε μέρα;',
    'line',
    'month',
    ask('hkai', [day('day')], { measure: sum('apo') }),
  ],
  [
    'force-kol',
    'force',
    'Πόσοι είναι κωλυόμενοι κάθε μέρα;',
    'line',
    'month',
    ask('hkai', [day('day')], { measure: sum('kol') }),
  ],
  // an own measure (L25.7): the armed men of the strength, as a percent of the strength, for each day
  [
    'force-armed-pct',
    'force',
    'Τι ποσοστό της δύναμης είναι ένοπλοι κάθε μέρα;',
    'line',
    'month',
    ask('metrics', [day('day')], {
      measure: { kind: 'formula', a: metricSum('str.armed'), op: 'pct', b: metricSum('str.total') },
    }),
  ],
  // Υπηρεσίες
  [
    'duty-room',
    'duty',
    'Πόσες υπηρεσίες έκανε κάθε θάλαμος;',
    'bars',
    'month',
    ask('duties', [{ field: 'room' }], done),
  ],
  [
    'duty-rank',
    'duty',
    'Πόσες υπηρεσίες έκανε κάθε βαθμός;',
    'bars',
    'month',
    ask('duties', [{ field: 'rank' }], done),
  ],
  [
    'duty-service',
    'duty',
    'Πόσες φορές έγινε κάθε υπηρεσία;',
    'bars',
    'month',
    ask('duties', [{ field: 'service' }], done),
  ],
  [
    'duty-weekday',
    'duty',
    'Ποιες μέρες της εβδομάδας έχουμε περισσότερες υπηρεσίες;',
    'columns',
    'quarter',
    ask('duties', [day('weekday')], done),
  ],
  [
    'duty-armed',
    'duty',
    'Πόσες υπηρεσίες ήταν ένοπλες και πόσες άοπλες;',
    'bars',
    'month',
    ask('duties', [{ field: 'armed' }], done),
  ],
  [
    'duty-empty',
    'duty',
    'Ποιες μέρες έμειναν κενές θέσεις;',
    'map',
    'month',
    ask('duties', [day('day')], { filters: [is('filled', false)] }),
  ],
  [
    'duty-holiday-room',
    'duty',
    'Ποιοι θάλαμοι έκαναν υπηρεσίες σε ΣΚ ή αργίες;',
    'bars',
    'quarter',
    ask('duties', [{ field: 'room' }], { filters: [is('filled', true), is('holiday', true)] }),
  ],
  // Καταστάσεις
  [
    'status-month',
    'status',
    'Πόσες άδειες και ιατρικά έχουμε κάθε μήνα;',
    'stacked',
    'quarter',
    ask('status', [{ field: 'from', by: 'month' }, { field: 'type' }], {
      filters: [{ op: 'oneOf', field: 'cat', values: ['Άδειες', 'Ιατρικά'] }],
    }),
  ],
  [
    'status-today',
    'status',
    'Ποιοι είναι απόντες σήμερα, ανά είδος;',
    'bars',
    'today',
    ask('status', [{ field: 'type' }], { filters: notExit }),
  ],
  [
    'status-pun',
    'status',
    'Τι ποινές δόθηκαν φέτος;',
    'bars',
    'year',
    ask('status', [{ field: 'kind' }], { filters: [is('cat', 'Ποινές')] }),
  ],
  [
    'status-days-room',
    'status',
    'Πόσες μέρες απουσίας είχε κάθε θάλαμος;',
    'bars',
    'month',
    ask('status', [{ field: 'room' }], { measure: sum('days'), filters: notExit }),
  ],
  [
    'request-type',
    'status',
    'Τι άδειες ζητήθηκαν φέτος;',
    'bars',
    'year',
    ask('requests', [{ field: 'leaveType' }], { filters: [is('isLeave', true)] }),
  ],
  [
    'request-answer',
    'status',
    'Πώς απαντήθηκαν οι αιτήσεις;',
    'bars',
    'quarter',
    ask('requests', [{ field: 'decision' }]),
  ],
  // Έξοδοι
  ['exit-type', 'exit', 'Τι είδους έξοδοι έγιναν;', 'bars', 'month', ask('exits', [{ field: 'type' }])],
  [
    'exit-weekday',
    'exit',
    'Ποιες μέρες της εβδομάδας βγαίνουν περισσότεροι;',
    'columns',
    'quarter',
    ask('exits', [day('weekday')]),
  ],
  ['exit-day', 'exit', 'Πόσοι βγήκαν κάθε μέρα;', 'line', 'month', ask('exits', [day('day')])],
  [
    'exit-dn-room',
    'exit',
    'Ποιοι θάλαμοι έχουν τις περισσότερες ΔΝ;',
    'bars',
    'quarter',
    ask('exits', [{ field: 'room' }], { filters: [is('type', 'Εξοδούχος με ΔΝ')] }),
  ],
  // Οπλισμός
  ['arms-state', 'arms', 'Σε ποια κατάσταση είναι ο οπλισμός;', 'bars', 'today', ask('assets', [{ field: 'state' }])],
  [
    'arms-cat',
    'arms',
    'Πόσα είδη έχουμε σε κάθε κατηγορία του μητρώου;',
    'bars',
    'today',
    ask('assets', [{ field: 'cat' }]),
  ],
  [
    'arms-moves',
    'arms',
    'Γιατί βγήκαν όπλα αυτόν τον μήνα;',
    'bars',
    'month',
    ask('weaponMoves', [{ field: 'reason' }]),
  ],
  [
    'arms-km',
    'arms',
    'Πόσα χιλιόμετρα έχει κάθε τύπος οχήματος;',
    'bars',
    'today',
    ask('assets', [{ field: 'type' }], { measure: sum('km'), filters: [is('catKind', 'Οχήματα')] }),
  ],
  // Στελέχη
  ['cadre-rank', 'cadre', 'Πόσα στελέχη έχουμε ανά βαθμό;', 'bars', 'today', ask('cadre', [{ field: 'rank' }])],
  ['cadre-abs', 'cadre', 'Τι απουσίες είχαν τα στελέχη;', 'bars', 'quarter', ask('cadreAbs', [{ field: 'kind' }])],
  [
    'cadre-duty',
    'cadre',
    'Πόσες φορές έγινε κάθε υπηρεσία στελεχών;',
    'bars',
    'month',
    ask('cadreDuties', [{ field: 'service' }]),
  ],
  // ΗΚΑΙ
  [
    'hkai-total',
    'hkai',
    'Πόση ήταν η δύναμη κάθε μέρα;',
    'line',
    'month',
    ask('hkai', [day('day')], { measure: sum('total') }),
  ],
  [
    'hkai-map',
    'hkai',
    'Ποιες μέρες είχαμε τους λιγότερους διαθέσιμους;',
    'map',
    'month',
    ask('hkai', [day('day')], { measure: sum('avail') }),
  ],
  [
    'hkai-guards',
    'hkai',
    'Πόσα άτομα ήταν σε υπηρεσία κάθε μέρα;',
    'line',
    'month',
    ask('hkai', [day('day')], { measure: sum('guardsN') }),
  ],
  ['hkai-papers', 'hkai', 'Ποια χαρτιά βγήκαν και πόσες φορές;', 'bars', 'month', ask('papers', [{ field: 'paper' }])],
];

/** Every ready question, in the order of the gallery. */
export const READY: ReadyQuestion[] = SPECS.map(([id, group, title, chart, span, query]) => ({
  id,
  group,
  title,
  chart,
  span,
  query,
}));
