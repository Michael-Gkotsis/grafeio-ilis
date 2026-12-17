// The catalogue of measures of «Αναλύσεις» version A «Μεγέθη»: the numbers the app offers to follow.
//
// Purpose: `MEASURES` (about 28 `MeasureDef`, ids 'cat:<slug>', in the groups of `QGROUPS`), each a number over time or
//   one number, never a ranking, made from the same sources and filters as the ready questions (questions.ts).
// Does NOT: run a query (query.ts), store anything (the catalogue is code: a tile points to a 'cat:…' id) or set a
//   limit (the user sets limits: `limit` is never set here). The helpers are in measureUse.ts.
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: a measure is plain data, like a ready question, so a later screen draws, splits and saves it with no new
//   code. Only sources and field keys that exist are used: the test runs every one through `checkQuery` and `runQuery`.
//   An id never changes and is never reused (a saved tile points to it).
// Covering test: test/analytics-defs.test.ts.
import { WITH_CADRE } from './withCadre';
import type { BaseQuery, MeasureDef } from './defs';
import type { QGroupId } from './questions';
import type { Filter, Measure, SourceId } from './types';

const count: Measure = { kind: 'count' };
const sum = (field: string): Measure => ({ kind: 'sum', field });
const is = (field: string, value: boolean | string): Filter => ({ op: 'is', field, value });
// «Υπηρεσίες» has a row for every seat, also an empty one: a number about duties DONE counts only seats with a man
const filled = is('filled', true);
// an absence, not an exit (an exit is «away» too, so it would fill the absences of every evening)
const notExit: Filter[] = [is('away', true), { op: 'noneOf', field: 'cat', values: ['Έξοδοι'] }];
const base = (source: SourceId, measure: Measure = count, filters?: Filter[]): BaseQuery => ({
  source,
  measure,
  ...(filters ? { filters } : {}),
});
const HKAI_TOTAL = base('hkai', sum('total'));
const ROOM_RANK = ['room', 'rank'];

