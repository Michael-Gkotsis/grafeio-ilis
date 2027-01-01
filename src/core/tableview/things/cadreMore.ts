// The rest of «Στέλεχος»: card facts, duties of each service, leave quotas, απαλλαγές, penalties, measures.
//
// Purpose: `cadreMore(state)`: the columns that are not among the first ones (cadre.ts).
// Does NOT: count in a new way: quotas by `quotaBalances`, απαλλαγές by `apalLeft`, services as «Σύνολα περιόδου»
//   (`dutyIndex`), measures by `measureItems`. It never shows the value of a private field (ΑΜ, phone, IBAN, ΑΜΚΑ, ΑΦΜ),
//   and never the name of a ready benefit measure.
// Owner layer: core/tableview/things (pure).
// Covering test: test/tableview-facts-cadre.test.ts.
import { apalLeft, leaveCfgOf, quotaBalances, type QuotaBal } from '../../cadre/balance';
import { dutyCfgOf, personOf } from '../../cadre/dutyCfg';
import { dutyIndex, type DayDuty } from '../../cadre/dutyCount';
import { measureItems } from '../../cadre/measureList';
import { isReadyId, PRIVATE_MEASURE } from '../../cadre/readyMeasures';
import { dmy, type ISODate } from '../../lib/dates';
import type { CadreService } from '../../model/cadreRecord';
import type { AppState } from '../../model/state';
import { hkRowLabel } from '../../model/unit';
import { cadreAbsOf } from '../../people/kinds';
import { fmtDayName } from '../fmt';
import type { Listed } from '../whoCommon';
import { type CadreRec, w } from './cadreRec';
import { dateCol, numCol, textCol, type Words } from './make';
import type { ThingCol } from './types';

/** Computed once for each record object (the records of one question). */
const memo = <T>(f: (r: CadreRec) => T): ((r: CadreRec) => T) => {
  const done = new WeakMap<CadreRec, T>();
  return (r) => {
    if (!done.has(r)) done.set(r, f(r));
    return done.get(r) as T;
  };
};

const word = (id: string, name: string, section: string, means: string, how = 'Από την καρτέλα του'): Words =>
  w(id, name, section, means, how);

const text = (x: Words, get: (r: CadreRec) => string | null | undefined, split = true): ThingCol<CadreRec> =>
  textCol<CadreRec>('cadre', x, (r) => get(r)?.trim() || null, split || undefined);
const date = (x: Words, get: (r: CadreRec) => ISODate | null | undefined): ThingCol<CadreRec> =>
  dateCol<CadreRec>('cadre', x, (r) => get(r) ?? null);
const num = (x: Words, get: (r: CadreRec) => number | null, add = true): ThingCol<CadreRec> =>
  numCol<CadreRec>('cadre', x, get, { add });

const facts = (): ThingCol<CadreRec>[] => [
  text(word('hk', 'Γραμμή ΗΚΑΙ', 'Στοιχεία', 'Η γραμμή του στην ημερήσια κατάσταση'), (r) =>
    r.c.hk ? hkRowLabel(r.c.hk, r.s.settings) : null,
  ),
  text(word('eid', 'Ειδικότητα', 'Στοιχεία', 'Η ειδικότητά του'), (r) => r.c.eid),
  text(word('religion', 'Θρήσκευμα', 'Στοιχεία', 'Το θρήσκευμά του'), (r) => r.c.religion),
  text(word('ranknext', 'Νέος βαθμός', 'Στοιχεία', 'Ο βαθμός που αποφάσισες για αργότερα'), (r) => r.c.rankNext?.rank),
  date(
    word('ranknextfrom', 'Νέος βαθμός από', 'Στοιχεία', 'Η μέρα που αρχίζει ο νέος βαθμός'),
    (r) => r.c.rankNext?.from,
  ),
  date(
    word('outon', 'Εκτός δύναμης από', 'Στοιχεία', 'Η μέρα που φεύγει από τη δύναμη', 'Από το «Εκτός δύναμης…»'),
    (r) => r.c.outOn,
  ),
  text(word('outwhy', 'Εκτός δύναμης: λόγος', 'Στοιχεία', 'Γιατί φεύγει'), (r) => r.c.outWhy),
  text(word('outto', 'Εκτός δύναμης: πού', 'Στοιχεία', 'Πού πηγαίνει'), (r) => r.c.outTo),
];

const weapon = (): ThingCol<CadreRec>[] => [
  text(word('weapon', 'Αριθμός όπλου', 'Οπλισμός', 'Ο αριθμός του όπλου του'), (r) => r.c.weapon, false),
  text(word('wtype', 'Τύπος όπλου', 'Οπλισμός', 'Ο τύπος του όπλου του'), (r) => r.c.wtype),
  text(word('rack', 'Οπλοβαστός', 'Οπλισμός', 'Η θέση του όπλου του στον οπλοβαστό'), (r) => r.c.rack),
  text(word('wpos', 'Θέση όπλου', 'Οπλισμός', 'Η «Θέση» του όπλου του'), (r) => r.c.wpos),
];

