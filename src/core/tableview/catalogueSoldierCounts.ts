// More counts of one soldier over the period: days taken of each leave kind, penalties of each kind, moves, requests
// made into a leave, days present, prevented and absent.
//
// Purpose: `countMoreColumns(state)`.
// Does NOT: count in a new way: leaves by `usedDays` (the card), days by `daysOfStatuses`, moves from the table
//   «Κίνηση δύναμης», presence from the day sets of «Δύναμη».
// Owner layer: core/tableview (pure).
// Covering test: test/tableview-facts-soldier.test.ts.
import type { ISODate } from '../lib/dates';
import type { Person } from '../model/person';
import type { Settings } from '../model/settings';
import type { Status } from '../model/status';
import { usedDays, yearFor } from '../leaves/balance';
import { rulesOf } from '../leaves/rules';
import { isReprimand } from '../people/reprimand';
import { itemKey, listRows } from '../people/ranks';
import { counted, perCol } from './colHelpers';
import { PAGE } from './columnsMeta';
import type { ColDef } from './colDef';
import type { Ctx } from './ctx';
import { daysIn } from './period';
import { startFor } from './perNumbers';
import { dayLines, listed, spanDays, spans, spec } from './soldierCols';
import { SMOVE } from './things/smove';

/** Every leave kind that has a rule for some soldier: key → name. */
const leaveRuleKeys = (st: Settings): [string, string][] => [
  ...new Map(
    (['con', 'pro', 'oba'] as const).flatMap((set) =>
      Object.values(rulesOf(st, set)).map((r): [string, string] => [r.key, r.name]),
    ),
  ).entries(),
];

const takenColumns = (st: Settings): ColDef[] =>
  leaveRuleKeys(st).map(([key, name]) => {
    const taken = (c: Ctx, p: Person) =>
      usedDays(c.s, p, key, c.period.ref, undefined, yearFor(c.s, p, key, c.period.ref));
    return counted(
      {
        ...spec(
          'lu:' + key,
          name + ': πήρε συνολικά',
          'Άδειες',
          'Πόσες μέρες «' + name + '» έχει πάρει',
          'Όπως στην καρτέλα του, με τις μέρες «πριν έρθει» (ΕΠΟΠ και ΟΒΑ: του έτους)',
          PAGE.admin,
        ),
        family: { id: 'lu', label: 'Μέρες που πήρε για κάθε είδος άδειας' },
        days: 'Δεν κοιτά το διάστημα του πίνακα',
      },
      taken,
    );
  });

/** The penalties (not the ones that wait) of each soldier, also the «Επίπληξη». */
const punsOf = (c: Ctx, p: Person, key: string): Status[] =>
  (
    c
      .once('puns', () =>
        c.s.statuses.reduce((m, x) => {
          if (x.type !== 'PUN' || x.pending || !x.kind) return m;
          const l = m.get(x.pid);
          if (l) l.push(x);
          else m.set(x.pid, [x]);
          return m;
        }, new Map<number, Status[]>()),
      )
      .get(p.id) || []
  ).filter((x) => itemKey(x.kind!) === key);

const family = (id: string, label: string) => ({ family: { id, label } });

const penaltyColumns = (st: Settings): ColDef[] =>
  listRows(st.lists, 'punKinds').flatMap(({ name }) => {
    const key = itemKey(name);
    const count = listed(
      {
        ...spec(
          'pn:' + key,
          name + ': φορές',
          'Ποινές',
          'Πόσες ποινές «' + name + '» του επιβλήθηκαν στο διάστημα',
          'Οι ποινές αυτού του είδους που αρχίζουν μέσα στο διάστημα',
          PAGE.pun,
        ),
        ...family('pn', 'Φορές για κάθε είδος ποινής'),
      },
      (c, p) =>
        spans(
          punsOf(c, p, key).filter((x) => x.from >= c.period.from && x.from <= c.period.to),
          () => name,
        ),
    );
    // a reprimand is only a record: it has no days
    if (isReprimand({ type: 'PUN', kind: name }, st.lists)) return [count];
    const days = spanDays(
      {
        ...spec(
          'pnd:' + key,
          name + ': μέρες',
          'Ποινές',
          'Πόσες μέρες του διαστήματος έχει ποινή «' + name + '»',
          'Κάθε μέρα μετρά μία φορά',
          PAGE.pun,
        ),
        ...family('pnd', 'Μέρες για κάθε είδος ποινής'),
      },
      (c, p) =>
        punsOf(c, p, key)
          .map((x) => (x.open ? { ...x, to: c.period.to } : x))
          .filter((x) => x.from <= c.period.to && x.to >= c.period.from),
    );
    return [count, days];
  });

