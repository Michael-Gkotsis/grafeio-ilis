// Ονόματα αρχείων (Michael, 13/11): δικό σου όνομα, διαχωριστικό και μορφή ημερομηνίας για τα αρχεία που βγάζει η εφαρμογή.
// Χωρίς ρυθμίσεις βγαίνουν ακριβώς τα ίδια ονόματα με πριν: κάθε αρχείο κρατά τη δική του προεπιλεγμένη μορφή.
import { HK_MON, MONTHS, type ISODate } from './dates';
import { norm, upper } from './text';
import { reportOf } from './unit';
import { imerTitle } from './imer';
import { essoName } from './esso';
import { KIND, type ListKind } from './sources';
import { frouraFile, isOutsAll, phaseName, type Phase, type Settings } from './domain';

export type DateFmt = 'd-m-Y' | 'd-m-y' | 'd.m.Y' | 'd.m.y' | 'd Mon y' | 'd MON Y' | 'Y-m-d';
export type FileSep = ' ' | '-' | '.' | '_';
export type FileId = 'froura' | 'frouraSpen' | 'hkai' | 'outs' | 'hd' | 'weapons' | 'roster' | 'lists' | 'cadre' | 'cadreLeave' | 'cadrePlan' | 'cadreDuty' | 'monthCal' | 'assets' | 'vehicles' | 'imer' | 'check' | 'report';
export interface FileNames { date?: DateFmt; per?: Partial<Record<FileId, { name?: string; sep?: FileSep; date?: DateFmt }>> }

const MON = ['Ιαν', 'Φεβ', 'Μάρ', 'Απρ', 'Μάι', 'Ιούν', 'Ιούλ', 'Αύγ', 'Σεπ', 'Οκτ', 'Νοέ', 'Δεκ'];
export const DATE_FMTS: DateFmt[] = ['d-m-Y', 'd-m-y', 'd.m.Y', 'd.m.y', 'd Mon y', 'd MON Y', 'Y-m-d'];
export const FILE_SEPS: [FileSep, string][] = [[' ', 'κενό'], ['-', 'παύλα'], ['.', 'τελεία'], ['_', 'κάτω παύλα']];

// Μία ημερομηνία στη μορφή f· year = false: χωρίς χρονιά (η αρχή του ΠΣΚ: «14-11 έως 16-11-2026»), εκτός από το Y-m-d
export function fmtDate(d: ISODate, f: DateFmt, year = true): string {
  const y = d.slice(0, 4), m = d.slice(5, 7), dd = d.slice(8, 10), mi = +m - 1;
  switch (f) {
    case 'd-m-y': return dd + '-' + m + (year ? '-' + y.slice(2) : '');
    case 'd.m.Y': return dd + '.' + m + (year ? '.' + y : '');
    case 'd.m.y': return dd + '.' + m + (year ? '.' + y.slice(2) : '');
    case 'd Mon y': return dd + ' ' + MON[mi] + (year ? ' ' + y.slice(2) : '');
    case 'd MON Y': return dd + ' ' + HK_MON[mi] + (year ? ' ' + y : '');
    case 'Y-m-d': return y + '-' + m + '-' + dd;
    default: return dd + '-' + m + (year ? '-' + y : '');
  }
}
// Η μορφή που είχε κάθε αρχείο μέχρι τώρα: μόνο η ΗΚΑΙ γράφει «13.11.26»
const OLD_FMT: Partial<Record<FileId, DateFmt>> = { hkai: 'd.m.y' };
const stemOf: Record<FileId, (st: Settings) => string> = {
  froura: st => frouraFile(st, 'sven').trim(), frouraSpen: st => frouraFile(st, 'spen').trim(), hkai: st => reportOf(st),
  outs: st => (isOutsAll(st) ? 'ΕΞΟΔΟΥΧΟΙ-ΔΥΝΑΜΗ' : 'ΕΞΟΔΟΥΧΟΙ-ΠΑΡΑΜΕΝΟΝΤΕΣ'), hd: () => 'ΗΜΕΡΗΣΙΑ ΔΙΑΤΑΓΗ', weapons: () => 'ΟΠΛΙΣΜΟΣ', roster: () => 'ΣΥΝΟΛΙΚΟ ΔΥΝΑΜΟΛΟΓΙΟ',
  lists: () => 'ΔΥΝΑΜΟΛΟΓΙΟ ΚΑΤΑΣΤΑΣΕΙΣ', cadre: () => 'ΔΥΝΑΜΙΚΟ ΣΤΕΛΕΧΩΝ', cadreLeave: () => 'ΑΔΕΙΕΣ-ΑΠΑΛΛΑΓΕΣ ΣΤΕΛΕΧΩΝ', cadrePlan: () => 'ΠΡΟΓΡΑΜΜΑ ΑΔΕΙΩΝ ΣΤΕΛΕΧΩΝ', cadreDuty: () => 'ΥΠΗΡΕΣΙΕΣ ΣΤΕΛΕΧΩΝ', monthCal: () => 'ΗΜΕΡΟΛΟΓΙΟ ΜΗΝΑ', assets: () => 'ΜΗΤΡΩΟ ΟΠΛΙΣΜΟΥ', vehicles: () => 'ΚΑΤΑΣΤΑΣΗ ΟΧΗΜΑΤΩΝ', imer: st => imerTitle(st), check: () => 'ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ', report: () => 'ΕΝΤΥΠΟ',
};
export const defaultStem = (st: Settings, id: FileId): string => stemOf[id](st);

