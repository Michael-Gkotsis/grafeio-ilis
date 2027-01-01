// The rest of the card of a soldier: leaving, enlistment, border, duty limits and exclusions, weapon, private fields.
//
// Purpose: `factMoreColumns()`: the facts that are not among the first ones (catalogueSoldier.ts).
// Does NOT: show the value of a private field (ΑΣΜ, family telephones, e-mail of a relative), ever; or judge a duty.
// Owner layer: core/tableview (pure).
// Why: every fact of the card can stand in a table.
// Covering test: test/tableview-facts-soldier.test.ts.
import { DOW_FULL, type ISODate } from '../lib/dates';
import type { Person, Skip } from '../model/person';
import { upper } from '../lib/text';
import { capCell, capCols, noDutySet, skipTxt } from '../duty/whoDoes';
import { limited } from '../duty/dutyIndex';
import { borderMonths } from '../leaves/balance';
import { enlistOf } from '../leaves/service';
import { LEAVE_SET_NAME, leaveSetOf } from '../leaves/sets';
import { factCol, type Spec } from './colHelpers';
import { PAGE } from './columnsMeta';
import type { ColDef } from './colDef';
import type { Ctx } from './ctx';
import { plannedOut } from './looks';
import type { CellV, ColPage } from './types';

const FROM_CARD = 'Από την καρτέλα του';

const words = (
  id: string,
  name: string,
  means: string,
  how = FROM_CARD,
  page: ColPage = PAGE.people,
  section = 'Στοιχεία',
): Spec => ({ id, name, section, means, how, page });

const text = (x: Spec, per: (c: Ctx, p: Person) => CellV): ColDef => factCol(x, per);
const num = (x: Spec, per: (c: Ctx, p: Person) => CellV): ColDef => factCol(x, per, { val: 'num' });
const date = (x: Spec, per: (c: Ctx, p: Person) => CellV): ColDef => factCol({ ...x, date: true }, per);
const yes = (x: Spec, has: (c: Ctx, p: Person) => boolean): ColDef =>
  factCol(x, (c, p) => (has(c, p) ? 'Ναι' : null), { count: 'Ναι' });

/** Day, hour, reason and new unit of «Εκτός δύναμης…»: as written on him, else the planned move. */
function leaving(p: Person): { on?: ISODate; at?: string; why?: string; to?: string } {
  if (p.outOn) return { on: p.outOn, at: p.outAt, why: p.outWhy, to: p.outTo };
  const m = plannedOut(p);
  return m ? { on: m.on, at: m.at, why: upper(m.why), to: m.where ? upper(m.where) : undefined } : {};
}

const outColumns = (): ColDef[] => {
  const how = 'Από το «Εκτός δύναμης…», και όταν είναι για αργότερα';
  const w = (id: string, name: string, means: string) => words(id, name, means, how, PAGE.admin);
  return [
    date(
      w('f.outOn', 'Εκτός δύναμης από', 'Η μέρα που φεύγει ή έφυγε από τη δύναμη'),
      (_c, p) => leaving(p).on ?? null,
    ),
    text(w('f.outHour', 'Εκτός δύναμης: ώρα', 'Η ώρα που φεύγει'), (_c, p) => leaving(p).at ?? null),
    text(w('f.outWhy', 'Εκτός δύναμης: λόγος', 'Γιατί φεύγει'), (_c, p) => leaving(p).why || null),
    text(w('f.outTo', 'Εκτός δύναμης: πού', 'Πού πηγαίνει'), (_c, p) => leaving(p).to || null),
  ];
};

const con = (c: Ctx, p: Person): boolean => leaveSetOf(p, c.s.settings.lists) === 'con';
const inBorder = (c: Ctx, p: Person): boolean => !!c.s.settings.border && con(c, p);

