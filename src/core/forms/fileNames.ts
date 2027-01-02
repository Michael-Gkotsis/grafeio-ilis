// «Ονόματα αρχείων» (Ρυθμίσεις): the name of every file the app writes, with own name, separator and date format.
//
// Purpose: `fileName` / `fileNameOf` / `frouraName` (the file name), `fmtDate`, `defaultStem`, `FILE_ROWS` (the
//   table in Ρυθμίσεις), `safeName`, `newStem` («Νέο αρχείο…» in Ρυθμίσεις › Αρχεία Excel).
// Does NOT: write files or read the folder (main), or hold the setting types (core/model/fileNames.ts).
// Owner layer: core/forms (no fs, no Electron, no React); imports only from src/core.
// Why: @decision Michael 13/11. Without settings every file keeps exactly its old name: each file keeps its own
//   default date format (only the «ΗΚΑΙ» writes «13.11.26»).
// Covering tests: test/file-names.test.ts.
import { HK_MON, MONTHS, type ISODate } from '../lib/dates';
import { norm, upper } from '../lib/text';
import { reportOf } from '../model/unit';
import { imerTitle } from '../statuses/imer';
import { essoName } from '../esso/esso';
import { KIND } from '../excel-in/fields';
import type { ListKind } from '../model/bindings';
import type { Phase } from '../model/duty';
import type { Settings } from '../model/settings';
import { frouraFile, phaseName } from '../model/settingsAccess';
import { isOutsAll } from '../model/settings';
import type { DateFmt, FileId, FileSep } from '../model/fileNames';

const MON = ['Ιαν', 'Φεβ', 'Μάρ', 'Απρ', 'Μάι', 'Ιούν', 'Ιούλ', 'Αύγ', 'Σεπ', 'Οκτ', 'Νοέ', 'Δεκ'];
/** The date formats offered, in screen order. */
export const DATE_FMTS: DateFmt[] = ['d-m-Y', 'd-m-y', 'd.m.Y', 'd.m.y', 'd Mon y', 'd MON Y', 'Y-m-d'];
/** The separators offered, with their screen names. */
export const FILE_SEPS: [FileSep, string][] = [
  [' ', 'κενό'],
  ['-', 'παύλα'],
  ['.', 'τελεία'],
  ['_', 'κάτω παύλα'],
];

/**
 * One date in format `f`. year = false: without the year (the start of a weekend range: «14-11 έως 16-11-2026»),
 * except for Y-m-d.
 */
