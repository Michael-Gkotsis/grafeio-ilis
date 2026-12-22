// Day columns of «Αιτήσεις», «Έξοδοι», «Κωλυόμενοι με δήλωση» and «Στελέχη».
//
// Purpose: `otherDayColumns()`.
// Does NOT: count requests, exits or cadre itself: the numbers come from `metricsOf` and `dutyIndex`.
// Owner layer: core/tableview (pure). Texts: the approved list of the page (Michael).
// Covering tests: test/tableview-catalogue-equality.test.ts, test/tableview-catalogue-who.test.ts.
import type { Person } from '../model/person';
import { coversDay } from '../model/status';
import { cadreActive } from '../reports/valueCtx';
import { dutyIndex } from '../cadre/dutyCount';
import { dayNum, daySet, nowSet, type Spec } from './colHelpers';
import { PAGE } from './columnsMeta';
import type { ColDef } from './colDef';
import type { DayCtx } from './ctx';
import { statusReason } from './reasons';

const metric = (x: Spec, more: Partial<ColDef> = {}): ColDef => ({ ...daySet(x, (c) => c.set(x.id)), ...more });

const requestColumns = (): ColDef[] => {
  const r = (id: string, name: string, means: string, how: string, not?: string): Spec => ({
    id,
    name,
    section: 'Αιτήσεις',
    means,
    how,
    ...(not ? { not } : {}),
    page: PAGE.requests,
  });
  return [
    metric(
      r(
        'req.all',
        'Αιτήσεις της μέρας',
        'Οι στρατιώτες που έκαναν αίτηση εκείνη τη μέρα',
        'Όσοι έχουν αίτηση με αυτή την ημερομηνία. Με δύο αιτήσεις μετρά μία φορά',
      ),
    ),
    metric(
      r(
        'req.ok',
        'Αιτήσεις που εγκρίθηκαν',
        'Οι στρατιώτες που η αίτηση εκείνης της μέρας εγκρίθηκε',
        'Οι αιτήσεις της μέρας με απάντηση «ναι»',
        'Δείχνει τη μέρα της αίτησης, όχι τη μέρα της έγκρισης',
      ),
    ),
    metric(
      r(
        'req.no',
        'Αιτήσεις που απορρίφθηκαν',
        'Οι στρατιώτες που η αίτηση εκείνης της μέρας απορρίφθηκε',
        'Οι αιτήσεις της μέρας με απάντηση «όχι»',
        'Δείχνει τη μέρα της αίτησης, όχι τη μέρα της απάντησης',
      ),
    ),
    metric(
      r(
        'req.pending',
        'Αιτήσεις χωρίς απάντηση',
        'Οι στρατιώτες που η αίτηση εκείνης της μέρας δεν έχει απάντηση',
        'Οι αιτήσεις της μέρας χωρίς «ναι» ή «όχι»',
      ),
    ),
    nowSet(
      r(
        'req.waiting',
        'Αιτήσεις που περιμένουν',
        'Οι στρατιώτες που περιμένουν ακόμα απάντηση, από όποια μέρα',
        'Αιτήσεις χωρίς απάντηση, εκτός από τις παλιές που έμειναν χωρίς απάντηση πριν υπάρξει έγκριση',
      ),
      (c) => c.set('req.waiting'),
    ),
  ];
};

/** «Έξοδος» or «ΔΝ» of the day. */
const exitReason = (day: DayCtx, p: Person): string =>
  [
    ...new Set(
      day.vc.s.statuses
        .filter((x) => x.pid === p.id && (x.type === 'OUT' || x.type === 'DN') && coversDay(x, day.d))
        .map((x) => (x.type === 'DN' ? 'ΔΝ' : 'Έξοδος')),
    ),
  ].join(', ');

const PAPER = 'Όπως το χαρτί των Εξοδούχων, την ώρα της εξόδου';

