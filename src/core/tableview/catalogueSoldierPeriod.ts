// Soldier columns: leaves, medical, penalties, moves, exits and weapons.
//
// Purpose: `periodMoreColumns(state)`: the numbers of one soldier over the period and the lists behind them.
// Does NOT: count absences itself: it uses the same days as `pd.away` and the functions of the screens (`leaveFacts`).
// Owner layer: core/tableview (pure). Texts: the approved list of the page (Michael).
// Covering tests: test/tableview-catalogue-equality.test.ts, test/tableview-catalogue-who.test.ts.
import { dayOrd, dmy } from '../lib/dates';
import type { Person } from '../model/person';
import { TYPES, type Status, type TypeKey } from '../model/status';
import type { Settings } from '../model/settings';
import { statusesOf } from '../duty/statuses';
import { leaveKeyOf } from '../leaves/rules';
import { leaveFacts } from '../leaves/facts';
import { live, ownMed, statusLbl } from '../people/kinds';
import { itemKey, listOf } from '../people/ranks';
import { NO_PAGE, ONE, perCol } from './colHelpers';
import { PAGE } from './columnsMeta';
import type { ColDef } from './colDef';
import type { Ctx } from './ctx';
import { ownMedNames } from './catalogueFamilies';
import { fmtDayName } from './fmt';
import { leavesIn, medIn } from './perNumbers';
import { exitDays, lastExit, weaponMovesOf } from './soldierDays';
import { dayLines, listed, spanDays, spans, spec } from './soldierCols';
import { dutyMoreColumns } from './catalogueSoldierDuties';

/** The name of one record. */
const label = (c: Ctx) => (x: Status) => statusLbl(x, c.s.settings.lists);

/** The leave kinds of the unit with their keys, then Τιμητική and Αναρρωτική. */
const leaveKeys = (st: Settings): [string, string][] => {
  const kinds = listOf(st.lists, 'leaveKinds', { border: !!st.border }).map((n): [string, string] => [
    leaveKeyOf({ type: 'LEAVE', kind: n })!,
    n,
  ]);
  return [...new Map([...kinds, ['t:HON', 'Τιμητική'] as [string, string], ['t:SICK', 'Αναρρωτική']]).entries()];
};

const leaveColumns = (st: Settings): ColDef[] => [
  listed(
    spec(
      'pd.leaves',
      'Άδειες (φορές)',
      'Άδειες',
      'Πόσες άδειες έχει στο διάστημα',
      'Κάθε άδεια που έχει έστω μία μέρα μέσα στο διάστημα',
      PAGE.leave,
      'Εξόδους και ΔΝ',
    ),
    (c, p) => spans(leavesIn(c, p), label(c)),
  ),
  ...(st.border
    ? [
        perCol(
          spec(
            'lv.tap',
            'Υπόλοιπο ΤΑΠ',
            'Άδειες',
            'Πόσες μέρες ΤΑΠ του μένουν',
            'Όσες δικαιούται μείον όσες πήρε',
            PAGE.admin,
          ),
          'none',
          ONE,
          { per: (c, p) => leaveFacts(c.s, p, c.period.ref).lvTap },
        ),
      ]
    : []),
  listed(
    spec(
      'pd.req',
      'Αιτήσεις',
      'Άδειες',
      'Πόσες αιτήσεις έκανε στο διάστημα',
      'Οι αιτήσεις με ημερομηνία μέσα στο διάστημα',
      PAGE.requests,
    ),
    (c, p) =>
      dayLines(
        c.s.requests
          .filter((r) => r.pid === p.id && r.date >= c.period.from && r.date <= c.period.to)
          .map((r) => r.date)
          .sort(),
      ),
  ),
  ...leaveKeys(st).map(([key, name]) =>
    spanDays(
      {
        ...spec(
          'pk:' + key,
          name + ': μέρες',
          'Άδειες',
          'Πόσες μέρες του διαστήματος είναι σε άδεια «' + name + '»',
          'Κάθε μέρα μετρά μία φορά',
          PAGE.leave,
        ),
        family: { id: 'pk', label: 'Μέρες για κάθε είδος άδειας' },
      },
      (c, p) => leavesIn(c, p).filter((x) => leaveKeyOf(x) === key),
    ),
  ),
];

const MED_BASE: TypeKey[] = ['EY', 'EA', 'EARV', 'EO', 'NOS', 'STEP'];

const medColumns = (st: Settings): ColDef[] => {
  const days = (id: string, name: string, how: string, pick: (c: Ctx, x: Status) => boolean, not?: string): ColDef =>
    spanDays(
      {
        ...spec(id, name + ': μέρες', 'Ιατρικά', 'Πόσες μέρες του διαστήματος έχει «' + name + '»', how, PAGE.med, not),
        family: { id: 'pm', label: 'Μέρες για κάθε ιατρικό' },
      },
      (c, p) => medIn(c, p).filter((x) => pick(c, x)),
    );
  return [
    listed(
      spec(
        'pd.meds',
        'Ιατρικά (φορές)',
        'Ιατρικά',
        'Πόσα ιατρικά έχει στο διάστημα',
        'Κάθε ιατρικό που έχει έστω μία μέρα μέσα στο διάστημα',
        PAGE.med,
        'Την αναρρωτική: είναι άδεια',
      ),
      (c, p) => spans(medIn(c, p), label(c)),
    ),
    ...MED_BASE.map((t) =>
      days(
        'pm:' + t,
        TYPES[t].label,
        'Κάθε μέρα μετρά μία φορά',
        (c, x) => x.type === t && !ownMed(c.s.settings.lists, x.kind),
        t === 'NOS' || t === 'STEP' ? undefined : 'Τα δικά σου ιατρικά που μετρούν όπως αυτό: έχουν δική τους στήλη',
      ),
    ),
    ...ownMedNames(st).map((n) =>
      days(
        'pm:k:' + itemKey(n),
        n,
        'Κάθε μέρα μετρά μία φορά',
        (c, x) => ownMed(c.s.settings.lists, x.kind)?.name === n,
      ),
    ),
  ];
};

