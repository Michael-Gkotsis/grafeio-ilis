// The records of «Στέλεχος»: the cadre in the strength on the reference day.
//
// Purpose: `CADRE` = columns and records (details, state of the day, duties and absence days of the period).
// Does NOT: count the state itself: present / κωλυόμενος / απών come from `cadreClassify`, the duties from `dutyIndex`,
//   so both equal «Δύναμη › Στελέχη» and «Υπηρεσίες στελεχών».
// Owner layer: core/tableview/things (pure).
// Why: the same people and numbers as the screens of the cadre.
// Covering test: test/tableview-things.test.ts.
import { cadreAbsOf, cadreAbsKinds } from '../../people/kinds';
import { readyCadreOf } from '../../people/cadreAbsOwn';
import { cadreStateOn } from '../../cadre/cadre';
import { placeWords } from '../../rooms/placeText';
import { dutyIndex } from '../../cadre/dutyCount';
import { dutyCfgOf, personOf } from '../../cadre/dutyCfg';
import { groupsOf } from '../../cadre/groupsOf';
import { cadreClassify } from '../../duty/hkaiCount';
import { countOf, onceKeyOfCadre } from '../../duty/dutyOnce';
import { isHol } from '../../duty/holidays';
import { dutyColsOn } from '../../duty/svcCol';
import { hkColLabel, isKolCol } from '../../people/hkRows';
import { liveCadreAbs } from '../../people/reprimand';
import { fieldsFor, ownDecimals, ownLine, ownNum, ownValue, typeOf } from '../../people/ownFields';
import { dmy, isWeekend, type ISODate } from '../../lib/dates';
import type { Cadre, CadreAbs } from '../../model/cadreRecord';
import { CADRE_ABS } from '../../model/cadreRecord';
import type { AppState } from '../../model/state';
import type { OwnField } from '../../model/ownField';
import { PAGE } from '../columnsMeta';
import { daysIn } from '../period';
import { fmtDayName } from '../fmt';
import type { Listed } from '../whoCommon';
import { dateCol, numCol, setCol, source, textCol, type Words } from './make';
import type { ThingCol, ThingCtx, ThingRec } from './types';

type Kind = 'present' | 'kol' | 'away';

interface CadreRec extends ThingRec {
  c: Cadre;
  /** «Παρών», or the reason of the state of the day. */
  state: string;
  kind: Kind;
  /** Duties of the period: day → number. */
  duties: [ISODate, number][];
  /** Last day with a duty up to the reference day. */
  last: ISODate | null;
  abs: CadreAbs[];
  days: ISODate[];
  s: AppState;
}

const w = (id: string, name: string, section: string, means: string, how: string): Words => ({
  id: 'cadre.' + id,
  name,
  section,
  means,
  how,
  page: PAGE.cadre,
});

const kindOfCol = (col: string | null, s: AppState): Kind =>
  !col || col === 'ey' ? 'present' : isKolCol(col, s.settings.lists) ? 'kol' : 'away';

/** The days of the period that a record of `list` covers, each once. */
const absentDays = (list: CadreAbs[], days: ISODate[]): number =>
  days.filter((d) => list.some((a) => a.from <= d && d <= a.to)).length;

const dutyList = (r: CadreRec, days: [ISODate, number][]): Listed => ({
  heads: ['Μέρα', 'Υπηρεσίες'],
  rows: days.map(([d, n]) => ({ cid: r.c.id, name: r.label, cells: [fmtDayName(d), String(n)] })),
  n: days.reduce((t, [, n]) => t + n, 0),
});

const dayList = (r: CadreRec, days: ISODate[]): Listed => ({
  heads: ['Μέρα'],
  rows: days.map((d) => ({ cid: r.c.id, name: r.label, cells: [dmy(d)] })),
  n: days.length,
});

const holidays = (r: CadreRec) => r.duties.filter(([d]) => isWeekend(d) || isHol(r.s.settings, d));
const sum = (l: [ISODate, number][]) => l.reduce((t, [, n]) => t + n, 0);

const details = (): ThingCol<CadreRec>[] => [
  textCol(
    'cadre',
    w('rank', 'Βαθμός', 'Στοιχεία', 'Ο βαθμός του', 'Από την καρτέλα του'),
    (r) => r.c.rank || null,
    true,
  ),
  textCol(
    'cadre',
    w('origin', 'Ο/Σ', 'Στοιχεία', 'Το όπλο ή το σώμα του', 'Από την καρτέλα του'),
    (r) => r.c.origin || null,
    true,
  ),
  textCol(
    'cadre',
    w('role', 'Θέση', 'Στοιχεία', 'Η θέση του στη μονάδα', 'Από την καρτέλα του'),
    (r) => r.c.role || null,
    true,
  ),
  textCol(
    'cadre',
    w('sex', 'Φύλο', 'Στοιχεία', 'Άνδρας ή γυναίκα, αν το έχεις γράψει', 'Από την καρτέλα του'),
    (r) => (r.c.sex === 'Α' ? 'Άνδρας' : r.c.sex === 'Θ' ? 'Γυναίκα' : null),
    true,
  ),
  textCol(
    'cadre',
    w('group', 'Ομάδα υπηρεσιών', 'Στοιχεία', 'Οι ομάδες υπηρεσιών του', 'Από τις «Ομάδες» των υπηρεσιών στελεχών'),
    (r) => {
      const names = new Map(dutyCfgOf(r.s.settings).groups.map((g) => [g.id, g.name]));
      const own = groupsOf(personOf(r.s, r.c.id)).flatMap((id) => names.get(id) ?? []);
      return own.length ? own.join(', ') : null;
    },
    true,
  ),
  textCol(
    'cadre',
    w('si', 'Σ.Ι.', 'Στοιχεία', 'Η σωματική ικανότητά του', 'Από την καρτέλα του'),
    (r) => r.c.si || null,
    true,
  ),
];