const serviceFacts = (): ColDef[] => [
  text(words('f.sicat', 'Κατηγορία Σ.Ι.', 'Η κατηγορία της Σ.Ι. του (Ι3 ή Ι4)'), (_c, p) => p.siCat || null),
  text(words('f.came', 'Ήρθε από', 'Η μονάδα από την οποία ήρθε', FROM_CARD, PAGE.admin), (_c, p) => p.came || null),
  date(
    words(
      'f.enlist',
      'Κατάταξη',
      'Η μέρα της κατάταξής του',
      'Η μέρα της καρτέλας του, αλλιώς της ΕΣΣΟ του',
      PAGE.admin,
    ),
    (c, p) => (con(c, p) ? enlistOf(p, c.s) : p.enlist) || null,
  ),
  text(
    words('f.leaveset', 'Κανόνες αδειών', 'Θητεία, ΕΠΟΠ ή ΟΒΑ', 'Από τον βαθμό του, ή όπως το διάλεξες', PAGE.admin),
    (c, p) => LEAVE_SET_NAME[leaveSetOf(p, c.s.settings.lists)],
  ),
  yes(
    words('f.resident', 'Μόνιμος κάτοικος', 'Αν είναι μόνιμος κάτοικος της παραμεθορίου', FROM_CARD, PAGE.admin),
    (c, p) => inBorder(c, p) && !!p.resident,
  ),
  num(
    words(
      'f.bbefore',
      'Μήνες παραμεθορίου πριν έρθει',
      'Πόσους μήνες ήταν σε παραμεθόριο μονάδα πριν έρθει',
      FROM_CARD,
      PAGE.admin,
    ),
    (c, p) => (inBorder(c, p) ? (p.borderBefore ?? 0) : null),
  ),
  num(
    {
      ...words(
        'lv.bmonths',
        'Μήνες στην παραμεθόριο',
        'Πόσους γεμάτους μήνες έχει σε παραμεθόριο',
        'Όπως στην καρτέλα του, ως τη μέρα του πίνακα',
        PAGE.admin,
        'Άδειες',
      ),
    },
    (c, p) => (c.s.settings.border && !p.resident ? borderMonths(c.s, p, c.period.ref) : null),
  ),
  yes(
    words(
      'f.over',
      'Μπορεί να περάσει το όριο',
      'Αν του επιτρέπεις να περάσει το όριο αδειών',
      FROM_CARD,
      PAGE.admin,
      'Άδειες',
    ),
    (_c, p) => !!p.overOk,
  ),
];

/** The names of the services he does not do: the ✕ and — cells of «Ποιος κάνει τι», for the set in force. */
function notDone(c: Ctx, p: Person): string[] {
  const cols = c.once('capCols', () => {
    const all = capCols(c.s.settings);
    const mine = all.filter((x) => x.phases.includes(c.s.settings.phase));
    return mine.length ? mine : all;
  });
  return c.once('notDone:' + p.id, () => cols.filter((col) => !capCell(c.s, p, col).on).map((col) => col.label));
}

const skipsOn = (c: Ctx, p: Person): Skip[] =>
  (p.skips || []).filter((k) => k.from <= c.period.ref && c.period.ref <= k.to);

const duty = (id: string, name: string, means: string, how: string, page: ColPage = PAGE.people): Spec =>
  words(id, name, means, how, page, 'Υπηρεσίες');

