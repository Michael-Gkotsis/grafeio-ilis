// More day columns: «Δύναμη», «Υπηρεσίες», «Άδειες», «Καταστάσεις» and «Ιατρικά».
//
// Purpose: `moreDayColumns()`.
// Does NOT: count strength, statuses or seats itself: the numbers come from `metricsOf`.
// Owner layer: core/tableview (pure). Texts: the approved list of the page (Michael).
// Covering tests: test/tableview-catalogue-equality.test.ts, test/tableview-catalogue-who.test.ts.
import { departureOn } from '../people/strengthDay';
import { TYPES, type TypeKey } from '../model/status';
import { daySet, dayNum, type Spec } from './colHelpers';
import { AHEAD_TEXT, PAGE } from './columnsMeta';
import type { ColDef } from './colDef';
import type { DayCtx } from './ctx';
import { statusReason, seatReason } from './reasons';

/** A set column of the measure `id`. */
const metric = (x: Spec, more: Partial<ColDef> = {}): ColDef => ({ ...daySet(x, (c) => c.set(x.id)), ...more });

const strengthMore = (): ColDef[] => {
  const s = (
    id: string,
    name: string,
    pctName: string,
    means: string,
    how: string,
    not?: string,
    page: Spec['page'] = PAGE.strength,
    clock = true,
  ): Spec => ({ id, name, pctName, section: 'Δύναμη', means, how, ...(not ? { not } : {}), page, clock });
  return [
    metric(
      s(
        'str.inside',
        'Μέσα στο στρατόπεδο',
        'Ποσοστό μέσα στο στρατόπεδο',
        'Όσοι δεν λείπουν από το στρατόπεδο',
        'Παρόντες και κωλυόμενοι μαζί',
        'Τα στελέχη',
      ),
    ),
    metric(
      s(
        'str.armed',
        'Ένοπλοι (Σ.Ι.)',
        'Ποσοστό ενόπλων (Σ.Ι.)',
        'Οι στρατιώτες που η Σ.Ι. τους αφήνει να έχουν όπλο',
        'Όλη η δύναμη χωρίς όσους έχουν άοπλη Σ.Ι. Μετρούν και όσοι δεν έχουν Σ.Ι. Το ΕΑ και το ΕΟ της μέρας δεν αλλάζουν τον αριθμό',
        undefined,
        PAGE.people,
        false,
      ),
    ),
    metric(
      s(
        'str.unarmed',
        'Άοπλοι (Σ.Ι.)',
        'Ποσοστό αόπλων (Σ.Ι.)',
        'Οι στρατιώτες που η Σ.Ι. τους δεν τους αφήνει να έχουν όπλο',
        'Όσοι έχουν Σ.Ι. που οι Ρυθμίσεις γράφουν ως άοπλη. Το ΕΑ και το ΕΟ της μέρας δεν αλλάζουν τον αριθμό',
        undefined,
        PAGE.people,
        false,
      ),
    ),
    dayNum(
      {
        id: 'str.all',
        name: 'Στρατιώτες και στελέχη',
        pctName: 'Ποσοστό στρατιωτών και στελεχών',
        section: 'Δύναμη',
        means: 'Όλη η δύναμη μαζί με τα στελέχη',
        how: 'Οι στρατιώτες της μέρας και τα στελέχη που είναι τώρα στη δύναμη',
        page: PAGE.strength,
        clock: true,
      },
      (c) => c.size('str.all'),
    ),
    ...flow(),
  ];
};

/** Who came and who left on a day. */
const flow = (): ColDef[] => [
  daySet(
    {
      id: 'flow.in',
      name: 'Ήρθαν στη δύναμη',
      section: 'Δύναμη',
      means: 'Οι στρατιώτες που ήρθαν στη μονάδα εκείνη τη μέρα',
      how: 'Η μέρα «Ήρθε στις» της καρτέλας τους',
      not: 'Τα στελέχη',
      page: PAGE.people,
    },
    (c) => new Set(c.c.s.people.filter((p) => p.inOn === c.d).map((p) => p.id)),
  ),
  daySet(
    {
      id: 'flow.out',
      name: 'Έφυγαν από τη δύναμη',
      section: 'Δύναμη',
      means: 'Οι στρατιώτες που βγήκαν από τη δύναμη εκείνη τη μέρα',
      how: 'Η μέρα που γράφτηκε στο «Εκτός δύναμης…»',
      not: 'Όσους έχουν μόνο υπολογισμένη μέρα απόλυσης',
      page: PAGE.moves,
      noCut: true,
    },
    leftOn,
  ),
];