const state = (): ThingCol<CadreRec>[] => [
  textCol(
    'cadre',
    w(
      'state',
      'Κατάσταση της μέρας',
      'Κατάσταση',
      'Τι κάνει τη μέρα',
      'Η δήλωσή του, αλλιώς η υπηρεσία του με στήλη, αλλιώς «Παρών»',
    ),
    (r) => r.state,
    true,
  ),
  setCol(
    'cadre',
    w('isPresent', 'Παρόν', 'Κατάσταση', 'Είναι στους παρόντες τη μέρα', 'Όπως στη σελίδα «Δύναμη», με τους «Ε.Υ.»'),
    (r) => r.kind === 'present',
  ),
  setCol(
    'cadre',
    w('isKol', 'Κωλυόμενο', 'Κατάσταση', 'Είναι κωλυόμενος τη μέρα', 'Όπως στη σελίδα «Δύναμη»'),
    (r) => r.kind === 'kol',
  ),
  setCol(
    'cadre',
    w('isAway', 'Απόν', 'Κατάσταση', 'Λείπει τη μέρα', 'Όπως στη σελίδα «Δύναμη»'),
    (r) => r.kind === 'away',
  ),
];

const duties = (): ThingCol<CadreRec>[] => [
  numCol(
    'cadre',
    {
      ...w(
        'duties',
        'Υπηρεσίες',
        'Υπηρεσίες',
        'Πόσες υπηρεσίες έκανε στο διάστημα',
        'Θέσεις και πρόγραμμα στελεχών. Μια μέρα με «Μετρά για 1» μετρά μία φορά',
      ),
      page: PAGE.cadre,
      steps: true,
    },
    (r) => sum(r.duties),
    { list: (r) => dutyList(r, r.duties) },
  ),
  numCol(
    'cadre',
    {
      ...w(
        'hol',
        'ΣΚ και αργίες',
        'Υπηρεσίες',
        'Υπηρεσίες σε Σάββατο, Κυριακή ή αργία',
        'Όπως οι «Υπηρεσίες», μόνο σε αυτές τις μέρες',
      ),
      steps: true,
    },
    (r) => sum(holidays(r)),
    { list: (r) => dutyList(r, holidays(r)) },
  ),
  dateCol(
    'cadre',
    w(
      'last',
      'Τελευταία υπηρεσία',
      'Υπηρεσίες',
      'Η τελευταία μέρα με υπηρεσία',
      'Η πιο πρόσφατη μέρα ως τη μέρα του πίνακα',
    ),
    (r) => r.last,
  ),
];

const absences = (s: AppState): ThingCol<CadreRec>[] => {
  const lists = s.settings.lists;
  const used = new Set((s.cadreAbs || []).map((a) => cadreAbsOf(a.kind, lists)?.[0]));
  // a ready leave kind gets a column only once a record uses it
  const ready = readyCadreOf(lists);
  const shown = new Set(cadreAbsKinds(lists).flatMap((k) => (ready.has(k[0]) ? [] : [k[0]])));
  const builtin = new Set(CADRE_ABS.map((k) => k[0]));
  const kinds = cadreAbsKinds(lists, true).filter((k) => builtin.has(k[0]) || shown.has(k[0]) || used.has(k[0]));
  const ofKind = (r: CadreRec, key: string) => r.abs.filter((a) => cadreAbsOf(a.kind, lists)?.[0] === key);
  const coveredDays = (r: CadreRec, list: CadreAbs[]) =>
    r.days.filter((d) => list.some((a) => a.from <= d && d <= a.to));
  return [
    numCol(
      'cadre',
      {
        ...w(
          'days',
          'Μέρες απουσίας',
          'Απουσίες',
          'Πόσες μέρες του διαστήματος έλειπε',
          'Οι δηλώσεις του, η κάθε μέρα μία φορά',
        ),
        steps: true,
      },
      (r) => absentDays(r.abs, r.days),
      { list: (r) => dayList(r, coveredDays(r, r.abs)) },
    ),
    ...kinds.map(([key, name]) =>
      numCol<CadreRec>(
        'cadre',
        {
          ...w(
            'abs:' + key,
            name,
            'Απουσίες',
            'Μέρες με «' + name + '» στο διάστημα',
            'Οι δηλώσεις αυτού του είδους, η κάθε μέρα μία φορά',
          ),
          family: { id: 'cadre.abs', label: 'Μέρες για κάθε είδος απουσίας' },
          steps: true,
          ...(builtin.has(key) ? {} : { local: true as const }),
        },
        (r) => absentDays(ofKind(r, key), r.days),
        { list: (r) => dayList(r, coveredDays(r, ofKind(r, key))) },
      ),
    ),
  ];
};