/** The penalties that overlap the period (an open one runs to its end). */
const punOver = (c: Ctx, p: Person): Status[] =>
  statusesOf(
    c.once('live', () => live(c.s)),
    p.id,
  )
    .filter((x) => !x.pending && x.type === 'PUN')
    .map((x) => (x.open ? { ...x, to: c.period.to } : x))
    .filter((x) => x.from <= c.period.to && x.to >= c.period.from);

/** The secondments (no reason) or the moves with a reason that overlap the period. */
const apsIn = (c: Ctx, p: Person, own: boolean): Status[] =>
  (c.absences.get(p.id) || []).filter(
    (x) => x.type === 'APS' && !!x.kind === own && x.from <= c.period.to && x.to >= c.period.from,
  );

const moveColumns = (): ColDef[] => [
  spanDays(
    spec(
      'pd.pundays',
      'Μέρες ποινής',
      'Ποινές',
      'Πόσες μέρες του διαστήματος έχει ποινή',
      'Οι μέρες των ποινών του που πέφτουν στο διάστημα. Κάθε μέρα μετρά μία φορά',
      PAGE.pun,
    ),
    punOver,
  ),
  spanDays(
    spec(
      'pd.aps',
      'Μέρες σε απόσπαση',
      'Κινήσεις',
      'Πόσες μέρες του διαστήματος είναι σε απόσπαση',
      'Κάθε μέρα μετρά μία φορά',
      PAGE.moves,
      'Τις κινήσεις με δικό σου λόγο',
    ),
    (c, p) => apsIn(c, p, false),
  ),
  listed(
    spec(
      'pd.apsn',
      'Αποσπάσεις (φορές)',
      'Κινήσεις',
      'Πόσες αποσπάσεις έχει στο διάστημα',
      'Κάθε απόσπαση που έχει έστω μία μέρα μέσα στο διάστημα',
      PAGE.moves,
      'Τις κινήσεις με δικό σου λόγο',
    ),
    (c, p) => spans(apsIn(c, p, false), label(c)),
  ),
  spanDays(
    spec(
      'pd.mv',
      'Μέρες με λόγο κίνησης',
      'Κινήσεις',
      'Πόσες μέρες του διαστήματος έχει κίνηση με δικό σου λόγο',
      'Οι κινήσεις των Ρυθμίσεων, όπως «ΣΧΟΛΕΙΟ». Κάθε μέρα μετρά μία φορά',
      PAGE.moves,
      'Την απόσπαση',
    ),
    (c, p) => apsIn(c, p, true),
  ),
];

const exitColumns = (): ColDef[] => [
  listed(
    spec(
      'pd.out',
      'Έξοδοι',
      'Έξοδοι',
      'Πόσες μέρες του διαστήματος βγήκε με έξοδο',
      'Οι μέρες που είναι στους «Εξοδούχους» της ημέρας, ως σήμερα',
      PAGE.outs,
      'Τις ΔΝ',
    ),
    (c, p) => dayLines(exitDays(c, p, 'out.out')),
  ),
  listed(
    spec(
      'pd.dn',
      'Διανυκτερεύσεις (ΔΝ)',
      'Έξοδοι',
      'Πόσες μέρες του διαστήματος βγήκε με ΔΝ',
      'Οι μέρες που είναι στις «ΔΝ» της ημέρας, ως σήμερα',
      PAGE.outs,
      'Τις απλές εξόδους',
    ),
    (c, p) => dayLines(exitDays(c, p, 'out.dn')),
  ),
  perCol(
    spec(
      'dt.out',
      'Μέρες από την τελευταία έξοδο',
      'Έξοδοι',
      'Πόσες μέρες πέρασαν από την τελευταία του έξοδο ή ΔΝ',
      'Από την τελευταία μέρα που βγήκε ως τη μέρα του πίνακα',
      NO_PAGE,
      'Εξόδους παλιότερες από έναν χρόνο',
    ),
    'none',
    ONE,
    {
      per: (c, p) => {
        const d = lastExit(c, p);
        return d ? dayOrd(c.period.ref) - dayOrd(d) : null;
      },
      list: (c, p) => {
        const d = lastExit(c, p);
        return d
          ? { heads: [], rows: [{ name: dmy(d), cells: [] }], n: dayOrd(c.period.ref) - dayOrd(d) }
          : { heads: [], rows: [], n: 0 };
      },
    },
  ),
];

const weaponColumns = (): ColDef[] => [
  listed(
    spec(
      'pd.wmoves',
      'Κινήσεις όπλου',
      'Οπλισμός',
      'Πόσες φορές βγήκε το όπλο του στο διάστημα',
      'Οι έξοδοι όπλων με μέρα μέσα στο διάστημα',
      PAGE.weapons,
      'Τις ένοπλες υπηρεσίες',
    ),
    (c, p) => {
      const l = weaponMovesOf(c, p);
      return { heads: ['Αιτία'], rows: l.map((m) => ({ name: fmtDayName(m.outDay), cells: [m.reason] })), n: l.length };
    },
  ),
];

/** The added soldier columns. */
export const periodMoreColumns = (st: Settings): ColDef[] => [
  ...dutyMoreColumns(st),
  ...leaveColumns(st),
  ...medColumns(st),
  ...moveColumns(),
  ...exitColumns(),
  ...weaponColumns(),
];