export function fmtDate(d: ISODate, f: DateFmt, year = true): string {
  const y = d.slice(0, 4);
  const m = d.slice(5, 7);
  const dd = d.slice(8, 10);
  const mi = +m - 1;
  switch (f) {
    case 'd-m-y':
      return dd + '-' + m + (year ? '-' + y.slice(2) : '');
    case 'd.m.Y':
      return dd + '.' + m + (year ? '.' + y : '');
    case 'd.m.y':
      return dd + '.' + m + (year ? '.' + y.slice(2) : '');
    case 'd Mon y':
      return dd + ' ' + MON[mi] + (year ? ' ' + y.slice(2) : '');
    case 'd MON Y':
      return dd + ' ' + HK_MON[mi] + (year ? ' ' + y : '');
    case 'Y-m-d':
      return y + '-' + m + '-' + dd;
    default:
      return dd + '-' + m + (year ? '-' + y : '');
  }
}
// The format every file had until now: only the «ΗΚΑΙ» writes «13.11.26»
const OLD_FMT: Partial<Record<FileId, DateFmt>> = { hkai: 'd.m.y' };
const stemOf: Record<FileId, (st: Settings) => string> = {
  froura: (st) => frouraFile(st, 'sven').trim(),
  frouraSpen: (st) => frouraFile(st, 'spen').trim(),
  hkai: (st) => reportOf(st),
  outs: (st) => (isOutsAll(st) ? 'ΕΞΟΔΟΥΧΟΙ-ΔΥΝΑΜΗ' : 'ΕΞΟΔΟΥΧΟΙ-ΠΑΡΑΜΕΝΟΝΤΕΣ'),
  hd: () => 'ΗΜΕΡΗΣΙΑ ΔΙΑΤΑΓΗ',
  weapons: () => 'ΟΠΛΙΣΜΟΣ',
  roster: () => 'ΣΥΝΟΛΙΚΟ ΔΥΝΑΜΟΛΟΓΙΟ',
  lists: () => 'ΔΥΝΑΜΟΛΟΓΙΟ ΚΑΤΑΣΤΑΣΕΙΣ',
  cadre: () => 'ΔΥΝΑΜΙΚΟ ΣΤΕΛΕΧΩΝ',
  cadreLeave: () => 'ΑΔΕΙΕΣ-ΑΠΑΛΛΑΓΕΣ ΣΤΕΛΕΧΩΝ',
  cadrePlan: () => 'ΠΡΟΓΡΑΜΜΑ ΑΔΕΙΩΝ ΣΤΕΛΕΧΩΝ',
  cadreDuty: () => 'ΥΠΗΡΕΣΙΕΣ ΣΤΕΛΕΧΩΝ',
  dutyCadre: () => 'ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ΣΤΕΛΕΧΩΝ',
  dutySoldiers: () => 'ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ΣΤΡΑΤΙΩΤΩΝ',
  monthCal: () => 'ΗΜΕΡΟΛΟΓΙΟ ΜΗΝΑ',
  unitSum: () => 'ΣΥΓΚΕΝΤΡΩΤΙΚΗ ΔΥΝΑΜΗ',
  personCard: () => 'ΑΤΟΜΙΚΗ ΚΑΡΤΕΛΑ',
  roomPlans: () => 'ΚΑΤΟΨΗ ΘΑΛΑΜΩΝ',
  weaponPlans: () => 'ΣΧΕΔΙΟ ΟΠΛΑΠΟΘΗΚΗΣ',
  campPlan: () => 'ΣΧΕΔΙΟ ΣΤΡΑΤΟΠΕΔΟΥ',
  assets: () => 'ΜΗΤΡΩΟ ΟΠΛΙΣΜΟΥ',
  vehicles: () => 'ΚΑΤΑΣΤΑΣΗ ΟΧΗΜΑΤΩΝ',
  imer: (st) => imerTitle(st),
  check: () => 'ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ',
  report: () => 'ΕΝΤΥΠΟ',
};
/** The old name of a file kind, without the date. */
export const defaultStem = (st: Settings, id: FileId): string => stemOf[id](st);

/** The rows of the table in Ρυθμίσεις, in order: screen name and extension. */
export const FILE_ROWS = (st: Settings): { id: FileId; label: string; ext: string }[] => [
  { id: 'froura', label: 'Φρουρά (ΣΒΕΝ)', ext: 'xlsx' },
  { id: 'frouraSpen', label: 'Φρουρά (' + phaseName(st, 'spen') + ')', ext: 'xlsx' },
  { id: 'hkai', label: reportOf(st), ext: 'xlsx' },
  { id: 'outs', label: 'Εξοδούχοι / Παραμένοντες', ext: 'xlsx' },
  { id: 'hd', label: 'Ημερήσια Διαταγή (Excel, Word)', ext: 'docx' },
  { id: 'weapons', label: 'Οπλισμός', ext: 'xlsx' },
  { id: 'roster', label: 'Συνολικό Δυναμολόγιο', ext: 'xlsx' },
  { id: 'lists', label: 'Δυναμολόγιο καταστάσεις', ext: 'xlsx' },
  { id: 'cadre', label: 'Δυναμικό στελεχών', ext: 'xlsx' },
  { id: 'cadreLeave', label: 'Άδειες και απαλλαγές στελεχών', ext: 'xlsx' },
  { id: 'cadrePlan', label: 'Πρόγραμμα αδειών στελεχών', ext: 'xlsx' },
  { id: 'cadreDuty', label: 'Υπηρεσίες στελεχών', ext: 'xlsx' },
  { id: 'dutyCadre', label: 'Έλεγχος υπηρεσιών στελεχών (περίοδος)', ext: 'xlsx' },
  { id: 'dutySoldiers', label: 'Έλεγχος υπηρεσιών στρατιωτών (περίοδος)', ext: 'xlsx' },
  { id: 'monthCal', label: 'Ημερολόγιο μήνα στρατιωτών', ext: 'xlsx' },
  { id: 'unitSum', label: 'Συγκεντρωτική δύναμη', ext: 'xlsx' },
  { id: 'personCard', label: 'Ατομική καρτέλα', ext: 'xlsx' },
  { id: 'roomPlans', label: 'Κάτοψη θαλάμων', ext: 'xlsx' },
  { id: 'weaponPlans', label: 'Κάτοψη οπλαποθήκης', ext: 'xlsx' },
  { id: 'campPlan', label: 'Σχέδιο στρατοπέδου', ext: 'xlsx' },
  { id: 'assets', label: 'Μητρώο οπλισμού και υλικού', ext: 'xlsx' },
  { id: 'vehicles', label: 'Κατάσταση οχημάτων', ext: 'xlsx' },
  { id: 'imer', label: 'Ημερολόγιο κωλυομένων', ext: 'xlsx' },
  { id: 'check', label: 'Έλεγχος υπηρεσιών (μήνας)', ext: 'xlsx' },
];
/**
 * Without \ / : * ? " < > | (and without spaces at the ends). A control character (e.g. a tab from a paste) becomes a
 * space: Windows does not accept it in a file name.
 */