/** The column of one own field, by its type: a phone says only «έχει» / «δεν έχει», a number is a real number. */
function ownColumn(f: OwnField): ThingCol<CadreRec> {
  const t = typeOf(f);
  const key = (r: CadreRec): string => 'c:' + r.c.id;
  const x = {
    ...w('of:' + f.id, f.name, 'Δικά μου πεδία', 'Το πεδίο «' + f.name + '» που έφτιαξες', 'Από την καρτέλα του'),
    local: true as const,
  };
  if (t === 'num')
    return { ...numCol<CadreRec>('cadre', x, (r) => ownNum(f, key(r)), { add: false }), dec: ownDecimals(f) };
  if (t === 'date') return { ...textCol<CadreRec>('cadre', x, (r) => ownValue(f, key(r)) || null), date: true };
  if (t === 'phone') {
    const words = { how: 'Γράφει μόνο «έχει» ή «δεν έχει»', not: 'Την τιμή: δεν φαίνεται ποτέ εδώ' };
    return textCol<CadreRec>('cadre', { ...x, ...words }, (r) => (ownValue(f, key(r)) ? 'έχει' : 'δεν έχει'), true);
  }
  return textCol<CadreRec>('cadre', x, (r) => ownLine(f, key(r)) || null, true);
}

const own = (s: AppState): ThingCol<CadreRec>[] => fieldsFor(s, 'c').map(ownColumn);

/** The places in the κατόψεις; none while the unit has no κάτοψη. */
const places = (s: AppState): ThingCol<CadreRec>[] => {
  if (!s.roomPlans?.length) return [];
  const x = (id: string, name: string, means: string, how: string): Words => ({
    ...w(id, name, 'Θάλαμοι', means, how),
    page: PAGE.rooms,
  });
  const words = (r: CadreRec) => placeWords(r.s, `c:${r.c.id}`);
  return [
    textCol(
      'cadre',
      x('bed', 'Κρεβάτι', 'Το κρεβάτι του', 'Από τις κατόψεις, όπως είναι σήμερα'),
      (r) => words(r).bed || null,
    ),
    textCol(
      'cadre',
      x('locker', 'Φοριαμός', 'Οι φοριαμοί του', 'Από τις κατόψεις, όπως είναι σήμερα'),
      (r) => words(r).lockers || null,
    ),
    setCol(
      'cadre',
      x('livesIn', 'Μένει στη μονάδα', 'Αν κοιμάται στη μονάδα', 'Από την καρτέλα του'),
      (r) => !!r.c.livesIn,
    ),
  ];
};

const cols = (s: AppState): ThingCol<CadreRec>[] => [
  ...details(),
  ...state(),
  ...duties(),
  ...absences(s),
  ...places(s),
  ...own(s),
];

/** The duties of each member: the days of the period, and the last day up to the reference day. */
function dutiesOf(s: AppState, from: ISODate, to: ISODate, ref: ISODate) {
  const idx = dutyIndex(s);
  return (c: Cadre): { duties: [ISODate, number][]; last: ISODate | null } => {
    const all = [...(idx.get(c.id) || [])].map(([d, x]): [ISODate, number] => [
      d,
      countOf(s.dutyOnce, d, onceKeyOfCadre(c.id), x.roster.length + x.seat.length),
    ]);
    const past = all.filter(([d, n]) => n > 0 && d <= ref).map(([d]) => d);
    return {
      duties: all.filter(([d, n]) => n > 0 && d >= from && d <= to).sort((a, b) => a[0].localeCompare(b[0])),
      last: past.sort()[past.length - 1] ?? null,
    };
  };
}

function items({ s, from, to, ref }: ThingCtx): CadreRec[] {
  const duty = dutiesOf(s, from, to, ref);
  const days = daysIn(from, to);
  const lists = s.settings.lists;
  return cadreClassify(s, ref, dutyColsOn(s, ref)).flatMap((h): CadreRec[] => {
    const c = h.c;
    if (h.kind !== 'cadre' || !c) return [];
    const kind = kindOfCol(h.col, s);
    const stated = h.col ? cadreStateOn(s, c.id, ref)?.label || hkColLabel(h.col, lists) : 'Παρών';
    return [
      {
        key: 'c:' + c.id,
        label: (c.last + ' ' + c.first).trim(),
        cid: c.id,
        c,
        s,
        state: stated,
        kind,
        abs: liveCadreAbs(s.cadreAbs || [], lists).filter((a) => a.cid === c.id && a.to >= from && a.from <= to),
        days,
        ...duty(c),
      },
    ];
  });
}

/** «Στέλεχος». */
export const CADRE = source<CadreRec>('cadre', cols, items);