/** The soldiers who left the strength on the day: a done `out` move that did not keep them, or their day out. */
const leftOn = (c: DayCtx): Set<number> =>
  new Set(
    c.c.s.people
      .filter(
        (p) =>
          !!departureOn(c.c.s, p, c.d) ||
          (p.moves || []).some((m) => m.dir === 'out' && m.done && !m.st && m.on === c.d),
      )
      .map((p) => p.id),
  );

const dutyMore = (): ColDef[] => {
  const d = (id: string, name: string, means: string, how: string, not?: string, pctName?: string): Spec => ({
    id,
    name,
    ...(pctName ? { pctName } : {}),
    section: 'Υπηρεσίες',
    means,
    how,
    ...(not ? { not } : {}),
    page: PAGE.guard,
  });
  const plain = (x: Spec) => dayNum(x, (c) => c.num(x.id));
  return [
    dayNum(
      d(
        'duty.people',
        'Σε υπηρεσία μαζί με τα στελέχη',
        'Όσοι έχουν θέση υπηρεσίας τη μέρα, στρατιώτες και στελέχη',
        'Ο καθένας μετρά μία φορά',
        undefined,
        'Ποσοστό σε υπηρεσία μαζί με τα στελέχη',
      ),
      (c) => c.size('duty.people'),
    ),
    metric(
      d(
        'duty.armed',
        'Σε ένοπλη υπηρεσία',
        'Οι στρατιώτες που έχουν ένοπλη θέση τη μέρα',
        'Όσοι είναι γραμμένοι σε θέση με όπλο. Ο καθένας μετρά μία φορά',
        'Τα στελέχη',
        'Ποσοστό σε ένοπλη υπηρεσία',
      ),
      { reason: seatReason },
    ),
    plain(
      d(
        'duty.posts',
        'Θέσεις υπηρεσιών',
        'Πόσες θέσεις έχουν οι υπηρεσίες της μέρας',
        'Όλες οι θέσεις του σετ υπηρεσιών που ισχύει τη μέρα, γεμάτες και κενές',
      ),
    ),
    plain(d('duty.filled', 'Θέσεις γεμάτες', 'Οι θέσεις που έχουν άνθρωπο', 'Όσες θέσεις της μέρας έχουν όνομα')),
    plain(
      d(
        'duty.aposts',
        'Ένοπλες θέσεις',
        'Πόσες θέσεις της μέρας θέλουν όπλο',
        'Όλες οι ένοπλες θέσεις, γεμάτες και κενές',
      ),
    ),
    plain(
      d(
        'duty.afilled',
        'Ένοπλες θέσεις γεμάτες',
        'Οι ένοπλες θέσεις που έχουν άνθρωπο',
        'Όσες ένοπλες θέσεις έχουν όνομα',
      ),
    ),
    plain({
      ...d(
        'duty.aempty',
        'Ένοπλες θέσεις κενές',
        'Οι ένοπλες θέσεις που δεν έχουν άνθρωπο',
        'Ένοπλες θέσεις μείον όσες έχουν όνομα',
      ),
      ahead: AHEAD_TEXT,
    }),
  ];
};

/** A status of one type, or of one category, of the moment. */
const status = (
  type: TypeKey,
  section: string,
  name: string,
  means: string,
  how: string,
  page: Spec['page'],
  pctName: string,
  not?: string,
): ColDef =>
  metric(
    { id: 'st.' + type, name, pctName, section, means, how, ...(not ? { not } : {}), page, clock: true },
    { reason: statusReason((x) => x.type === type) },
  );

const leaveMore = (): ColDef[] => [
  status(
    'HON',
    'Άδειες',
    'Τιμητική άδεια',
    'Όσοι είναι σε τιμητική άδεια τη μέρα',
    'Η άδεια «Τιμητική» που καλύπτει τη μέρα',
    PAGE.leave,
    'Ποσοστό σε τιμητική άδεια',
  ),
  status(
    'SICK',
    'Άδειες',
    'Αναρρωτική άδεια',
    'Όσοι είναι σε αναρρωτική άδεια τη μέρα',
    'Η άδεια «Αναρρωτική» που καλύπτει τη μέρα',
    PAGE.leave,
    'Ποσοστό σε αναρρωτική άδεια',
    'Το ΕΥ και το νοσοκομείο',
  ),
];

