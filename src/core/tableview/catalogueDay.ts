// The day columns: a number of one day.
//
// Purpose: `dayColumns(report, hkTime)` = the columns of the sections «Δύναμη», «Υπηρεσίες», «Άδειες και απουσίες»,
//   «Αποσπάσεις», the daily report and «Κενά στοιχεία».
// Does NOT: count strength itself: str.total/present/kol/away, st.APS, cat.abs, duty.empty and hk.* come from
//   `metricsOf`, so they equal the screens and the forms.
// Owner layer: core/tableview (pure). Texts: the approved list of the page (Michael).
// Covering tests: test/tableview-run.test.ts, test/tableview-equality.test.ts.
import { AHEAD_TEXT, PAGE, type ScreenRef } from './columnsMeta';
import type { DayCtx } from './ctx';
import {
  attachedSet,
  awayOn,
  comingBack,
  discharged,
  dutyMen,
  freeSet,
  leaving,
  missing,
  unplanned,
  type MissField,
} from './looks';
import type { ColDef, DayVal } from './colDef';
import type { ColPage, RowSpec } from './types';

const SETS: RowSpec['by'][] = ['day', 'group', 'office'];
const NUMS: RowSpec['by'][] = ['day', 'office'];

interface Spec {
  id: string;
  name: string;
  section: string;
  means: string;
  how: string;
  not?: string;
  ahead?: string;
  page: ColPage;
  clock?: boolean;
}

const col = (x: Spec, val: 'set' | 'num', rows: RowSpec['by'][], day: (c: DayCtx) => DayVal): ColDef => ({
  ...x,
  val,
  clock: !!x.clock,
  shape: 'day',
  dec: 0,
  total: 'count',
  rows,
  day,
});
const set = (x: Spec, f: (c: DayCtx) => Set<number>): ColDef => col(x, 'set', SETS, (c) => ({ set: f(c) }));
const num = (x: Spec, f: (c: DayCtx) => number | null): ColDef => col(x, 'num', NUMS, (c) => ({ num: f(c) }));

const strength = (): ColDef[] => {
  const s = (
    id: string,
    name: string,
    means: string,
    how: string,
    not: string,
    page: ColPage = PAGE.strength,
    f: (c: DayCtx) => Set<number> = (c) => c.set(id),
  ) => set({ id, name, section: 'Δύναμη', means, how, not, page, clock: true }, f);
  return [
    s(
      'str.total',
      'Δύναμη',
      'Οι στρατιώτες που ανήκουν στη μονάδα εκείνη τη μέρα',
      'Όλοι οι στρατιώτες, εκτός από όσους είναι εκτός δύναμης ή δεν έχουν έρθει ακόμα',
      'Τα στελέχη',
    ),
    s(
      'str.present',
      'Παρόντες',
      'Όσοι είναι στο στρατόπεδο και δεν είναι κωλυόμενοι',
      'Δύναμη μείον Απόντες μείον Κωλυόμενοι',
      'Τα στελέχη',
    ),
    s(
      'str.kol',
      'Κωλυόμενοι',
      'Όσοι είναι στο στρατόπεδο αλλά δεν μετρούν στους παρόντες',
      'Όσοι έχουν δήλωση κωλυόμενου που τους βγάζει από τους παρόντες, και όσοι είναι σε ΣΤΕΠ',
      'Όσους έχουν υπηρεσία, ΕΥ ή ποινή: αυτοί μένουν στους παρόντες. Η {ΗΚΑΙ} τους γράφει στους κωλυόμενους',
    ),
    s(
      'str.away',
      'Απόντες',
      'Όσοι λείπουν από το στρατόπεδο',
      'Όσοι έχουν άδεια, νοσοκομείο, έξοδο, ΔΝ, υπηρεσία εκτός στρατοπέδου ή άλλη απουσία εκείνη την ώρα. Ο καθένας μετρά μία φορά',
      'Τα στελέχη',
    ),
    col(
      {
        id: 'str.free',
        name: 'Ελεύθεροι',
        section: 'Δύναμη',
        means: 'Οι παρόντες που δεν έχουν υπηρεσία τη μέρα',
        how: 'Παρόντες μείον όσοι παρόντες έχουν θέση υπηρεσίας',
        not: 'Τα στελέχη. Τους κωλυόμενους, γιατί δεν είναι στους παρόντες. Μέρα που δεν έχει ακόμα υπηρεσίες δείχνει «—»',
        page: { none: 'Σε καμία άλλη σελίδα. Οι «Παρόντες» είναι ίδιοι με τη Δύναμη' },
        clock: true,
      },
      'set',
      SETS,
      (c) => (unplanned(c) ? { num: null } : { set: freeSet(c) }),
    ),
  ];
};

