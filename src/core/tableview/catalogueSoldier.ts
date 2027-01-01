// The facts of a soldier: what his card says, «έχει» / «δεν έχει» for private fields, and the unit's own fields.
//
// Purpose: `factColumns(state)`.
// Does NOT: show the value of a private field (phone, IBAN, ΑΜΚΑ, ΑΦΜ, e-mail, blood group), ever.
// Owner layer: core/tableview (pure). Texts: the approved list of the page (Michael).
// Covering tests: test/tableview-catalogue.test.ts, test/tableview-catalogue-who.test.ts.
import { addDays, type ISODate } from '../lib/dates';
import type { OwnField } from '../model/ownField';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { coversDay, type Status } from '../model/status';
import { statusesAt } from '../duty/presence';
import { serveMonths } from '../leaves/service';
import { leaveSetOf } from '../leaves/sets';
import { fieldsFor, ownDecimals, ownNum, typeOf } from '../people/ownFields';
import { statusLbl } from '../people/kinds';
import { factCol, type Spec } from './colHelpers';
import { NOW_TEXT, PAGE } from './columnsMeta';
import type { ColDef } from './colDef';
import type { Ctx } from './ctx';
import { canSplit, placeOf } from './groups';
import { exact, ownValueCol } from './ownCol';
import { leaveDayOf } from './perNumbers';
import { MAN_COL } from './compare';
import type { CellV, ColPage, GroupKey, LineGroup, RowSpec } from './types';

const OWN_SECTION = 'Δικά μου πεδία';
const OWN_FAMILY = { id: 'of', label: 'Μία στήλη για κάθε δικό μου πεδίο' };
const OWN_TOTALS = { id: 'ofs', label: 'Άθροισμα και μέσος όρος' };