type Spec = [
  slug: string,
  group: QGroupId,
  name: string,
  per: 'day' | 'period',
  good: 'up' | 'down' | 'mid',
  meaning: string,
  base: BaseQuery,
  more?: { partOf?: BaseQuery; splits?: string[]; why?: string },
];
const SPECS: Spec[] = [
  // Δύναμη
  ['total', 'force', 'Δύναμη' + WITH_CADRE, 'day', 'mid', 'Όσοι είναι στη δύναμη, όπως στην ΗΚΑΙ στις 08:00.', HKAI_TOTAL],
  [
    'avail',
    'force',
    'Διαθέσιμοι' + WITH_CADRE,
    'day',
    'up',
    'Η δύναμη χωρίς τους απόντες και τους κωλυόμενους, όπως στην ΗΚΑΙ στις 08:00, ως ποσοστό της δύναμης.',
    base('hkai', sum('avail')),
    { partOf: HKAI_TOTAL },
  ],
  [
    'absent',
    'force',
    'Απόντες' + WITH_CADRE,
    'day',
    'down',
    'Όσοι λείπουν από τη δύναμη, όπως στην ΗΚΑΙ στις 08:00.',
    base('hkai', sum('apo')),
  ],
  [
    'kol',
    'force',
    'Κωλυόμενοι' + WITH_CADRE,
    'day',
    'down',
    'Όσοι είναι στη δύναμη αλλά κωλύονται (ιατρικά, ποινές…), όπως στην ΗΚΑΙ στις 08:00.',
    base('hkai', sum('kol')),
  ],
  [
    'noweapon',
    'force',
    'Στρατιώτες χωρίς όπλο',
    'period',
    'down',
    'Οι στρατιώτες της δύναμης που δεν έχουν αριθμό όπλου, την τελευταία μέρα του διαστήματος.',
    base('people', count, [is('active', true), is('hasWeapon', false)]),
    { splits: ['room'] },
  ],
  // Υπηρεσίες
  [
    'duties',
    'duty',
    'Υπηρεσίες',
    'period',
    'mid',
    'Πόσες θέσεις υπηρεσίας έγιναν από άτομο μέσα στο διάστημα.',
    base('duties', count, [filled]),
    { splits: ROOM_RANK },
  ],
  [
    'empty-seats',
    'duty',
    'Κενές θέσεις',
    'day',
    'down',
    'Πόσες θέσεις υπηρεσίας δεν έχουν άτομο κάθε μέρα.',
    base('duties', count, [is('filled', false)]),
  ],
  [
    'duties-armed',
    'duty',
    'Ένοπλες υπηρεσίες',
    'period',
    'mid',
    'Πόσες υπηρεσίες με όπλο έγιναν μέσα στο διάστημα.',
    base('duties', count, [filled, is('armed', true)]),
    { splits: ROOM_RANK },
  ],
  [
    'duties-holiday',
    'duty',
    'Υπηρεσίες σε ΣΚ ή αργίες',
    'period',
    'mid',
    'Πόσες υπηρεσίες έγιναν Σάββατο, Κυριακή ή αργία μέσα στο διάστημα.',
    base('duties', count, [filled, is('holiday', true)]),
    { splits: ROOM_RANK },
  ],
  [
    'guards',
    'duty',
    'Άτομα σε υπηρεσία',
    'day',
    'mid',
    'Πόσα άτομα είναι σε υπηρεσία κάθε μέρα, όπως στην ΗΚΑΙ.',
    base('hkai', sum('guardsN')),
  ],
  // Καταστάσεις
  [
    'leave-days',
    'status',
    'Μέρες άδειας',
    'period',
    'mid',
    'Πόσες μέρες άδειας είχαν οι στρατιώτες μέσα στο διάστημα.',
    base('status', sum('days'), [is('cat', 'Άδειες')]),
    { splits: ROOM_RANK, why: 'label' },
  ],
  [
    'medical-days',
    'status',
    'Μέρες ιατρικών',
    'period',
    'down',
    'Πόσες μέρες με ιατρικό (νοσοκομείο, ρεπό, ΕΥ…) είχαν οι στρατιώτες μέσα στο διάστημα.',
    base('status', sum('days'), [is('cat', 'Ιατρικά')]),
    { splits: ROOM_RANK, why: 'label' },
  ],
  [
    'absent-days',
    'status',
    'Μέρες απουσίας',
    'period',
    'down',
    'Πόσες μέρες απουσίας (όχι έξοδοι) είχαν οι στρατιώτες μέσα στο διάστημα.',
    base('status', sum('days'), notExit),
    { splits: ROOM_RANK, why: 'type' },
  ],
  [
    'penalties',
    'status',
    'Ποινές',
    'period',
    'down',
    'Πόσες ποινές ίσχυαν μέσα στο διάστημα.',
    base('status', count, [is('cat', 'Ποινές')]),
    { splits: ROOM_RANK, why: 'label' },
  ],
  [
    'requests-wait',
    'status',
    'Αιτήσεις που περιμένουν',
    'period',
    'down',
    'Πόσες αιτήσεις δεν έχουν ακόμα απάντηση.',
    base('requests', count, [is('decision', 'Περιμένει')]),
  ],
  [
    'requests-leave',
    'status',
    'Αιτήσεις αδειών',
    'period',
    'mid',
    'Πόσες αιτήσεις για άδεια έγιναν μέσα στο διάστημα.',
    base('requests', count, [is('isLeave', true)]),
  ],
  // Έξοδοι
  [
    'exits',
    'exit',
    'Έξοδοι',
    'day',
    'mid',
    'Πόσοι βγήκαν έξω κάθε μέρα (εξοδούχοι και ΔΝ).',
    base('exits'),
    { splits: ROOM_RANK, why: 'type' },
  ],
  [
    'exits-dn',
    'exit',
    'Έξοδοι με ΔΝ',
    'day',
    'mid',
    'Πόσοι βγήκαν με ΔΝ κάθε μέρα.',
    base('exits', count, [is('type', 'Εξοδούχος με ΔΝ')]),
    { splits: ROOM_RANK },
  ],
  [
    'exits-all',
    'exit',
    'Έξοδοι μέσα στο διάστημα',
    'period',
    'mid',
    'Πόσες έξοδοι έγιναν συνολικά μέσα στο διάστημα.',
    base('exits'),
    { splits: ROOM_RANK },
  ],
  // Οπλισμός
  [
    'weapons-out',
    'arms',
    'Όπλα που βγήκαν και δεν γύρισαν',
    'period',
    'down',
    'Πόσα όπλα βγήκαν από τον οπλοβαστό μέσα στο διάστημα και δεν έχουν γυρίσει.',
    base('weaponMoves', count, [is('open', true)]),
    { splits: ROOM_RANK, why: 'reason' },
  ],
  [
    'weapon-moves',
    'arms',
    'Κινήσεις όπλων',
    'period',
    'mid',
    'Πόσες φορές βγήκε όπλο από τον οπλοβαστό μέσα στο διάστημα.',
    base('weaponMoves'),
    { splits: ROOM_RANK, why: 'reason' },
  ],
  [
    'vehicle-km',
    'arms',
    'Χιλιόμετρα οχημάτων',
    'period',
    'mid',
    'Τα χιλιόμετρα που έχουν όλα τα οχήματα του μητρώου.',
    base('assets', sum('km'), [is('catKind', 'Οχήματα')]),
  ],
  // Στελέχη
  [
    'cadre-n',
    'cadre',
    'Στελέχη',
    'period',
    'mid',
    'Πόσα στελέχη είναι στη δύναμη.',
    base('cadre', count, [is('active', true)]),
    { splits: ['rank'] },
  ],
  [
    'cadre-away',
    'cadre',
    'Στελέχη απόντες',
    'period',
    'down',
    'Πόσα στελέχη ήταν απόντα (άδεια, νοσοκομείο, ΕΥ…) μέσα στο διάστημα, χωρίς το «Δεν θέλει υπηρεσία».',
    // people, not records: one officer with two leaves counts 1
    base('cadreAbs', { kind: 'distinct', field: '$who' }, [
      { op: 'noneOf', field: 'kind', values: ['Δεν θέλει υπηρεσία'] },
    ]),
    { splits: ['rank'], why: 'kind' },
  ],
  [
    'cadre-duties',
    'cadre',
    'Υπηρεσίες στελεχών',
    'period',
    'mid',
    'Πόσες υπηρεσίες έκαναν τα στελέχη μέσα στο διάστημα.',
    base('cadreDuties'),
    { splits: ['rank'], why: 'service' },
  ],
  // ΗΚΑΙ
  [
    'papers',
    'hkai',
    'Χαρτιά που βγήκαν',
    'period',
    'up',
    'Πόσα χαρτιά (ΗΚΑΙ, Υπηρεσίες, Εξοδούχοι…) βγήκαν μέσα στο διάστημα.',
    base('papers'),
  ],
];

/** The catalogue, in the order of the groups. */
export const MEASURES: MeasureDef[] = SPECS.map(([slug, group, name, per, good, meaning, query, more]) => ({
  id: 'cat:' + slug,
  kind: 'measure',
  name,
  group,
  meaning,
  base: query,
  per,
  ...(more?.partOf ? { partOf: more.partOf } : {}),
  good,
  ...(more?.splits ? { splits: more.splits } : {}),
  ...(more?.why ? { why: more.why } : {}),
}));