export const safeName = (s: string): string =>
  s
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/[\u0000-\u001f]/g, ' ')
    .trim();

/** What a file name ends with: a day, a range, a text (month, year) or nothing. */
export type When = ISODate | { from: ISODate; to: ISODate; psk?: boolean } | { text: string } | null;
/**
 * The file name. defaultStem: the name as it was (without date); date: a day, a range (psk: «ΠΣΚ 14-11 έως
 * 16-11-2026»), {text} (e.g. the month of the duty check) or null (no date).
 * @see test/file-names.test.ts
 */
export function fileName(
  st: Pick<Settings, 'fileNames'>,
  id: FileId,
  defaultStem: string,
  date: When,
  ext: string,
): string {
  const fn = st.fileNames;
  const own = id === 'report' ? undefined : fn?.per?.[id];
  const stem = safeName(own?.name || '') || defaultStem.trim();
  const sep = own?.sep ?? ' ';
  const f = own?.date ?? fn?.date ?? OLD_FMT[id] ?? 'd-m-Y';
  let tail = '';
  if (typeof date === 'string') tail = fmtDate(date, f);
  else if (date && 'text' in date) tail = date.text;
  else if (date) tail = (date.psk ? 'ΠΣΚ ' : '') + fmtDate(date.from, f, !date.psk) + ' έως ' + fmtDate(date.to, f);
  return stem + (tail ? sep + tail : '') + ext.replace(/^\.?/, '.');
}
/** The file name of kind `id` with its default name. */
export const fileNameOf = (st: Settings, id: FileId, date: When, ext = 'xlsx') =>
  fileName(st, id, defaultStem(st, id), date, ext);
/**
 * The file name of an «Ατομική καρτέλα»: the name (the user's own or the default) then the person («ΕΠΩΝΥΜΟ ΟΝΟΜΑ»),
 * then the date, with the user's separator and date format.
 */
export function cardFileName(st: Settings, person: string, date: ISODate): string {
  const per = st.fileNames?.per || {};
  const stem = (safeName(per.personCard?.name || '') || defaultStem(st, 'personCard')) + ' ' + safeName(person);
  const fileNames = { ...st.fileNames, per: { ...per, personCard: { ...per.personCard, name: stem } } };
  return fileName({ fileNames }, 'personCard', stem, date, 'xlsx');
}

/**
 * The file name of a paper of the θάλαμοι. The user's own name of the row «Κάτοψη θαλάμων» leads all three, so the
 * κάτοψη, the coverage and the labels of one day never write over each other.
 */