/** The services of the cadre, each id once. */
const servicesOf = (s: AppState): CadreService[] => [
  ...new Map(
    dutyCfgOf(s.settings)
      .groups.flatMap((g) => g.services)
      .map((v) => [v.id, v]),
  ).values(),
];

/** The duties of the period of one member: day → the service of each duty. */
const svcDays = memo((r): [ISODate, string[]][] => {
  const days = dutyIndex(r.s).get(r.c.id) || new Map<ISODate, DayDuty>();
  return [...days]
    .filter(([d]) => d >= r.from && d <= r.to)
    .map(([d, x]): [ISODate, string[]] => [
      d,
      [...x.roster.map((y) => y.svc), ...x.seat.flatMap((y) => y.svc?.id ?? [])],
    ])
    .sort((a, b) => a[0].localeCompare(b[0]));
});

const svcList = (r: CadreRec, pick: (id: string) => boolean): Listed => {
  const days = svcDays(r)
    .map(([d, ids]): [ISODate, number] => [d, ids.filter(pick).length])
    .filter(([, n]) => n > 0);
  return {
    heads: ['Μέρα', 'Υπηρεσίες'],
    rows: days.map(([d, n]) => ({ cid: r.c.id, name: r.label, cells: [fmtDayName(d), String(n)] })),
    n: days.reduce((t, [, n]) => t + n, 0),
  };
};

const svcCol = (x: Words, pick: (id: string) => boolean): ThingCol<CadreRec> =>
  numCol<CadreRec>('cadre', { ...x, steps: true }, (r) => svcList(r, pick).n, { list: (r) => svcList(r, pick) });

const SEATS = 'Το πρόγραμμα στελεχών και οι θέσεις που μετρούν ως αυτή την υπηρεσία';

const duties = (s: AppState): ThingCol<CadreRec>[] => {
  const services = servicesOf(s);
  const h24 = new Set(services.filter((v) => v.h24).map((v) => v.id));
  return [
    ...services.map((v) =>
      svcCol(
        {
          ...word('svc:' + v.id, v.name, 'Υπηρεσίες', 'Πόσες υπηρεσίες «' + v.name + '» έκανε στο διάστημα', SEATS),
          family: { id: 'cadre.svc', label: 'Μία στήλη για κάθε υπηρεσία στελεχών' },
          local: true,
        },
        (id) => id === v.id,
      ),
    ),
    svcCol(word('h24', '24ωρες υπηρεσίες', 'Υπηρεσίες', 'Πόσες 24ωρες υπηρεσίες έκανε στο διάστημα', SEATS), (id) =>
      h24.has(id),
    ),
    text(
      word('skip', 'Δεν κάνει ποτέ', 'Υπηρεσίες', 'Οι υπηρεσίες που δεν κάνει ποτέ', 'Από το «Ποιος κάνει τι»'),
      (r) => {
        const own = new Set(personOf(r.s, r.c.id).skip || []);
        return services
          .filter((v) => own.has(v.id))
          .map((v) => v.name)
          .join(', ');
      },
    ),
    {
      ...num(
        word(
          'noduty',
          'Μέρες «Δεν θέλει υπηρεσία»',
          'Υπηρεσίες',
          'Πόσες μέρες του διαστήματος έχει «Δεν θέλει υπηρεσία»',
          'Από το «Πρόγραμμα αδειών», κάθε μέρα μία φορά',
        ),
        (r) => {
          const mine = (r.s.cadreNoDuty || []).filter((x) => x.cid === r.c.id);
          return r.days.filter((d) => mine.some((x) => x.from <= d && d <= x.to)).length;
        },
      ),
      steps: true,
    },
    num(
      word('monthmax', 'Υπηρεσίες τον μήνα, το πολύ', 'Υπηρεσίες', 'Το δικό του όριο του μήνα'),
      (r) => r.c.monthMax ?? null,
      false,
    ),
    text(
      word(
        'measures',
        'Ευεργετικά μέτρα',
        'Υπηρεσίες',
        'Τα μέτρα που ισχύουν για αυτόν τη μέρα του πίνακα',
        'Από τα «Ευεργετικά Μέτρα». Για μέτρο του ΦΕΚ γράφει μόνο «' + PRIVATE_MEASURE + '»',
      ),
      (r) => measuresOn(r.s, r.ref).get(r.c.id),
      false,
    ),
  ];
};

const measureCache = new WeakMap<AppState, Map<ISODate, Map<string, string>>>();

/** cid → the words of the measures that hold on `day`. */
function measuresOn(s: AppState, day: ISODate): Map<string, string> {
  const byDay = measureCache.get(s) || new Map<ISODate, Map<string, string>>();
  measureCache.set(s, byDay);
  const hit = byDay.get(day);
  if (hit) return hit;
  const names = measureItems(s, day).reduce((m, it) => {
    const name = isReadyId(it.id) ? PRIVATE_MEASURE : it.name;
    return it.members
      .filter((x) => x.state === 'live')
      .reduce((all, x) => all.set(x.cid, new Set([...(all.get(x.cid) || []), name])), m);
  }, new Map<string, Set<string>>());
  const out = new Map([...names].map(([cid, set]) => [cid, [...set].join(', ')]));
  byDay.set(day, out);
  return out;
}