const exitColumns = (): ColDef[] => {
  const e = (id: string, name: string, means: string, how: string, not?: string) =>
    metric(
      { id, name, section: 'Έξοδοι', means, how, ...(not ? { not } : {}), page: PAGE.outs },
      { reason: exitReason },
    );
  const table = (t: string) => 'Ο πίνακας «' + t + '» των Εξοδούχων';
  return [
    e('out.outs', 'Εξοδούχοι και ΔΝ', 'Όσοι βγαίνουν τη μέρα, με έξοδο ή ΔΝ', PAPER),
    e('out.out', 'Εξοδούχοι', 'Όσοι βγαίνουν τη μέρα με έξοδο', PAPER, 'Τις ΔΝ'),
    e('out.dn', 'ΔΝ', 'Όσοι βγαίνουν τη μέρα με διανυκτέρευση', PAPER, 'Τις απλές εξόδους'),
    e('out.stay', 'Παραμένοντες', 'Όσοι μένουν μέσα τη μέρα', 'Η δύναμη χωρίς εξοδούχους, ΔΝ και όσους λείπουν'),
    e(
      'ret.dn',
      'Βγαίνουν σήμερα με ΔΝ',
      'Όσοι φεύγουν εκείνη τη μέρα με ΔΝ',
      table('Βγαίνουν ΔΝ'),
      'Όσους ήταν ήδη έξω',
    ),
    e(
      'ret.out',
      'Βγαίνουν σήμερα με έξοδο',
      'Όσοι φεύγουν εκείνη τη μέρα με έξοδο',
      table('Βγαίνουν εξοδούχοι'),
      'Όσους ήταν ήδη έξω',
    ),
    e('ret.tonight', 'Γυρίζουν απόψε', 'Όσοι γυρίζουν το βράδυ της μέρας', table('Γυρίζουν απόψε')),
    e('ret.tomorrow', 'Γυρίζουν αύριο', 'Όσοι γυρίζουν την επόμενη μέρα', table('Γυρίζουν αύριο')),
  ];
};

const declaredColumns = (): ColDef[] => {
  const k = (id: string, name: string, means: string, how: string, not?: string) =>
    metric(
      {
        id,
        name,
        section: 'Κωλυόμενοι με δήλωση',
        means,
        how,
        ...(not ? { not } : {}),
        page: PAGE.strength,
        clock: true,
      },
      { reason: statusReason((x) => x.type === 'KOL' || x.type === 'STEP') },
    );
  return [
    k(
      'kol.man',
      'Με δήλωση κωλυόμενου',
      'Όσοι έχουν δήλωση κωλυόμενου που ισχύει τη μέρα',
      'Όλες οι δηλώσεις, και όσες δεν τους βγάζουν από τους παρόντες',
      'Όσους έχουν μόνο υπηρεσία, ΕΥ ή ποινή',
    ),
    k(
      'kol.keep',
      'Με δήλωση, αλλά παρόντες',
      'Όσοι έχουν δήλωση κωλυόμενου και μένουν στους παρόντες',
      'Οι δηλώσεις που δεν βγάζουν τον στρατιώτη από τους παρόντες',
    ),
  ];
};

/** The cadre members with a duty on the day (schedule or seat). */
const cadreOnDuty = (c: DayCtx): number => {
  const index = dutyIndex(c.c.s);
  return cadreActive(c.vc).filter((x) => index.get(x.id)?.get(c.d)).length;
};

const cadreColumns = (): ColDef[] => {
  const num = (
    id: string,
    name: string,
    means: string,
    how: string,
    f: (c: DayCtx) => number | null = (c) => c.size(id),
  ) => dayNum({ id, name, section: 'Στελέχη', means, how, page: PAGE.cadre }, f);
  return [
    num(
      'cadre.all',
      'Στελέχη σε δύναμη',
      'Τα στελέχη που είναι στη δύναμη',
      'Η λίστα Στελέχη. Αν είναι άδεια, οι αριθμοί των Ρυθμίσεων',
    ),
    num(
      'cadre.kol',
      'Στελέχη κωλυόμενα',
      'Τα στελέχη που η {ΗΚΑΙ} γράφει στους κωλυόμενους',
      'Υπηρεσία, ΕΥ, ποινή και οι άλλες στήλες κωλυομένων',
    ),
    num(
      'cadre.apo',
      'Στελέχη απόντα',
      'Τα στελέχη που η {ΗΚΑΙ} γράφει στους απόντες',
      'Άδειες, νοσοκομείο και οι άλλες στήλες απόντων',
    ),
    num(
      'cadre.duty',
      'Στελέχη σε υπηρεσία',
      'Τα στελέχη που έχουν υπηρεσία τη μέρα',
      'Όσα στελέχη έχουν τη μέρα υπηρεσία στο πρόγραμμα υπηρεσιών στελεχών ή σε θέση υπηρεσίας',
      cadreOnDuty,
    ),
  ];
};

/** The added day columns of the other sections. */
export const otherDayColumns = (): ColDef[] => [
  ...requestColumns(),
  ...exitColumns(),
  ...declaredColumns(),
  ...cadreColumns(),
];