/** The start days of the moves of each soldier, as the table «Κίνηση δύναμης» has them. */
const movesOf = (c: Ctx, p: Person): ISODate[] =>
  c
    .once('smoves', () => {
      const { from, to, ref } = c.period;
      const t = SMOVE.load({ s: c.s, when: c.when, from, to, ref });
      return t.recs.reduce((m, r, at) => {
        const l = m.get(r.pid!) || [];
        return m.set(r.pid!, [...l, String(t.cell(at, 'smove.from'))]);
      }, new Map<number, ISODate[]>());
    })
    .get(p.id) || [];

/** The last day that has happened: the reference day, the end of the period or today, whichever is first. */
const lastPast = (c: Ctx): ISODate => [c.period.ref, c.period.to, c.when.today].sort()[0];

const presenceColumn = (id: string, name: string, means: string, set: 'str.present' | 'str.kol' | 'str.away'): ColDef =>
  listed(
    spec(
      id,
      name,
      'Στοιχεία',
      means,
      'Κάθε μέρα του διαστήματος ως σήμερα, όπως στη σελίδα «Δύναμη»',
      PAGE.strength,
      'Μέρες πριν έρθει και μέρες που δεν ήρθαν ακόμα',
    ),
    (c, p) =>
      dayLines(
        daysIn(c.period.from, c.period.to).filter(
          (d) => d >= startFor(c, p) && d <= lastPast(c) && c.day(d).set(set).has(p.id),
        ),
      ),
  );

const others = (): ColDef[] => [
  perCol(
    spec(
      'pd.reqok',
      'Αιτήσεις που εγκρίθηκαν',
      'Άδειες',
      'Πόσες αιτήσεις του διαστήματος εγκρίθηκαν',
      'Οι αιτήσεις με ημερομηνία μέσα στο διάστημα που έχουν εγκριθεί',
      PAGE.requests,
    ),
    'count',
    ['person', 'group', 'office'],
    {
      per: (c, p) =>
        c.s.requests.filter(
          (r) => r.pid === p.id && r.decision === 'ok' && r.date >= c.period.from && r.date <= c.period.to,
        ).length,
    },
    (c, m) => {
      const ids = new Set(m.map((p) => p.id));
      return c.s.requests.filter(
        (r) => ids.has(r.pid) && r.decision === 'ok' && r.date >= c.period.from && r.date <= c.period.to,
      ).length;
    },
  ),
  listed(
    spec(
      'pd.moves',
      'Κινήσεις δύναμης (φορές)',
      'Κινήσεις',
      'Πόσες κινήσεις δύναμης έχει στο διάστημα',
      'Αποσπάσεις, κινήσεις με δικό σου λόγο, έξοδοι από τη δύναμη και επιστροφές, όπως στον πίνακα «Κίνηση δύναμης»',
      PAGE.moves,
    ),
    (c, p) => dayLines(movesOf(c, p)),
  ),
  presenceColumn('pd.present', 'Μέρες παρών', 'Πόσες μέρες του διαστήματος ήταν στους παρόντες', 'str.present'),
  presenceColumn('pd.kol', 'Μέρες κωλυόμενος', 'Πόσες μέρες του διαστήματος ήταν κωλυόμενος', 'str.kol'),
  presenceColumn('pd.gone', 'Μέρες απών', 'Πόσες μέρες του διαστήματος έλειπε', 'str.away'),
];

/** The added counts of the soldier. */
export const countMoreColumns = (st: Settings): ColDef[] => [...takenColumns(st), ...penaltyColumns(st), ...others()];