const balOf = memo((r): QuotaBal[] => quotaBalances(r.s, r.c.id, Number(r.ref.slice(0, 4)), undefined, r.ref));

const LEAVE_HOW = 'Όπως στην καρτέλα του, για το έτος της μέρας του πίνακα';

const quotaColumns = (s: AppState): ThingCol<CadreRec>[] =>
  leaveCfgOf(s.settings).quotas.flatMap((q) => {
    const of = (id: string, label: string, means: string, get: (b: QuotaBal) => number) =>
      num(
        {
          ...word(id + ':' + q.id, q.name + ': ' + label, 'Άδειες', means, LEAVE_HOW),
          family: { id: 'cadre.' + id, label: 'Άδεια στελεχών: ' + label },
          ...(q.id === 'ka' || q.id === 'amd' ? {} : { local: true as const }),
        },
        (r) => {
          const b = balOf(r).find((x) => x.quota.id === q.id);
          return b ? get(b) : null;
        },
      );
    return [
      of('qent', 'δικαιούται', 'Πόσες μέρες «' + q.name + '» δικαιούται το έτος', (b) => b.entitled),
      of('qused', 'πήρε', 'Πόσες μέρες «' + q.name + '» πήρε το έτος', (b) => b.used),
      of('qleft', 'υπόλοιπο', 'Πόσες μέρες «' + q.name + '» του μένουν', (b) => b.left),
    ];
  });

const apal = (): ThingCol<CadreRec> =>
  num(word('apal', 'Απαλλαγές: υπόλοιπο', 'Άδειες', 'Πόσες απαλλαγές του μένουν', LEAVE_HOW), (r) =>
    apalLeft(r.s, r.c, Number(r.ref.slice(0, 4)), r.ref),
  );

/** His penalties that overlap the period (an «Επίπληξη» is only a record and is not here). */
const puns = (r: CadreRec) => r.abs.filter((a) => cadreAbsOf(a.kind, r.s.settings.lists)?.[2] === 'tim');

const penalties = (): ThingCol<CadreRec>[] => {
  const starts = (r: CadreRec) =>
    puns(r)
      .filter((a) => a.from >= r.from && a.from <= r.to)
      .sort((a, b) => a.from.localeCompare(b.from));
  const days = (r: CadreRec) => r.days.filter((d) => puns(r).some((a) => a.from <= d && d <= a.to));
  return [
    numCol<CadreRec>(
      'cadre',
      {
        ...word(
          'pun',
          'Ποινές (φορές)',
          'Ποινές',
          'Πόσες ποινές του επιβλήθηκαν στο διάστημα',
          'Οι ποινές που αρχίζουν μέσα στο διάστημα',
        ),
        steps: true,
      },
      (r) => starts(r).length,
      {
        list: (r) => ({
          heads: ['Από', 'Ως'],
          rows: starts(r).map((a) => ({ cid: r.c.id, name: r.label, cells: [dmy(a.from), dmy(a.to)] })),
          n: starts(r).length,
        }),
      },
    ),
    numCol<CadreRec>(
      'cadre',
      {
        ...word(
          'pundays',
          'Μέρες ποινής',
          'Ποινές',
          'Πόσες μέρες του διαστήματος έχει ποινή',
          'Κάθε μέρα μετρά μία φορά',
        ),
        steps: true,
      },
      (r) => days(r).length,
      {
        list: (r) => ({
          heads: ['Μέρα'],
          rows: days(r).map((d) => ({ cid: r.c.id, name: r.label, cells: [dmy(d)] })),
          n: days(r).length,
        }),
      },
    ),
  ];
};

type PrivateKey = 'am' | 'phone' | 'iban' | 'amka' | 'afm';
const HAS: [PrivateKey, string, string][] = [
  ['am', 'ΑΜ', 'γραμμένο ΑΜ'],
  ['phone', 'Τηλέφωνο', 'γραμμένο τηλέφωνο'],
  ['iban', 'IBAN', 'γραμμένο IBAN'],
  ['amka', 'ΑΜΚΑ', 'γραμμένο ΑΜΚΑ'],
  ['afm', 'ΑΦΜ', 'γραμμένο ΑΦΜ'],
];

const privates = (): ThingCol<CadreRec>[] =>
  HAS.map(([key, name, has]) =>
    text(
      {
        ...word(
          'has.' + key,
          name,
          'Κενά στοιχεία',
          'Αν έχει ' + has + ' στην καρτέλα του',
          'Γράφει μόνο «έχει» ή «δεν έχει»',
        ),
        not: 'Την τιμή: δεν φαίνεται ποτέ εδώ',
      },
      (r) => (r.c[key]?.trim() ? 'έχει' : 'δεν έχει'),
    ),
  );

/** The added columns of «Στέλεχος». */
export const cadreMore = (s: AppState): ThingCol<CadreRec>[] => [
  ...facts(),
  ...weapon(),
  ...duties(s),
  ...quotaColumns(s),
  apal(),
  ...penalties(),
  ...privates(),
];