const FACTS: [LineGroup, string, string][] = [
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

const fact = (id: string, name: string, means: string, how: string, page: ColPage = PAGE.people): Spec => ({
  id,
  name,
  section: 'Στοιχεία',
  means,
  how,
  page,
});

/** The label of the group of a soldier for `key`; null when he has none (or the unit cannot split by it). */
const factCell = (c: Ctx, key: GroupKey, p: Person): CellV => {
  if (!canSplit(c.s, key)) return null;
  const at = c.once('place:' + key, () => placeOf(c.s, key))(p);
  return at.id ? at.label : null;
};

const grouped = (): ColDef[] =>
  FACTS.map(([key, name, means]) => ({
    ...factCol(fact('f.' + key, name, means, 'Από την καρτέλα του'), (c, p) => factCell(c, key, p)),
    group: key,
  }));

/** The soldier himself: the filter «Στρατιώτης». No row kind takes it as a column (the first column has the name). */
const man = (): ColDef => ({
  ...factCol(fact(MAN_COL, 'Στρατιώτης', 'Οι στρατιώτες που διάλεξες', 'Με το όνομά τους'), (_c, p) => String(p.id)),
  rows: [],
  group: 'man',
  local: true,
});

/** The words of the statuses of the reference day; «Παρών» when there is none. */
const stateText = (c: Ctx, p: Person): CellV => {
  const day = c.day(c.period.ref);
  const l = statusesAt(day.vc.s, p.id, day.d, day.vc.at);
  return [...new Set(l.map((x) => statusLbl(x, c.s.settings.lists)))].join(', ') || 'Παρών';
};

/** The last «Έως» of the records, at least `from` (days compare as text). */
const latest = (l: { to: ISODate }[], from: ISODate): ISODate => [from, ...l.map((x) => x.to)].sort()[l.length];

/** The last day of the absence that covers the reference day, with the absences that continue it; null if it is open. */
function backOn(c: Ctx, p: Person): ISODate | null {
  const l: Status[] = c.absences.get(p.id) || [];
  const now = l.filter((a) => coversDay(a, c.period.ref));
  if (!now.length) return null;
  let chain = now;
  let end = latest(now, now[0].to);
  for (;;) {
    const more = l.filter((a) => !chain.includes(a) && a.from <= addDays(end, 1) && a.to > end);
    if (!more.length) break;
    chain = [...chain, ...more];
    end = latest(more, end);
  }
  return chain.some((a) => a.open) ? null : end;
}

const more = (): ColDef[] => [
  factCol(
    fact('f.weapon', 'Αριθμός όπλου', 'Ο αριθμός του όπλου του', 'Από την καρτέλα του'),
    (_c, p) => p.weapon?.trim() || null,
  ),
  factCol(
    { ...fact('f.in', 'Ήρθε στις', 'Η μέρα που ήρθε στη μονάδα', 'Από την καρτέλα του'), date: true },
    (_c, p) => p.inOn ?? null,
  ),
  factCol(
    {
      ...fact(
        'f.disch',
        'Μέρα απόλυσης',
        'Η μέρα που απολύεται ή φεύγει',
        'Η μέρα του «Εκτός δύναμης…» αν υπάρχει, αλλιώς υπολογίζεται από την κατάταξη και τη θητεία του',
        PAGE.admin,
      ),
      date: true,
    },
    (c, p) => leaveDayOf(c, p)?.on ?? null,
  ),
  factCol(
    fact(
      'f.serve',
      'Μήνες θητείας',
      'Πόσους μήνες θητεία κάνει (ο ΕΠΟΠ και ο ΟΒΑ δεν κάνουν)',
      'Από την καρτέλα του, στα «Διοικητικά»',
      PAGE.admin,
    ),
    (c, p) => (leaveSetOf(p, c.s.settings.lists) === 'con' ? serveMonths(p) : null),
    { val: 'num' },
  ),
  factCol(
    fact(
      'f.attached',
      'Αποσπασμένος σε εμάς',
      'Αν είναι στρατιώτης άλλης μονάδας με απόσπαση σε εμάς',
      'Το σημάδι «Αποσπασμένος» της καρτέλας του',
    ),
    (_c, p) => (p.attached ? 'Ναι' : null),
    { count: 'Ναι' },
  ),
  factCol(
    fact(
      'f.state',
      'Κατάσταση',
      'Τι ισχύει για αυτόν τη μέρα του πίνακα',
      'Οι δηλώσεις που καλύπτουν τη μέρα. Χωρίς δήλωση γράφει «Παρών»',
    ),
    stateText,
  ),
  factCol(
    {
      ...fact(
        'f.back',
        'Επιστρέφει στις',
        'Η τελευταία μέρα της απουσίας που έχει τώρα',
        'Η μέρα «Έως». Αν η απουσία συνεχίζει με άλλη χωρίς κενό, η μέρα της τελευταίας',
        PAGE.ends,
      ),
      not: 'Απουσίες χωρίς λήξη',
      date: true,
    },
    backOn,
  ),
];

type Private = 'phone' | 'iban' | 'amka' | 'afm' | 'email' | 'blood';
const HAS: [Private, string, string, string][] = [
  ['phone', 'Τηλέφωνο', 'τηλέφωνο', 'γραμμένο'],
  ['iban', 'IBAN', 'IBAN', 'γραμμένο'],
  ['amka', 'ΑΜΚΑ', 'ΑΜΚΑ', 'γραμμένο'],
  ['afm', 'ΑΦΜ', 'ΑΦΜ', 'γραμμένο'],
  ['email', 'E-mail', 'e-mail', 'γραμμένο'],
  ['blood', 'Ομάδα αίματος', 'ομάδα αίματος', 'γραμμένη'],
];

const privates = (): ColDef[] =>
  HAS.map(([key, name, word, written]) =>
    factCol(
      {
        id: 'has.' + key,
        name,
        section: 'Κενά στοιχεία',
        means: 'Αν έχει ' + written + ' ' + word + ' στην καρτέλα του',
        how: 'Γράφει μόνο «έχει» ή «δεν έχει»',
        not: 'Την τιμή: δεν φαίνεται ποτέ εδώ',
        page: PAGE.people,
      },
      (_c, p) => (p[key]?.trim() ? 'έχει' : 'δεν έχει'),
      { count: 'έχει' },
    ),
  );

/** A field that 2 or more offices of a total have is not a column of one office. */
const localCol = (f: OwnField): { local?: true } => (f.common ? {} : { local: true });

/** The column of one own field, as the card says it; a number also adds up under the soldiers. */
function ownColumn(f: OwnField): ColDef {
  const v = ownValueCol(f);
  const x = {
    id: 'of:' + f.id,
    name: f.name,
    section: OWN_SECTION,
    means: 'Το πεδίο «' + f.name + '» που έφτιαξες',
    how: 'Από την καρτέλα του',
    page: PAGE.people,
    family: OWN_FAMILY,
    ...localCol(f),
    ...v.words,
    ...(v.date ? { date: true as const } : {}),
  };
  const per = (_c: Ctx, p: Person): CellV => v.get('p:' + p.id);
  if (v.val !== 'num') {
    const col = factCol(x, per, v.mark ? { count: v.mark } : {});
    // an office without the field has no number, not «0»
    return f.lacks && col.agg ? { ...col, agg: () => null } : col;
  }
  const agg = (_c: Ctx, m: Person[]) => sumOfOwn(numbers(f, m));
  return { ...factCol(x, per, { val: 'num' }), dec: v.dec, total: 'count', ownSum: true, agg };
}

const numbers = (f: OwnField, m: Person[]): number[] => m.flatMap((p) => ownNum(f, 'p:' + p.id) ?? []);
const sumOfOwn = (l: number[]): number | null => (l.length ? exact(l.reduce((a, b) => a + b, 0)) : null);

/** «Άθροισμα» and «Μέσος όρος» of a number field, for a line of a group or of the office. */
function ownTotals(f: OwnField): ColDef[] {
  const dec = ownDecimals(f);
  const live = (c: Ctx): boolean => c.period.ref === c.when.today;
  const x = {
    section: OWN_SECTION,
    how: 'Από την καρτέλα των στρατιωτών της γραμμής. Όποιος δεν έχει τιμή δεν μετρά',
    page: PAGE.people,
    family: OWN_TOTALS,
    ...localCol(f),
    now: true as const,
    days: NOW_TEXT,
    ownSum: true as const,
    clock: false,
    shape: 'fact' as const,
    val: 'num' as const,
    rows: ['group', 'office'] as RowSpec['by'][],
    each: (c: Ctx, p: Person): CellV => (live(c) ? ownNum(f, 'p:' + p.id) : null),
  };
  const values = (c: Ctx, m: Person[]) => (live(c) ? numbers(f, m) : []);
  return [
    {
      ...x,
      id: 'ofsum:' + f.id,
      name: 'Άθροισμα: ' + f.name,
      means: 'Το άθροισμα του πεδίου «' + f.name + '»',
      dec,
      total: 'count',
      agg: (c, m) => sumOfOwn(values(c, m)),
    },
    {
      ...x,
      id: 'ofavg:' + f.id,
      name: 'Μέσος όρος: ' + f.name,
      means: 'Ο μέσος όρος του πεδίου «' + f.name + '»',
      dec: dec === 2 ? 2 : 1,
      total: 'ratio',
      pair: (c, m) => {
        const l = values(c, m);
        return [sumOfOwn(l) ?? 0, l.length];
      },
      agg: (c, m) => {
        const l = values(c, m);
        return l.length ? sumOfOwn(l)! / l.length : null;
      },
    },
  ];
}

const own = (s: Partial<Pick<AppState, 'ownFields'>>): ColDef[] =>
  fieldsFor({ ownFields: s.ownFields }, 'p').flatMap((f) => [
    ownColumn(f),
    ...(typeOf(f) === 'num' ? ownTotals(f) : []),
  ]);

/** The fact columns of the soldier. */
export const factColumns = (s: Partial<Pick<AppState, 'ownFields'>>): ColDef[] => [
  ...grouped(),
  man(),
  ...more(),
  ...privates(),
  ...own(s),
];
