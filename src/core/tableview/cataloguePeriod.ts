// The period columns (a number of each soldier for the days of the table) and the facts of the soldier.
//
// Purpose: `periodColumns()` = the first soldier columns of «Υπηρεσίες», «Άδειες», «Ιατρικά», «Ποινές» and «Στοιχεία».
// Does NOT: count duties or absences itself: it uses `rangeStats`, `availDays`, `daysOfStatuses`, `leaveFacts`,
//   `dischargeDay` (perNumbers.ts).
// Owner layer: core/tableview (pure). Texts: the approved list of the page (Michael).
// Covering tests: test/tableview-run.test.ts, test/tableview-equality.test.ts.
import { counted, NO_PAGE, ONE, perCol, sumOf as sum, type Spec } from './colHelpers';
import { PAGE } from './columnsMeta';
import type { Ctx } from './ctx';
import {
  awayDays,
  canDays,
  dischargeIn,
  holDuties,
  kanLeft,
  leaveDays,
  medDays,
  penalties,
  sinceLast,
} from './perNumbers';
import type { Person } from '../model/person';
import type { ColDef } from './colDef';
import type { CellV, RowSpec } from './types';

const GROUP: RowSpec['by'][] = ['group'];

const col = (
  x: Spec,
  total: ColDef['total'],
  rows: RowSpec['by'][],
  per: (c: Ctx, p: Person) => CellV,
  agg?: ColDef['agg'],
): ColDef => perCol(x, total, rows, { per }, agg);
/** A number of a group only: a soldier has none. */
const groupCol = (x: Spec, agg: NonNullable<ColDef['agg']>): ColDef =>
  perCol(x, x.id === 'pd.men' ? 'count' : 'ratio', GROUP, {}, agg);

const DUTY = 'Υπηρεσίες';
const ABS = 'Άδειες';

const duty = (c: Ctx, p: Person) => c.duties(p.id);
const diff = (c: Ctx, p: Person): CellV => {
  const mean = c.meanDuty;
  return mean === null || c.noDuty(p.id) ? null : c.duties(p.id) - mean;
};
const doers = (c: Ctx, m: Person[]) => m.filter((p) => !c.noDuty(p.id));
/** Duties of the group divided by its soldiers who do duties; null when there is none. */
export const perDoer = (c: Ctx, m: Person[]): [number, number] => [sum(c, m, duty), doers(c, m).length];
/** Numerator and denominator of a ratio column over some soldiers. */
export const ratioPair = (c: Ctx, col: Pick<ColDef, 'pair'>, m: Person[]): [number, number] =>
  col.pair ? col.pair(c, m) : perDoer(c, m);
const ratio = (c: Ctx, m: Person[]): CellV => {
  const [n, d] = perDoer(c, m);
  return d ? n / d : null;
};

const dutyColumns = (): ColDef[] => [...ownDuties(), ...dutyGroups()];

/** Duties of one soldier. */
const ownDuties = (): ColDef[] => [
  counted(
    {
      id: 'pd.duty',
      name: 'Υπηρεσίες',
      section: DUTY,
      means: 'Πόσες υπηρεσίες έχει στο διάστημα',
      how: 'Οι θέσεις που έχει στο διάστημα και όσες έγραψες με το χέρι. Δύο υπηρεσίες την ίδια μέρα μετρούν όπως απάντησες, για 1 ή για 2',
      not: 'Όσες έγραψες με το χέρι για έναν μήνα, όταν το διάστημα δεν έχει όλο τον μήνα',
      page: PAGE.check,
    },
    duty,
  ),
  counted(
    {
      id: 'pd.hol',
      name: 'ΣΚ και αργίες',
      section: DUTY,
      means: 'Πόσες από τις υπηρεσίες του είναι Σάββατο, Κυριακή ή αργία',
      how: 'Οι υπηρεσίες του διαστήματος που πέφτουν σε ΣΚ ή αργία',
      page: PAGE.check,
    },
    holDuties,
  ),
  col(
    {
      id: 'pd.diff',
      name: 'Διαφορά από τον μέσο όρο',
      section: DUTY,
      means: 'Πόσες υπηρεσίες πάνω ή κάτω από τον μέσο στρατιώτη',
      how: 'Οι υπηρεσίες του μείον τον μέσο όρο όσων κάνουν υπηρεσίες',
      not: 'Όσους έχουν «Καμία υπηρεσία»',
      page: NO_PAGE,
      dec: 1,
      signed: true,
    },
    'none',
    ONE,
    diff,
  ),
  counted(
    {
      id: 'pd.can',
      name: 'Μέρες που μπορούσε',
      section: DUTY,
      means: 'Πόσες μέρες του διαστήματος μπορούσε να κάνει υπηρεσία',
      how: 'Οι μέρες του διαστήματος χωρίς όσες είχε κατάσταση που δεν αφήνει υπηρεσία: άδεια, νοσοκομείο, ΕΥ, ΣΤΕΠ, απόσπαση και κάθε άλλη με «Όχι». Μετρά και τις μέρες με έξοδο ή ΔΝ',
      page: NO_PAGE,
    },
    canDays,
  ),
  col(
    {
      id: 'dt.last',
      name: 'Μέρες από την τελευταία',
      section: DUTY,
      means: 'Πόσες μέρες πέρασαν από την τελευταία του υπηρεσία',
      how: 'Από την τελευταία μέρα με υπηρεσία ως τη μέρα του πίνακα',
      not: 'Όσες υπηρεσίες έγραψες με το χέρι, γιατί δεν έχουν μέρα',
      page: NO_PAGE,
    },
    'none',
    ONE,
    sinceLast,
  ),
];