const dutyFacts = (): ColDef[] => [
  num(duty('f.monthmax', 'Υπηρεσίες τον μήνα, το πολύ', 'Το όριο του μήνα ενός ΕΠΟΠ ή ΟΒΑ', FROM_CARD), (c, p) =>
    limited(p, c.s.settings.lists) ? (p.monthMax ?? null) : null,
  ),
  yes(duty('f.noduty', 'Καμία υπηρεσία', 'Αν έχει «Καμία υπηρεσία»', FROM_CARD), (c, p) => noDutySet(c.s, p.id)),
  text(
    duty(
      'f.nocaps',
      'Δεν κάνει',
      'Οι υπηρεσίες που δεν κάνει',
      'Όπως στο «Ποιος κάνει τι», για το σετ που ισχύει',
      PAGE.guard,
    ),
    (c, p) => notDone(c, p).join(', ') || null,
  ),
  num(
    duty(
      'f.nocapsn',
      'Πόσες δεν κάνει',
      'Πόσες υπηρεσίες δεν κάνει',
      'Μετρά όσες γράφει η στήλη «Δεν κάνει»',
      PAGE.guard,
    ),
    (c, p) => notDone(c, p).length,
  ),
  text(
    duty('f.offdays', 'Μέρες χωρίς υπηρεσία', 'Οι μέρες της εβδομάδας που δεν κάνει υπηρεσία', FROM_CARD),
    (_c, p) =>
      [...(p.offDays || [])]
        .sort()
        .map((d) => DOW_FULL[d])
        .join(', ') || null,
  ),
  date(
    duty(
      'f.skip',
      'Χωρίς υπηρεσία ως',
      'Η τελευταία μέρα της εξαίρεσης που έχει τη μέρα του πίνακα',
      'Οι «Εξαιρέσεις» που καλύπτουν τη μέρα',
      PAGE.guard,
    ),
    (c, p) =>
      skipsOn(c, p)
        .map((k) => k.to)
        .sort()
        .pop() ?? null,
  ),
  text(
    duty(
      'f.skipwhy',
      'Εξαίρεση',
      'Τι γράφει η εξαίρεση που έχει τη μέρα του πίνακα, με τον λόγο',
      'Οι «Εξαιρέσεις» που καλύπτουν τη μέρα',
      PAGE.guard,
    ),
    (c, p) => skipsOn(c, p).map(skipTxt).join(' · ') || null,
  ),
];

const WEAPON: ['wtype' | 'rack' | 'wpos', string, string][] = [
  ['wtype', 'Τύπος όπλου', 'Ο τύπος του όπλου του'],
  ['rack', 'Οπλοβαστός', 'Η θέση του όπλου του στον οπλοβαστό'],
  ['wpos', 'Θέση όπλου', 'Η «Θέση» του όπλου του'],
];

const weaponFacts = (): ColDef[] =>
  WEAPON.map(([key, name, means]) =>
    text(words('f.' + key, name, means, FROM_CARD, PAGE.weapons, 'Οπλισμός'), (_c, p) => p[key]?.trim() || null),
  );

const HAS: ['asm' | 'momPhone' | 'dadPhone' | 'relEmail', string, string, string][] = [
  ['asm', 'has.asm', 'ΑΣΜ', 'γραμμένο ΑΣΜ'],
  ['momPhone', 'has.momPhone', 'Τηλέφωνο μητέρας', 'γραμμένο τηλέφωνο μητέρας'],
  ['dadPhone', 'has.dadPhone', 'Τηλέφωνο πατέρα', 'γραμμένο τηλέφωνο πατέρα'],
  ['relEmail', 'has.relEmail', 'E-mail συγγενή', 'γραμμένο e-mail συγγενή'],
];

const privates = (): ColDef[] =>
  HAS.map(([key, id, name, word]) =>
    factCol(
      {
        ...words(id, name, 'Αν έχει ' + word + ' στην καρτέλα του', 'Γράφει μόνο «έχει» ή «δεν έχει»'),
        section: 'Κενά στοιχεία',
        not: 'Την τιμή: δεν φαίνεται ποτέ εδώ',
      },
      (_c, p) => (p[key]?.trim() ? 'έχει' : 'δεν έχει'),
      { count: 'έχει' },
    ),
  );

/** The added facts of the soldier. */
export const factMoreColumns = (): ColDef[] => [
  ...serviceFacts(),
  ...outColumns(),
  ...dutyFacts(),
  ...weaponFacts(),
  ...privates(),
];
