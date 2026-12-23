// The day columns: a number of one day.
//
// Purpose: `dayColumns()` = the first columns of «Δύναμη», «Υπηρεσίες», «Άδειες», «Καταστάσεις» and «Κενά στοιχεία».
// Does NOT: count strength itself: str.total/present/kol/away, st.APS, cat.abs and duty.empty come from `metricsOf`,
//   so they equal the screens and the forms.
// Owner layer: core/tableview (pure). Texts: the approved list of the page (Michael).
// Covering tests: test/tableview-run.test.ts, test/tableview-equality.test.ts.
import { dayCol as col, dayNum as num, daySet as set, SETS } from './colHelpers';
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
import type { ColDef } from './colDef';
import type { ColPage } from './types';

const strength = (): ColDef[] => {
  const s = (
    id: string,
    name: string,
    pctName: string,
    means: string,
    how: string,
    not: string,
    page: ColPage = PAGE.strength,
    f: (c: DayCtx) => Set<number> = (c) => c.set(id),
  ) => set({ id, name, pctName, section: 'Δύναμη', means, how, not, page, clock: true }, f);
  return [
    s(
      'str.total',
      'Δύναμη',
      'Ποσοστό δύναμης',
      'Οι στρατιώτες που ανήκουν στη μονάδα εκείνη τη μέρα',
      'Όλοι οι στρατιώτες, εκτός από όσους είναι εκτός δύναμης ή δεν έχουν έρθει ακόμα',
      'Τα στελέχη',
    ),
    s(
      'str.present',
      'Παρόντες',
      'Ποσοστό παρόντων',
      'Όσοι είναι στο στρατόπεδο και δεν είναι κωλυόμενοι',
      'Δύναμη μείον Απόντες μείον Κωλυόμενοι',
      'Τα στελέχη',
    ),
    s(
      'str.kol',
      'Κωλυόμενοι',
      'Ποσοστό κωλυομένων',
      'Όσοι είναι στο στρατόπεδο αλλά δεν μετρούν στους παρόντες',
      'Όσοι έχουν δήλωση κωλυόμενου που τους βγάζει από τους παρόντες, και όσοι είναι σε ΣΤΕΠ',
      'Όσους έχουν υπηρεσία, ΕΥ ή ποινή: αυτοί μένουν στους παρόντες. Η {ΗΚΑΙ} τους γράφει στους κωλυόμενους',
    ),
    s(
      'str.away',
      'Απόντες',
      'Ποσοστό απόντων',
      'Όσοι λείπουν από το στρατόπεδο',
      'Όσοι έχουν άδεια, νοσοκομείο, έξοδο, ΔΝ, υπηρεσία εκτός στρατοπέδου ή άλλη απουσία εκείνη την ώρα. Ο καθένας μετρά μία φορά',
      'Τα στελέχη',
    ),
    col(
      {
        id: 'str.free',
        name: 'Ελεύθεροι',
        pctName: 'Ποσοστό ελευθέρων',
        section: 'Δύναμη',
        means: 'Οι παρόντες που δεν έχουν υπηρεσία τη μέρα και μπορούν να μπουν σε υπηρεσία',
        how: 'Παρόντες μείον όσοι έχουν θέση υπηρεσίας και όσοι έχουν δήλωση που δεν αφήνει καμία υπηρεσία, π.χ. ΕΥ. Μέρα που δεν έχει ακόμα υπηρεσίες δείχνει «—»',
        not: 'Τα στελέχη. Όσους έχουν ΕΥ, αν και είναι στους παρόντες',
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
      pctName: 'Ποσοστό σε υπηρεσία',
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
    not: 'Όσους δεν έχουν ούτε κατάταξη ή ΕΣΣΟ, ούτε μέρα στο «Εκτός δύναμης…»',
    page: PAGE.ends,
    f: discharged,
  },
];

const absences = (): ColDef[] => [
  set(
    {
      id: 'cat.abs',
      name: 'Σε άδεια',
      pctName: 'Ποσοστό σε άδεια',
      section: 'Άδειες',
      means: 'Όσοι είναι σε άδεια τη μέρα',
      how: 'Κανονική, τιμητική, αναρρωτική και κάθε άλλο είδος άδειας',
      not: 'Εξόδους, ΔΝ, νοσοκομείο και αποσπάσεις',
      page: PAGE.leave,
      clock: true,
    },
    (c) => c.set('cat.abs'),
  ),
  // who leaves the unit or will be away is about strength, not about leaves
  ...LOOKS.map(({ f, ...x }) =>
    set({ ...x, section: x.id === 'look.disch' || x.id === 'look.away' ? 'Δύναμη' : 'Άδειες', ahead: AHEAD_TEXT }, f),
  ),
];

const secondments = (): ColDef[] => [
  set(
    {
      id: 'st.APS',
      name: 'Αποσπασμένοι',
      pctName: 'Ποσοστό αποσπασμένων',
      section: 'Καταστάσεις',
      means: 'Όσοι δικοί μας είναι αποσπασμένοι αλλού',
      how: 'Όσοι έχουν τη μέρα την κατάσταση «Απόσπαση», και όσοι έχουν κίνηση με δικό σου λόγο',
      not: 'Όσους ήρθαν σε εμάς από άλλη μονάδα',
      page: PAGE.moves,
      clock: true,
    },
    (c) => c.set('st.APS'),
  ),
  set(
    {
      id: 'str.attached',
      name: 'Ήρθαν από άλλη μονάδα',
      pctName: 'Ποσοστό από άλλη μονάδα',
      section: 'Δύναμη',
      means: 'Αποσπασμένοι σε εμάς: στρατιώτες άλλης μονάδας',
      how: 'Όσοι έχουν το σημάδι «Αποσπασμένος» στην καρτέλα τους',
      not: 'Τους δικούς μας που είναι αποσπασμένοι αλλού',
      page: PAGE.people,
    },
    attachedSet,
  ),
];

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

/** The day columns of the first version, with «{ΗΚΑΙ}» still in the texts (catalogue.ts fills the name of the report). */
export const dayColumns = (): ColDef[] => [...strength(), ...duties(), ...absences(), ...secondments(), ...gaps()];