/** Numbers of a group. */
const dutyGroups = (): ColDef[] => [
  groupCol(
    {
      id: 'pd.men',
      name: 'Στρατιώτες',
      section: DUTY,
      means: 'Πόσοι στρατιώτες είναι στην ομάδα',
      how: 'Όσοι είναι σε δύναμη τη μέρα του πίνακα',
      page: PAGE.people,
    },
    (_c, m) => m.length,
  ),
  groupCol(
    {
      id: 'pd.per',
      name: 'Υπηρεσίες ανά άτομο',
      section: DUTY,
      means: 'Πόσες υπηρεσίες αναλογούν σε κάθε στρατιώτη της ομάδας',
      how: 'Οι υπηρεσίες της ομάδας διά τους στρατιώτες της που κάνουν υπηρεσίες',
      not: 'Όσους έχουν «Καμία υπηρεσία»',
      page: NO_PAGE,
      dec: 1,
    },
    ratio,
  ),
];

const absenceColumns = (): ColDef[] => [
  counted(
    {
      id: 'pd.away',
      name: 'Μέρες απουσίας',
      section: ABS,
      means: 'Πόσες μέρες του διαστήματος λείπει',
      how: 'Οι μέρες με άδεια, νοσοκομείο, απόσπαση ή άλλη απουσία. Κάθε μέρα μετρά μία φορά',
      not: 'Εξόδους και ΔΝ',
      page: NO_PAGE,
    },
    awayDays,
  ),
  counted(
    {
      id: 'pd.leave',
      name: 'Μέρες άδειας',
      section: ABS,
      means: 'Πόσες μέρες του διαστήματος είναι σε άδεια',
      how: 'Κάθε είδος άδειας. Κάθε μέρα μετρά μία φορά',
      page: PAGE.leave,
    },
    leaveDays,
  ),
  counted(
    {
      id: 'pd.med',
      name: 'Μέρες ιατρικού',
      section: 'Ιατρικά',
      means: 'Πόσες μέρες του διαστήματος έχει ιατρικό',
      how: 'ΕΥ, ΕΑ, ΕΟ, ΕΑΡΒ, νοσοκομείο, ΣΤΕΠ και τα δικά σου. Κάθε μέρα μετρά μία φορά',
      not: 'Την αναρρωτική: είναι άδεια',
      page: PAGE.med,
    },
    medDays,
  ),
  counted(
    {
      id: 'pd.pun',
      name: 'Ποινές',
      section: 'Ποινές',
      means: 'Πόσες ποινές αρχίζουν στο διάστημα',
      how: 'Οι ποινές με πρώτη μέρα μέσα στο διάστημα',
      not: 'Όσες άρχισαν πιο πριν',
      page: PAGE.pun,
    },
    penalties,
  ),
  col(
    {
      id: 'lv.kan',
      name: 'Υπόλοιπο κανονικής',
      section: ABS,
      means: 'Πόσες μέρες κανονικής άδειας του μένουν',
      how: 'Όσες δικαιούται μείον όσες πήρε',
      page: PAGE.admin,
    },
    'none',
    ONE,
    kanLeft,
  ),
  col(
    {
      id: 'dt.disch',
      name: 'Μέρες ως την απόλυση',
      section: 'Στοιχεία',
      means: 'Πόσες μέρες μένουν ως την απόλυσή του',
      how: 'Από τη μέρα του πίνακα ως τη μέρα απόλυσης. Αρνητικός αριθμός σημαίνει ότι η μέρα πέρασε και είναι ακόμα στη δύναμη',
      page: PAGE.admin,
    },
    'none',
    ONE,
    dischargeIn,
  ),
];

/** The period columns of the first version (catalogueSoldier.ts has the facts). */
export const periodColumns = (): ColDef[] => [...dutyColumns(), ...absenceColumns()];