const stateMore = (): ColDef[] => {
  const of = (type: TypeKey, name: string, pct: string, means: string, how: string, page: Spec['page'] = PAGE.med) =>
    status(type, 'Καταστάσεις', name, means, how, page, 'Ποσοστό ' + pct);
  return [
    of(
      'PUN',
      'Τιμωρημένοι',
      'τιμωρημένων',
      'Όσοι έχουν ποινή που ισχύει τη μέρα',
      'Οι ποινές που καλύπτουν τη μέρα. Ο καθένας μετρά μία φορά',
      PAGE.pun,
    ),
    of('STEP', 'Σε ΣΤΕΠ', 'σε ΣΤΕΠ', 'Όσοι είναι σε ΣΤΕΠ τη μέρα', 'Η εισαγωγή σε ΣΤΕΠ που καλύπτει τη μέρα'),
    of('NOS', 'Σε νοσοκομείο', 'σε νοσοκομείο', 'Όσοι είναι σε νοσοκομείο τη μέρα', 'Η εισαγωγή σε νοσοκομείο που καλύπτει τη μέρα'),
    of('AGN', 'Σε άγνοια', 'σε άγνοια', 'Όσοι έχουν δηλωθεί σε άγνοια τη μέρα', 'Η κατάσταση «Άγνοια» που καλύπτει τη μέρα'),
    of(
      'LIP',
      'Σε λιποταξία',
      'σε λιποταξία',
      'Όσοι έχουν δηλωθεί σε λιποταξία τη μέρα',
      'Η κατάσταση «Λιποταξία» που καλύπτει τη μέρα',
    ),
    of(
      'ADK',
      'Αδικαιολόγητα απόντες',
      'αδικαιολόγητα απόντων',
      'Όσοι λείπουν τη μέρα χωρίς άδεια',
      'Η κατάσταση «Αδικαιολόγητη απουσία» που καλύπτει τη μέρα',
    ),
  ];
};

const medical = (): ColDef[] => {
  const med = (type: TypeKey, name: string, pct: string, how: string) =>
    status(type, 'Ιατρικά', name, 'Όσοι έχουν ' + TYPES[type].label + ' τη μέρα', how, PAGE.med, 'Ποσοστό ' + pct);
  const sentence = (label: string) => 'Το ιατρικό ' + label + ' που καλύπτει τη μέρα';
  return [
    metric(
      {
        id: 'cat.med',
        name: 'Με ιατρικό',
        pctName: 'Ποσοστό με ιατρικό',
        section: 'Ιατρικά',
        means: 'Όσοι έχουν ΕΥ, ΕΑ, ΕΑΡΒ, ΕΟ ή δικό σου ιατρικό τη μέρα',
        how: 'Ο καθένας μετρά μία φορά, και με δύο ιατρικά',
        not: 'Νοσοκομείο, ΣΤΕΠ και αναρρωτική άδεια',
        page: PAGE.med,
        clock: true,
      },
      { reason: statusReason((x) => TYPES[x.type].cat === 'med') },
    ),
    med('EY', 'Ελεύθεροι υπηρεσίας (ΕΥ)', 'ελευθέρων υπηρεσίας (ΕΥ)', sentence('ΕΥ')),
    med('EA', 'Ελεύθεροι ασκήσεων (ΕΑ)', 'ελευθέρων ασκήσεων (ΕΑ)', sentence('ΕΑ')),
    med('EARV', 'Ελεύθεροι αρβύλων (ΕΑΡΒ)', 'ελευθέρων αρβύλων (ΕΑΡΒ)', sentence('ΕΑΡΒ')),
    med('EO', 'Ελεύθεροι ορθοστασίας (ΕΟ)', 'ελευθέρων ορθοστασίας (ΕΟ)', sentence('ΕΟ')),
  ];
};

/** The added day columns of the first sections. */
export const moreDayColumns = (): ColDef[] => [
  ...strengthMore(),
  ...dutyMore(),
  ...leaveMore(),
  ...stateMore(),
  ...medical(),
];