const duties = (): ColDef[] => [
  set(
    {
      id: 'duty.men',
      name: 'Σε υπηρεσία',
      section: 'Υπηρεσίες',
      means: 'Οι στρατιώτες που έχουν θέση υπηρεσίας τη μέρα',
      how: 'Όσοι είναι γραμμένοι σε θέση της μέρας. Ο καθένας μετρά μία φορά',
      not: 'Τα στελέχη και τις θέσεις που έχει στρατιώτης άλλου γραφείου',
      page: PAGE.guard,
    },
    dutyMen,
  ),
  num(
    {
      id: 'duty.empty',
      name: 'Κενές θέσεις',
      section: 'Υπηρεσίες',
      means: 'Οι θέσεις υπηρεσίας που δεν έχουν άνθρωπο',
      how: 'Οι θέσεις της μέρας μείον όσες έχουν όνομα',
      ahead: AHEAD_TEXT,
      page: PAGE.guard,
    },
    (c) => c.num('duty.empty'),
  ),
];

interface Look {
  id: string;
  name: string;
  means: string;
  how: string;
  not: string;
  page: ScreenRef;
  f: (c: DayCtx) => Set<number>;
}
const LOOKS: Look[] = [
  {
    id: 'look.out',
    name: 'Φεύγουν',
    means: 'Όσοι αρχίζουν άδεια ή άλλη απουσία εκείνη τη μέρα',
    how: 'Η πρώτη μέρα της απουσίας. Αν μια άδεια συνεχίζει μια άλλη χωρίς κενό, δεν ξαναμετρά',
    not: 'Εξόδους και ΔΝ',
    page: PAGE.leave,
    f: leaving,
  },
  {
    id: 'look.back',
    name: 'Γυρίζουν',
    means: 'Όσοι έχουν εκείνη τη μέρα την τελευταία μέρα απουσίας τους',
    how: 'Η μέρα «Έως» της απουσίας. Αν συνεχίζει με άλλη απουσία, δεν μετρά ακόμα',
    not: 'Εξόδους και ΔΝ, και απουσίες χωρίς λήξη',
    page: PAGE.ends,
    f: comingBack,
  },
  {
    id: 'look.away',
    name: 'Θα λείπουν',
    means: 'Όσοι έχουν ήδη γραμμένη απουσία για εκείνη τη μέρα',
    how: 'Άδεια, νοσοκομείο, απόσπαση ή άλλη απουσία που καλύπτει τη μέρα. Ο καθένας μετρά μία φορά',
    not: 'Εξόδους και ΔΝ',
    page: PAGE.leave,
    f: awayOn,
  },
  {
    id: 'look.disch',
    name: 'Απολύονται',
    means: 'Όσοι απολύονται ή φεύγουν από τη δύναμη εκείνη τη μέρα',
    how: 'Η μέρα απόλυσης του καθενός, ή η μέρα που γράφτηκε στο «Εκτός δύναμης…»',
    not: 'Όσους δεν έχουν μέρα κατάταξης',
    page: PAGE.ends,
    f: discharged,
  },
];

const absences = (): ColDef[] => [
  set(
    {
      id: 'cat.abs',
      name: 'Σε άδεια',
      section: 'Άδειες και απουσίες',
      means: 'Όσοι είναι σε άδεια τη μέρα',
      how: 'Κανονική, τιμητική, αναρρωτική και κάθε άλλο είδος άδειας',
      not: 'Εξόδους, ΔΝ, νοσοκομείο και αποσπάσεις',
      page: PAGE.leave,
      clock: true,
    },
    (c) => c.set('cat.abs'),
  ),
  ...LOOKS.map(({ f, ...x }) => set({ ...x, section: 'Άδειες και απουσίες', ahead: AHEAD_TEXT }, f)),
];