// Οι γραμμές του πίνακα στις Ρυθμίσεις (με τη σειρά): όνομα στην οθόνη και κατάληξη
export const FILE_ROWS = (st: Settings): { id: FileId; label: string; ext: string }[] => [
  { id: 'froura', label: 'Φρουρά (ΣΒΕΝ)', ext: 'xlsx' }, { id: 'frouraSpen', label: 'Φρουρά (' + phaseName(st, 'spen') + ')', ext: 'xlsx' },
  { id: 'hkai', label: reportOf(st), ext: 'xlsx' }, { id: 'outs', label: 'Εξοδούχοι / Παραμένοντες', ext: 'xlsx' },
  { id: 'hd', label: 'Ημερήσια Διαταγή (Excel, Word)', ext: 'docx' }, { id: 'weapons', label: 'Οπλισμός', ext: 'xlsx' },
  { id: 'roster', label: 'Συνολικό Δυναμολόγιο', ext: 'xlsx' }, { id: 'lists', label: 'Δυναμολόγιο καταστάσεις', ext: 'xlsx' },
  { id: 'cadre', label: 'Δυναμικό στελεχών', ext: 'xlsx' }, { id: 'cadreLeave', label: 'Άδειες και απαλλαγές στελεχών', ext: 'xlsx' }, { id: 'cadrePlan', label: 'Πρόγραμμα αδειών στελεχών', ext: 'xlsx' }, { id: 'cadreDuty', label: 'Υπηρεσίες στελεχών', ext: 'xlsx' }, { id: 'monthCal', label: 'Ημερολόγιο μήνα στρατιωτών', ext: 'xlsx' }, { id: 'assets', label: 'Μητρώο οπλισμού και υλικού', ext: 'xlsx' }, { id: 'vehicles', label: 'Κατάσταση οχημάτων', ext: 'xlsx' }, { id: 'imer', label: 'Ημερολόγιο κωλυομένων', ext: 'xlsx' },
  { id: 'check', label: 'Έλεγχος υπηρεσιών (μήνας)', ext: 'xlsx' },
];
// Χωρίς \ / : * ? " < > | (και χωρίς κενά στις άκρες)· οι χαρακτήρες ελέγχου (π.χ. tab από επικόλληση) γίνονται κενό: τα Windows δεν τους δέχονται
export const safeName = (s: string): string => s.replace(/[\\/:*?"<>|]/g, '-').replace(/[\u0000-\u001f]/g, ' ').trim();

export type When = ISODate | { from: ISODate; to: ISODate; psk?: boolean } | { text: string } | null;
// Το όνομα του αρχείου. defaultStem: το όνομα όπως ήταν (χωρίς ημερομηνία)· date: μέρα, διάστημα (psk: «ΠΣΚ 14-11 έως 16-11-2026»),
// {text} (π.χ. ο μήνας του Έλεγχου υπηρεσιών) ή null (χωρίς ημερομηνία)
export function fileName(st: Pick<Settings, 'fileNames'>, id: FileId, defaultStem: string, date: When, ext: string): string {
  const fn = st.fileNames; const own = id === 'report' ? undefined : fn?.per?.[id];
  const stem = safeName(own?.name || '') || defaultStem.trim(); const sep = own?.sep ?? ' ';
  const f = own?.date ?? fn?.date ?? OLD_FMT[id] ?? 'd-m-Y';
  let tail = '';
  if (typeof date === 'string') tail = fmtDate(date, f);
  else if (date && 'text' in date) tail = date.text;
  else if (date) tail = (date.psk ? 'ΠΣΚ ' : '') + fmtDate(date.from, f, !date.psk) + ' έως ' + fmtDate(date.to, f);
  return stem + (tail ? sep + tail : '') + ext.replace(/^\.?/, '.');
}
// Όνομα αρχείου του είδους id με το προεπιλεγμένο όνομά του
export const fileNameOf = (st: Settings, id: FileId, date: When, ext = 'xlsx') => fileName(st, id, defaultStem(st, id), date, ext);
// Η Φρουρά του εντύπου ph (ΣΒΕΝ ή ΣΠΕΝ/δικό σου): το ίδιο «ΦΡΟΥΡΑ …» με πριν
export const frouraName = (st: Settings, ph: Phase, date: When, ext = 'xlsx') => fileName(st, ph === 'sven' ? 'froura' : 'frouraSpen', frouraFile(st, ph), date, ext);

// «Νέο αρχείο…» (Ρυθμίσεις › Αρχεία Excel): το όνομα που παίρνει ένα νέο αρχείο αν δεν γράψεις δικό σου
export function newStem(st: Settings, kind: ListKind, day: ISODate): string {
  const es = st.essos ? essoName(st.essos) : '';
  if (kind === 'duties') return 'ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ' + (es || day.slice(0, 4));
  return kind === 'people' ? ('ΔΥΝΑΜΟΛΟΓΙΟ ' + es + ' ' + (st.unitName || '')).replace(/\s+/g, ' ').trim() : KIND[kind].title;
}

// Τα αρχεία που γράφουν μήνα ή χρονιά στο τέλος (όχι ημερομηνία): η επιλογή «Ημερομηνία» δεν έχει νόημα εκεί
export const TEXT_TAIL: FileId[] = ['check', 'cadreLeave', 'cadrePlan', 'cadreDuty'];
// Το When που δίνει ο παραγωγός κάθε αρχείου (main/excel.ts, για τη μέρα day): ίδιο κείμενο με το πραγματικό αρχείο
export function sampleWhen(id: FileId, day: ISODate): When {
  const m = +day.slice(5, 7), y = day.slice(0, 4);
  if (id === 'check') return { text: norm(MONTHS[m - 1]) + ' ' + y };
  if (id === 'cadreLeave') return { text: y };
  if (id === 'cadrePlan' || id === 'cadreDuty' || id === 'monthCal') return { text: upper(MONTHS[m - 1]) + ' ' + y };
  if (id === 'imer') return { from: day, to: day };
  return day;
}
// Ζεύγη γραμμών που δίνουν το ίδιο όνομα αρχείου (ίδιο όνομα και κατάληξη) για την ίδια μέρα
export function sameNames(st: Settings, day: ISODate): [string, string, string][] {
  const seen = new Map<string, string>(); const out: [string, string, string][] = [];
  for (const r of FILE_ROWS(st)) {
    const n = fileName(st, r.id, defaultStem(st, r.id), sampleWhen(r.id, day), r.ext);
    const k = n.toLowerCase(); const was = seen.get(k);
    if (was !== undefined) out.push([n, was, r.label]); else seen.set(k, r.label);
  }
  return out;
}
