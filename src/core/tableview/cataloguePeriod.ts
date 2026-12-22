// The period columns (a number of each soldier for the days of the table) and the facts of the soldier.
//
// Purpose: `periodColumns()` = the sections «Υπηρεσίες» (per soldier), «Απουσίες» and «Στοιχεία».
// Does NOT: count duties or absences itself: it uses `rangeStats`, `availDays`, `daysOfStatuses`, `leaveFacts`,
//   `dischargeDay` (perNumbers.ts).
// Owner layer: core/tableview (pure). Texts: the approved list of the page (Michael).
// Covering tests: test/tableview-run.test.ts, test/tableview-equality.test.ts.
import { PAGE } from './columnsMeta';
import type { Ctx } from './ctx';
import { canSplit, placeOf } from './groups';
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
import type { CellV, ColPage, GroupKey, RowSpec } from './types';

const PEOPLE: RowSpec['by'][] = ['person', 'group', 'office'];
const ONE: RowSpec['by'][] = ['person'];
const GROUP: RowSpec['by'][] = ['group'];

interface Spec {
  id: string;
  name: string;
  section: string;
  means: string;
  how: string;
  not?: string;
  page: ColPage;
  dec?: 0 | 1;
  signed?: boolean;
}
const col = (
  x: Spec,
  total: ColDef['total'],
  rows: RowSpec['by'][],
  per: ColDef['per'],
  agg?: ColDef['agg'],
  shape: ColDef['shape'] = 'period',
): ColDef => ({
  ...x,
  clock: false,
  dec: x.dec ?? 0,
  shape,
  val: shape === 'fact' ? 'text' : 'num',
  total,
  rows,
  per,
  ...(agg ? { agg } : {}),
});

const sum = (c: Ctx, members: Person[], f: (c: Ctx, p: Person) => CellV): number =>
  members.reduce((t, p) => t + (Number(f(c, p)) || 0), 0);
/** A column whose total is the sum of its cells. */
const counted = (x: Spec, per: (c: Ctx, p: Person) => number): ColDef =>
  col(x, 'count', PEOPLE, per, (c, m) => sum(c, m, per));

const NONE_PAGE: ColPage = { none: 'Σε καμία άλλη σελίδα' };
const DUTY = 'Υπηρεσίες';
const ABS = 'Απουσίες';

const duty = (c: Ctx, p: Person) => c.duties(p.id);
const diff = (c: Ctx, p: Person): CellV => {
  const mean = c.meanDuty;
  return mean === null || c.noDuty(p.id) ? null : c.duties(p.id) - mean;
};
const doers = (c: Ctx, m: Person[]) => m.filter((p) => !c.noDuty(p.id));
/** Duties of the group divided by its soldiers who do duties; null when there is none. */
export const perDoer = (c: Ctx, m: Person[]): [number, number] => [sum(c, m, duty), doers(c, m).length];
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
      not: 'Στον μέσο όρο δεν μπαίνουν όσοι έχουν «Καμία υπηρεσία»',
      page: NONE_PAGE,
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
      how: 'Οι μέρες του διαστήματος χωρίς όσες είχε κατάσταση που δεν αφήνει υπηρεσία: άδεια, νοσοκομείο, ΕΥ, ΣΤΕΠ, απόσπαση και κάθε άλλη με «Όχι»',
      not: 'Δεν βγάζει τις μέρες με έξοδο ή ΔΝ',
      page: NONE_PAGE,
    },
    canDays,
  ),
  col(
    {
      id: 'dt.last',
      name: 'Μέρες από την τελευταία',
      section: DUTY,
      means: 'Πόσες μέρες πέρασαν από την τελευταία του υπηρεσία',
      how: 'Από την τελευταία μέρα με υπηρεσία ως σήμερα',
      not: 'Όσες υπηρεσίες έγραψες με το χέρι, γιατί δεν έχουν μέρα',
      page: NONE_PAGE,
    },
    'none',
    ONE,
    sinceLast,
  ),
];

/** Numbers of a group. */
const dutyGroups = (): ColDef[] => [
  col(
    {
      id: 'pd.men',
      name: 'Στρατιώτες',
      section: DUTY,
      means: 'Πόσοι στρατιώτες είναι στην ομάδα',
      how: 'Όσοι είναι σε δύναμη τη μέρα του πίνακα',
      page: PAGE.people,
    },
    'count',
    GROUP,
    undefined,
    (_c, m) => m.length,
  ),
  col(
    {
      id: 'pd.per',
      name: 'Υπηρεσίες ανά άτομο',
      section: DUTY,
      means: 'Πόσες υπηρεσίες αναλογούν σε κάθε στρατιώτη της ομάδας',
      how: 'Οι υπηρεσίες της ομάδας διά τους στρατιώτες της που κάνουν υπηρεσίες',
      not: 'Στους στρατιώτες δεν μπαίνουν όσοι έχουν «Καμία υπηρεσία»',
      page: NONE_PAGE,
      dec: 1,
    },
    'ratio',
    GROUP,
    undefined,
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
      page: NONE_PAGE,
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
      section: ABS,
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
      section: ABS,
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
      section: ABS,
      means: 'Πόσες μέρες μένουν ως την απόλυσή του',
      how: 'Από σήμερα ως τη μέρα απόλυσης',
      not: 'Αρνητικός αριθμός: η μέρα πέρασε και είναι ακόμα στη δύναμη',
      page: PAGE.admin,
    },
    'none',
    ONE,
    dischargeIn,
  ),
];

const FACTS: [GroupKey, string, string][] = [
  ['rank', 'Βαθμός', 'Ο βαθμός του'],
  ['esso', 'ΕΣΣΟ', 'Η σειρά του'],
  ['room', 'Θάλαμος', 'Ο θάλαμός του'],
  ['platoon', 'Ουλαμός', 'Ο ουλαμός του θαλάμου του'],
  ['si', 'Σ.Ι.', 'Η σωματική ικανότητά του'],
  ['spec', 'Ο/Σ', 'Το όπλο ή το σώμα του'],
  ['eid', 'Ειδικότητα', 'Η ειδικότητά του'],
  ['post', 'Πόστο', 'Το πόστο του'],
  ['role', 'Ρόλος', 'Ο ρόλος του'],
];

/** The label of the group of a soldier for `key`; null when he has none (or the unit cannot split by it). */
const factCell = (c: Ctx, key: GroupKey, p: Person): CellV => {
  if (!canSplit(c.s, key)) return null;
  const at = c.once('place:' + key, () => placeOf(c.s, key))(p);
  return at.id ? at.label : null;
};

const facts = (): ColDef[] =>
  FACTS.map(([key, name, means]) => ({
    ...col(
      { id: 'f.' + key, name, section: 'Στοιχεία', means, how: 'Από την καρτέλα του', page: PAGE.people },
      'none',
      ONE,
      (c, p) => factCell(c, key, p),
      undefined,
      'fact',
    ),
    group: key,
  }));

/** All the period and fact columns. */
export const periodColumns = (): ColDef[] => [...dutyColumns(), ...absenceColumns(), ...facts()];