const secondments = (): ColDef[] => [
  set(
    {
      id: 'st.APS',
      name: 'Σε απόσπαση',
      section: 'Αποσπάσεις',
      means: 'Δικοί μας στρατιώτες που είναι σε απόσπαση',
      how: 'Όσοι έχουν την κατάσταση «Απόσπαση» τη μέρα',
      not: 'Όσους ήρθαν σε εμάς με απόσπαση',
      page: PAGE.moves,
      clock: true,
    },
    (c) => c.set('st.APS'),
  ),
  set(
    {
      id: 'str.attached',
      name: 'Αποσπασμένοι σε εμάς',
      section: 'Αποσπάσεις',
      means: 'Στρατιώτες άλλης μονάδας που είναι με απόσπαση σε εμάς',
      how: 'Όσοι έχουν το σημάδι «Αποσπασμένος» στην καρτέλα τους',
      not: 'Τους δικούς μας που λείπουν σε απόσπαση',
      page: PAGE.people,
    },
    attachedSet,
  ),
];

const HK_PAGE: ScreenRef = { view: 'hkai', label: '{ΗΚΑΙ}' };
const report = (): ColDef[] => {
  const h = (id: string, name: string, means: string, how: string, not?: string) =>
    num({ id, name, section: '{ΗΚΑΙ}', means, how, ...(not ? { not } : {}), page: HK_PAGE }, (c) => c.num(id));
  return [
    h('hk.total', '{ΗΚΑΙ}: Δύναμη', 'Στρατιώτες και στελέχη, όπως τους γράφει η {ΗΚΑΙ}', 'Το γενικό σύνολο της {ΗΚΑΙ}'),
    h(
      'hk.kol',
      '{ΗΚΑΙ}: Κωλυόμενοι',
      'Όσοι είναι σε στήλη κωλυομένων της {ΗΚΑΙ}',
      'Υπηρεσία, ΕΥ, ποινή και οι άλλες στήλες κωλυομένων, στρατιώτες και στελέχη',
      'Δεν είναι ο ίδιος αριθμός με τους «Κωλυόμενους» της Δύναμης',
    ),
    h(
      'hk.apo',
      '{ΗΚΑΙ}: Απόντες',
      'Όσοι είναι σε στήλη απόντων της {ΗΚΑΙ}',
      'Άδειες, νοσοκομείο και οι άλλες στήλες απόντων, στρατιώτες και στελέχη',
      'Τους εξοδούχους, αν η {ΗΚΑΙ} δεν έχει στήλη για αυτούς',
    ),
    h(
      'hk.avail',
      '{ΗΚΑΙ}: Διαθέσιμοι',
      'Η δύναμη της {ΗΚΑΙ} χωρίς τους απόντες',
      'Δύναμη μείον Απόντες. Οι κωλυόμενοι είναι μέσα',
    ),
  ];
};

const MISSING: [MissField, string, string][] = [
  ['room', 'Χωρίς θάλαμο', 'Οι στρατιώτες που δεν έχουν θάλαμο'],
  ['weapon', 'Χωρίς αριθμό όπλου', 'Οι στρατιώτες που δεν έχουν αριθμό όπλου'],
  ['asm', 'Χωρίς ΑΣΜ', 'Οι στρατιώτες που δεν έχουν ΑΣΜ'],
  ['phone', 'Χωρίς τηλέφωνο', 'Οι στρατιώτες που δεν έχουν τηλέφωνο'],
  ['iban', 'Χωρίς IBAN', 'Οι στρατιώτες που δεν έχουν IBAN'],
];
const gaps = (): ColDef[] =>
  MISSING.map(([f, name, means]) =>
    set(
      {
        id: 'miss.' + f,
        name,
        section: 'Κενά στοιχεία',
        means,
        how: 'Όσοι έχουν κενό το πεδίο στην καρτέλα τους',
        page: PAGE.people,
      },
      (c) => missing(c, f),
    ),
  );

/** All the day columns, with «{ΗΚΑΙ}» still in the texts (catalogue.ts fills the name of the report). */
export const dayColumns = (): ColDef[] => [
  ...strength(),
  ...duties(),
  ...absences(),
  ...secondments(),
  ...report(),
  ...gaps(),
];