export function roomFileName(st: Settings, what: 'plan' | 'cover' | 'labels', date: ISODate): string {
  const own = safeName(st.fileNames?.per?.roomPlans?.name || '');
  const tail = { plan: '', cover: ' ΚΑΛΥΨΗ', labels: ' ΚΑΡΤΕΛΑΚΙΑ' }[what];
  const base = { plan: defaultStem(st, 'roomPlans'), cover: 'ΚΑΛΥΨΗ ΘΑΛΑΜΩΝ', labels: 'ΚΑΡΤΕΛΑΚΙΑ ΘΑΛΑΜΩΝ' }[what];
  const stem = own ? own + tail : base;
  const per = st.fileNames?.per || {};
  const fileNames = { ...st.fileNames, per: { ...per, roomPlans: { ...per.roomPlans, name: stem } } };
  return fileName({ fileNames }, 'roomPlans', stem, date, 'xlsx');
}

/**
 * The file name of a paper of the weapons room: the drawing, the list of one rack («ΟΠΛΟΒΑΣΤΟΣ Α») or of many. The
 * user's own name of the row «Κάτοψη οπλαποθήκης» leads all, as for the θάλαμοι.
 * @param racks the names of the printed racks in capitals; empty for the drawing
 */
export function armoryFileName(st: Settings, racks: string[], date: ISODate): string {
  const own = safeName(st.fileNames?.per?.weaponPlans?.name || '');
  const list = racks.length > 1 ? 'ΟΠΛΟΒΑΣΤΟΙ' : safeName(racks[0] ?? '');
  const stem = (own && list ? own + ' ' + list : own || list) || defaultStem(st, 'weaponPlans');
  const per = st.fileNames?.per || {};
  const fileNames = { ...st.fileNames, per: { ...per, weaponPlans: { ...per.weaponPlans, name: stem } } };
  return fileName({ fileNames }, 'weaponPlans', stem, date, 'xlsx');
}

/** The «ΦΡΟΥΡΑ» file of form `ph` (ΣΒΕΝ or ΣΠΕΝ/own): the same «ΦΡΟΥΡΑ …» as before. */
export const frouraName = (st: Settings, ph: Phase, date: When, ext = 'xlsx') =>
  fileName(st, ph === 'sven' ? 'froura' : 'frouraSpen', frouraFile(st, ph), date, ext);

/** «Νέο αρχείο…» (Ρυθμίσεις › Αρχεία Excel): the name a new file gets when the user writes none. */
export function newStem(st: Settings, kind: ListKind, day: ISODate): string {
  const es = st.essos ? essoName(st.essos) : '';
  if (kind === 'duties') return 'ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ' + (es || day.slice(0, 4));
  return kind === 'people'
    ? ('ΔΥΝΑΜΟΛΟΓΙΟ ' + es + ' ' + (st.unitName || '')).replace(/\s+/g, ' ').trim()
    : KIND[kind].title;
}

/** The files that end with a month or a year (not a date): the «Ημερομηνία» choice has no meaning for them. */
export const TEXT_TAIL: FileId[] = ['check', 'cadreLeave', 'cadrePlan', 'cadreDuty'];

/** The `When` each file maker (main/excel.ts) gives for day `day`: the same text as the real file. */
export function sampleWhen(id: FileId, day: ISODate): When {
  const m = +day.slice(5, 7);
  const y = day.slice(0, 4);
  if (id === 'check') return { text: norm(MONTHS[m - 1]) + ' ' + y };
  if (id === 'cadreLeave') return { text: y };
  if (id === 'cadrePlan' || id === 'cadreDuty' || id === 'monthCal') return { text: upper(MONTHS[m - 1]) + ' ' + y };
  if (id === 'imer' || id === 'dutyCadre' || id === 'dutySoldiers') return { from: day, to: day };
  return day;
}

/** Pairs of rows that give the same file name (same name and extension) on the same day: `[name, first, second]`. */
export function sameNames(st: Settings, day: ISODate): [string, string, string][] {
  const seen = new Map<string, string>();
  const out: [string, string, string][] = [];
  for (const r of FILE_ROWS(st)) {
    const n = fileName(st, r.id, defaultStem(st, r.id), sampleWhen(r.id, day), r.ext);
    const k = n.toLowerCase();
    const was = seen.get(k);
    if (was !== undefined) out.push([n, was, r.label]);
    else seen.set(k, r.label);
  }
  return out;
}
