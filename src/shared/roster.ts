// Ανάγνωση Δυναμολογίου (δείγμα 12): βρίσκει τις στήλες από τις επικεφαλίδες, όχι από θέσεις κελιών,
// ώστε να δουλεύει και όταν ο λοχίας προσθέσει/μετακινήσει στήλη.
import { norm, normGreek } from './text';
import { OUT_NOTE } from './domain';
import type { ImportRow } from './commands';
import { withOrigin, type UserLists } from './ranks';
import { PKEYS, personalFromCell, type PKey } from './personal';
import { parseDmy, type ISODate } from './dates';
import { essoPersonTxt, parseEsso } from './esso';

export type CellValue = string | number | boolean | Date | null | undefined;
export interface RawSheet { name: string; rows: CellValue[][]; fx?: Set<string>; countif?: string[] }   // fx: κελιά με τύπο («γραμμή:στήλη» από 0)· countif: κελιά με COUNTIF σκέτου γράμματος (π.χ. «L3»)
export interface RosterResult {
  rows: ImportRow[]; warnings: string[]; main: string; essos: string;
  skipped: string[];                 // γραμμές που αγνοήθηκαν γιατί δεν είναι άτομα (ΣΥΝΟΛΟ, 1ΟΣ…)
  declared: number | null;           // το «ΣΥΝΟΛΟ» που γράφει το ίδιο το φύλλο
  found: number;                     // άτομα που βρέθηκαν στο κύριο φύλλο
  suspicious: string[];              // πέρασαν, αλλά δεν έχουν ούτε ΑΣΜ ούτε τηλέφωνο ούτε θάλαμο
}

// Δικαίωμα ΔΝ: στήλη «ΔΝ» (ΝΑΙ, Χ, ✓…), η λέξη ΔΝ στις παρατηρήσεις, ή φύλλο «ΔΝ» με λίστα ονομάτων
export const DN_HEAD = /^Δ\s*[./]?\s*[ΝN]\s*\.?(\s*\(.*\))?$|ΔΙΚΑΙΩΜΑ\s*Δ\s*[./]?\s*[ΝN]|ΔΙΚΑΙΟΥΧ\S*\s*Δ\s*[./]?\s*[ΝN]|^ΔΙΑΝΥΚΤΕΡΕΥΣ/;
export const DN_WORD = /(^|[\s,;/(])Δ\s?\.?\s?[ΝN]\s?\.?(?=$|[\s,;/)])/;
// normGreek: λατινικά που μοιάζουν (OXI, NO, N/A) γίνονται ελληνικά, ώστε το «OXI» να μη δίνει ΔΝ
export const isDnYes = (v: string) => { const t = normGreek(v).replace(/\s+/g, ' ').trim(); return !!t && !/^(ΟΧΙ|Ο|ΝΟ|Ν\/Α|-+|0|ΧΩΡΙΣ.*)$/.test(t); };
// Ρόλος χωρίς τη λέξη ΔΝ («ΘΑΛΑΜΑΡΧΗΣ ΔΝ» → «ΘΑΛΑΜΑΡΧΗΣ»)
export const stripDn = (v: string) => norm(v).replace(new RegExp(DN_WORD.source, 'g'), ' ').replace(/\s+/g, ' ').replace(/^[\s,;/-]+|[\s,;/-]+$/g, '').trim();
export type Field = 'rank' | 'origin' | 'spec' | 'last' | 'first' | 'father' | 'asm' | 'phone' | 'room' | 'si' | 'remarks' | 'post' | 'dn' | 'essos' | 'inOn' | 'sub' | PKey;
export const HEADERS: [Field, RegExp][] = [
  ['rank', /^ΒΑΘΜΟΣ$/], ['origin', /^ΠΡΟΕΛΕΥΣΗ$/], ['spec', /^Ο\s*[/\-]\s*Σ$|^ΕΙΔΙΚΟΤΗΤΑ$/], ['last', /^ΕΠΩΝΥΜΟ$|^ΕΠΙΘΕΤΟ$/], ['first', /^ΟΝΟΜΑ$/],
  ['father', /^ΠΑΤΡΩΝΥΜΟ$/], ['asm', /^ΑΣΜ$|^Α\.Σ\.Μ\.?$|ΑΡ.*ΜΗΤΡΩΟΥ/], ['phone', /ΚΙΝΗΤΟ|ΤΗΛΕΦΩΝΟ/], ['room', /^ΘΑΛΑΜΟΣ$/],
  ['si', /^Σ\.?\s*Ι\.?$/], ['remarks', /^ΠΑΡΑΤΗΡΗΣΕΙΣ$/], ['post', /^ΠΟΣΤΟ$/], ['dn', DN_HEAD],
  // IBAN, ΑΜΚΑ, ΑΦΜ (3/11): δεχόμαστε και λατινικά και ελληνικά γράμματα στην επικεφαλίδα
  // λειτουργία μονάδας: ΕΣΣΟ και ημερομηνία εισαγωγής ανά γραμμή (διαβάζονται μόνο όταν η εφαρμογή είναι σε μονάδα)
  ['essos', /^ΕΣΣΟ$|^Ε\.?\s?Σ\.?\s?Σ\.?\s?Ο\.?$/], ['inOn', /^ΗΜ\.?\s*(\/\s*ΝΙΑ\s*)?(ΕΙΣΑΓΩΓΗΣ|ΠΑΡΟΥΣΙΑΣΗΣ)$|^ΗΜΕΡΟΜΗΝΙΑ\s+(ΕΙΣΑΓΩΓΗΣ|ΠΑΡΟΥΣΙΑΣΗΣ)$|^ΗΜ\/ΝΙΑ\s+(ΕΙΣΑΓΩΓΗΣ|ΠΑΡΟΥΣΙΑΣΗΣ)$/],
  ['sub', /^ΛΟΧΟΣ$|^ΙΛΗ$|^ΥΠΟΜΟΝΑΔΑ$|^ΛΟΧΟΣ\s*\/\s*ΙΛΗ$|^ΙΛΗ\s*\/\s*ΛΟΧΟΣ$/],
  ['iban', /^[ΙI]BAN$/], ['amka', /^[ΑA][ΜM][ΚK][ΑA]$/], ['afm', /^[ΑA][ΦF][ΜM]$/]
];
const txt = (v: CellValue): string => {
  if (v == null) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(v);
  return String(v).replace(/\s+/g, ' ').trim();
};
const up = (v: CellValue) => norm(txt(v));
// Ημερομηνία κελιού: Date, «ηη/μμ/εεεε», εεεε-μμ-ηη ή αριθμός του Excel· αλλιώς κενό
function dateOf(v: CellValue): ISODate | '' {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'number') return v > 20000 && v < 80000 ? new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 864e5).toISOString().slice(0, 10) : '';
  const t = txt(v); if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  return /^\d{1,2}\s*[/.\- ]\s*\d{1,2}\s*[/.\- ]\s*\d{2,4}$/.test(t) ? parseDmy(t, '2000-01-01') || '' : '';
}

// Αντιστοίχιση που διάλεξε ο χρήστης (Αρχεία Excel): φύλλο, γραμμή επικεφαλίδων και στήλες, αντί για την αυτόματη
export interface RosterOverride { sheet: string; header: number; cols: Partial<Record<Field, number>> }
export interface RosterOverrides { main?: RosterOverride; posts?: RosterOverride; outside?: RosterOverride }
let OV: RosterOverride[] = [];
function headerOf(sheet: RawSheet): { row: number; cols: Partial<Record<Field, number>> } | null {
  const ov = OV.find(o => o.sheet === sheet.name);
  if (ov) return { row: ov.header, cols: ov.cols };
  for (let r = 0; r < Math.min(sheet.rows.length, 12); r++) {
    const cols: Partial<Record<Field, number>> = {};
    (sheet.rows[r] || []).forEach((v, c) => {
      const h = up(v); if (!h) return;
      const f = HEADERS.find(([, re]) => re.test(h));
      if (f && cols[f[0]] == null) cols[f[0]] = c;
    });
    if (cols.last != null && cols.first != null) return { row: r, cols };
  }
  return null;
}

// Το Δυναμολόγιο έχει κάτω από τα ονόματα πίνακες συνόλων (ΣΥΝΟΛΟ, ΘΑΛΑΜΟΙ, 1ΟΣ…8ΟΣ, ΑΔΕΙΕΣ…).
// Σε συγχωνευμένα κελιά το ίδιο κείμενο έρχεται και στο επώνυμο και στο όνομα, και το «πατρώνυμο» είναι αριθμός.
const SUMMARY = /^(ΣΥΝΟΛΟ|ΣΥΝΟΛΑ|ΓΕΝΙΚΟ|ΘΑΛΑΜΟΙ|ΘΑΛΑΜΟΣ|ΕΙΣΑΓΩΓΕΣ|ΑΔΕΙΕΣ|ΑΝΑΡ+ΩΤΙΚΕΣ|ΣΤΡΑΤΙΩΤΕΣ|ΠΑΡΟΝΤΕΣ|ΑΠΟΝΤΕΣ|ΔΥΝΑΜΗ|ΕΚΤΟΣ|ΝΟΣΟΚΟΜΕΙΟ|ΟΥΛΑΜΟΣ|ΔΙΑΘΕΣΙΜΟΙ)\b/;
export function isPersonRow(last: string, first: string, father: string): boolean {
  const L = norm(last), F = norm(first), P = norm(father);
  if (/\d/.test(L) || /\d/.test(F)) return false;           // 1ΟΣ, 8ΟΣ…
  if (L === F) return false;                                  // συγχωνευμένο κελί
  if (SUMMARY.test(L) || SUMMARY.test(F)) return false;
  if (P && /^[\d\s.,]+$/.test(P)) return false;              // αριθμός στη θέση του πατρώνυμου
  // «/» για διπλό όνομα (ΝΙΚΟΛΑΟΣ/ΛΟΥΚΑΣ): αλλιώς η γραμμή χανόταν σιωπηλά, ούτε στο «Χωρίς άτομο»
  return /^[Α-ΩA-Z][Α-ΩA-Z\s'΄\-./]*$/.test(L) && /^[Α-ΩA-Z][Α-ΩA-Z\s'΄\-./]*$/.test(F);
}

// ΑΣΜ και τηλέφωνο χωρίς κενά· αριθμός που το Excel έχει γράψει ως κείμενο με «.0» («22100180420.0») γίνεται ακέραιος (πλήρης έλεγχος 4/12)
export const intText = (v: string): string => v.replace(/\s/g, '').replace(/^(\d+)\.0+$/, '$1');
type Rec = { rank: string; origin: string | null; spec: string; last: string; first: string; father: string; asm: string; phone: string; room: number | null; si: string; remarks: string; post: string; dn: boolean | null; essosCol: string; inOn: ISODate | ''; subCol: string } & { [K in PKey]: string | null }
function records(sheet: RawSheet, skipped: string[] = []): Rec[] {
  const h = headerOf(sheet); if (!h) return [];
  const get = (row: CellValue[], f: Field) => (h.cols[f] == null ? '' : txt(row[h.cols[f]!]));
  const pv = (row: CellValue[], k: PKey) => (h.cols[k] == null ? null : personalFromCell(k, get(row, k)));   // null = ο πίνακας δεν έχει τη στήλη
  const out: Rec[] = [];
  for (const row of sheet.rows.slice(h.row + 1)) {
    if (!row) continue;
    const last = get(row, 'last'), first = get(row, 'first');
    if (!last && !first) continue;
    if (!last || !first || !isPersonRow(last, first, get(row, 'father'))) { skipped.push(norm(last || first)); continue; }
    const roomN = parseInt(get(row, 'room'), 10);
    out.push({
      // βαθμός, Ο/Σ και Σ.Ι. με λατινικά που μοιάζουν (I4, AOΠΛΟ) γράφονται ελληνικά· τα ονόματα μένουν όπως ήταν για να ταιριάζουν με τα υπάρχοντα
      rank: normGreek(get(row, 'rank')), origin: h.cols.origin == null ? null : normGreek(get(row, 'origin')), spec: normGreek(get(row, 'spec')), last: norm(last), first: norm(first), father: norm(get(row, 'father')),
      asm: intText(get(row, 'asm')), phone: intText(get(row, 'phone')),
      room: Number.isFinite(roomN) && roomN > 0 ? roomN : null, si: normGreek(get(row, 'si')), remarks: get(row, 'remarks'), post: norm(get(row, 'post')),
      dn: h.cols.dn == null ? null : isDnYes(get(row, 'dn')),
      essosCol: h.cols.essos == null ? '' : (parseEsso(get(row, 'essos')) ? essoPersonTxt(parseEsso(get(row, 'essos'))!) : ''), inOn: h.cols.inOn == null ? '' : dateOf(row[h.cols.inOn]), subCol: h.cols.sub == null ? '' : norm(get(row, 'sub')),
      iban: pv(row, 'iban'), amka: pv(row, 'amka'), afm: pv(row, 'afm')
    });
  }
  return out;
}
const keyOf = (r: { last: string; first: string; father: string }) => r.last + '|' + r.first + '|' + r.father;
const key2 = (r: { last: string; first: string }) => r.last + '|' + r.first;
// Πόστο κάθε ατόμου από το φύλλο ΠΟΣΤΑ: με ΑΣΜ, αλλιώς ονοματεπώνυμο + πατρώνυμο, αλλιώς ονοματεπώνυμο αν είναι μοναδικό
// και στα δύο φύλλα (το ΠΟΣΤΑ συχνά δεν έχει στήλη πατρώνυμου)
function postJoin(list: Rec[]): (r: Rec, all: Rec[]) => string | null {
  const byAsm = new Map<string, Rec>(), byKey = new Map<string, Rec>(), by2 = new Map<string, Rec[]>();
  for (const x of list) {
    if (x.asm && !byAsm.has(x.asm)) byAsm.set(x.asm, x);
    if (x.father && !byKey.has(keyOf(x))) byKey.set(keyOf(x), x);
    by2.set(key2(x), [...(by2.get(key2(x)) || []), x]);
  }
  let count: Map<string, number> | null = null;
  // άλλο ΑΣΜ στα δύο φύλλα = άλλος άνθρωπος, ό,τι κι αν λέει το όνομα
  const ok = (x: Rec | undefined, r: Rec) => !!x && !(x.asm && r.asm && x.asm !== r.asm);
  return (r, all) => {
    if (r.asm && byAsm.has(r.asm)) return byAsm.get(r.asm)!.post;
    const k = byKey.get(keyOf(r)); if (ok(k, r)) return k!.post;
    const l = by2.get(key2(r)); if (!l || l.length !== 1 || !ok(l[0], r) || (l[0].father && r.father)) return null;
    if (!count) { count = new Map(); for (const x of all) count.set(key2(x), (count.get(key2(x)) || 0) + 1); }
    return count.get(key2(r)) === 1 ? l[0].post : null;
  };
}

// π.χ. «ΔΥΝΑΜΟΛΟΓΙΟ Β' ΕΣΣΟ 2026» → «2026 Β΄»
export function essosOf(title: string): string {
  const m = /([Α-Δ])\s*['΄’`]?\s*ΕΣΣΟ\s*(\d{4})/.exec(norm(title));
  return m ? m[2] + ' ' + m[1] + '΄' : '';
}

// lists: οι Λίστες των Ρυθμίσεων, για να βγαίνουν και οι δικές σου προελεύσεις από τον βαθμό
// unit: λειτουργία μονάδας· διαβάζονται και οι στήλες ΕΣΣΟ και ΗΜ. ΕΙΣΑΓΩΓΗΣ κάθε γραμμής (η τιμή της γραμμής νικά τον τίτλο)
export function parseRoster(sheets: RawSheet[], ov: RosterOverrides = {}, lists?: UserLists, unit = false): RosterResult {
  OV = [ov.main, ov.posts, ov.outside].filter((o): o is RosterOverride => !!o && sheets.some(s => s.name === o.sheet));
  try { return parse(sheets, ov, lists, unit); } finally { OV = []; }
}
function parse(sheets: RawSheet[], ov: RosterOverrides, lists?: UserLists, unit = false): RosterResult {
  const warnings: string[] = [];
  const named = (o?: RosterOverride) => (o ? sheets.find(s => s.name === o.sheet) : undefined);
  const byName = (re: RegExp) => sheets.find(s => re.test(norm(s.name)));
  const main = named(ov.main) || byName(/^ΣΥΝΟΛΙΚΟ/) || sheets.find(s => headerOf(s) && !/ΠΟΣΤΑ|ΕΚΤΟΣ|ΑΔΕΙΕΣ|ΤΙΜΩΡ|IATR|ΙΑΤΡ/.test(norm(s.name)));
  if (!main) return { rows: [], warnings: ['Δεν βρέθηκε φύλλο με στήλες «Επώνυμο» και «Όνομα».'], main: '', essos: '', skipped: [], declared: null, found: 0, suspicious: [] };
  const essos = essosOf(txt((main.rows[0] || [])[0]));
  const postSheet = named(ov.posts) || byName(/^ΠΟΣΤΑ/);
  const postOf = postSheet ? postJoin(records(postSheet).filter(r => r.post)) : null;
  const out = new Map<string, Rec>();
  const skipped: string[] = [];
  let recs = records(main, skipped);
  // Αν σχεδόν όλοι έχουν βαθμό, όσοι δεν έχουν είναι γραμμές σημειώσεων, όχι άνθρωποι
  const withRank = recs.filter(r => r.rank).length;
  // (όσοι όμως έχουν ΑΣΜ, τηλέφωνο ή θάλαμο είναι άνθρωποι που απλώς δεν γράφτηκε ο βαθμός τους: περνούν ως ΣΤΡ)
  if (withRank >= recs.length * 0.8) {
    const note = (r: Rec) => !r.rank && !r.asm && !r.phone && r.room == null;
    const drop = recs.filter(note), kept = recs.length - withRank - drop.length;
    if (drop.length) warnings.push(drop.length + ' γραμμές χωρίς βαθμό αγνοήθηκαν (δεν μοιάζουν με άτομα)');
    if (kept) warnings.push(kept + ' άτομα χωρίς βαθμό πέρασαν ως ΣΤΡ (έχουν ΑΣΜ, τηλέφωνο ή θάλαμο).');
    drop.forEach(r => skipped.push(r.last + ' ' + r.first)); recs = recs.filter(r => !note(r));
  }
  for (const r of recs) {
    const k = r.asm ? '#' + r.asm : keyOf(r);
    if (out.has(k)) { warnings.push('Διπλή εγγραφή: ' + r.last + ' ' + r.first + ' (κρατήθηκε η πρώτη)'); continue; }
    out.set(k, r);
  }
  // Φύλλο «ΔΝ» / «ΔΙΚΑΙΟΥΧΟΙ ΔΝ» χωρίς ημερομηνίες: όσοι είναι εκεί έχουν δικαίωμα ΔΝ, οι άλλοι όχι.
  // (Με «ΑΠΟ/ΕΩΣ» είναι διανυκτερεύσεις και διαβάζονται από τα Αρχεία Excel ως είδος «ΔΝ».)
  const dnSheet = sheets.find(sh => sh !== main && isDnSheet(sh));
  const dnList = new Set<string>();
  if (dnSheet) for (const r of records(dnSheet)) { dnList.add(keyOf(r)); if (r.asm) dnList.add('#' + r.asm); }
  const dnCol = recs.some(r => r.dn != null);
  const outside = named(ov.outside) || byName(/^ΕΚΤΟΣ/);
  const inactive = new Map<string, string>();
  if (outside) for (const r of records(outside)) { inactive.set(r.asm ? '#' + r.asm : keyOf(r), r.remarks); if (!out.has(r.asm ? '#' + r.asm : keyOf(r))) out.set(r.asm ? '#' + r.asm : keyOf(r), r); }
  const all = [...out.values()];
  const rows: ImportRow[] = [...out.entries()].map(([k, r]) => {
    const off = inactive.has(k);
    // Στο ΣΥΝΟΛΙΚΟ οι «ΠΑΡΑΤΗΡΗΣΕΙΣ» είναι ρόλοι (ΘΑΛΑΜΑΡΧΗΣ, ΓΡΑΦΕΑΣ…)· η λέξη ΔΝ εκεί σημαίνει δικαίωμα ΔΝ
    // ο λόγος για τους εκτός δύναμης είναι οι παρατηρήσεις του φύλλου «ΕΚΤΟΣ ΔΥΝΑΜΗΣ», όχι ο ρόλος του ΣΥΝΟΛΙΚΟΥ
    const dnWord = !off && DN_WORD.test(norm(r.remarks));
    const role = !off && r.remarks ? stripDn(r.remarks) || null : null;
    // προέλευση: από τη στήλη «ΠΡΟΕΛΕΥΣΗ» αν υπάρχει (κενή = χωρίς), αλλιώς από τον βαθμό («ΕΠΟΠ ΛΧΙΑΣ»)· αν το
    // αρχείο δεν λέει τίποτα, μένει όποια όρισες στην εφαρμογή
    const ro = withOrigin({ rank: r.rank || 'ΣΤΡ', origin: r.origin || undefined }, lists);
    const row: ImportRow = {
      rank: ro.rank || 'ΣΤΡ', ...(ro.origin || r.origin != null ? { origin: ro.origin || '' } : {}), spec: r.spec, last: r.last, first: r.first, father: r.father, asm: r.asm, phone: r.phone, room: r.room,
      si: r.si, role, essos: (unit && r.essosCol) || essos
    };
    if (unit && r.inOn) row.inOn = r.inOn;
    if (unit && r.subCol) row.sub = r.subCol;
    // Πόστο, προσκολλημένος και σημειώσεις μόνο όταν το αρχείο τα γράφει: αλλιώς μένει ό,τι έχει η εφαρμογή
    // (π.χ. πόστα από άλλο αρχείο). Όσοι λείπουν από το φύλλο ΠΟΣΤΑ χάνουν το πόστο τους.
    // IBAN, ΑΜΚΑ, ΑΦΜ: μόνο όσα έχουν στήλη στο αρχείο (κενό κελί = χωρίς)
    for (const k of PKEYS) if (r[k] != null) row[k] = r[k]!;
    if (postOf) row.post = postOf(r, all);
    if (off) row.notes = OUT_NOTE + (inactive.get(k) ? ': ' + inactive.get(k) : '');
    // με φύλλο ΕΚΤΟΣ στο αρχείο ξέρουμε ποιος είναι σε δύναμη· χωρίς αυτό αποφασίζει η εισαγωγή (commands.ts)
    if (outside) row.active = !off;
    // μόνο όταν το αρχείο λέει κάτι για ΔΝ· αλλιώς μένει ό,τι έχει οριστεί στην εφαρμογή
    if (dnSheet || dnCol) row.dn = !!r.dn || dnWord || dnList.has('#' + r.asm) || dnList.has(keyOf(r));
    else if (dnWord) row.dn = true;
    return row;
  });
  const nDn = rows.filter(r => r.active !== false && r.dn).length;
  if (nDn) warnings.push(nDn + ' άτομα με δικαίωμα ΔΝ' + (dnSheet ? ' (φύλλο «' + dnSheet.name + '»)' : dnCol ? ' (στήλη ΔΝ)' : ' (παρατηρήσεις)') + '.');
  const noRoom = rows.filter(r => r.active !== false && r.room == null).length;
  if (noRoom) warnings.push(noRoom + ' άτομα χωρίς θάλαμο: δεν θα μπαίνουν στην πρόταση εξόδου ανά θάλαμο.');
  const noAsm = rows.filter(r => !r.asm).length;
  if (noAsm) warnings.push(noAsm + ' άτομα χωρίς ΑΣΜ: ταιριάζουν μόνο με ονοματεπώνυμο και πατρώνυμο.');
  // Δεύτερη ασφάλεια: το φύλλο γράφει το δικό του «ΣΥΝΟΛΟ». Αν δεν συμφωνεί με όσους βρήκαμε, το λέμε πριν την εισαγωγή.
  const declared = declaredTotal(main);
  const found = recs.length;
  if (declared != null && declared !== found) warnings.unshift('Το Δυναμολόγιο γράφει ΣΥΝΟΛΟ ' + declared + ', αλλά βρέθηκαν ' + found + ' άτομα στο φύλλο ' + main.name + '. Έλεγξε τη λίστα πριν την εισαγωγή.');
  const suspicious = rows.filter(r => r.active !== false && !r.asm && !r.phone && r.room == null).map(r => r.last + ' ' + r.first);
  return { rows, warnings, main: main.name, essos, skipped, declared, found, suspicious };
}
export function isDnSheet(sh: RawSheet): boolean {
  if (!/^Δ\s?\.?\s?[ΝN](?![Α-ΩA-Z])|ΔΙΚΑΙΟΥΧΟΙ\s*Δ\s?\.?\s?[ΝN]|ΔΙΑΝΥΚΤΕΡΕΥΣ/.test(norm(sh.name))) return false;
  const h = headerOf(sh); if (!h) return false;
  return !(sh.rows[h.row] || []).some(v => /^(ΑΠΟ|ΕΩΣ|ΗΜΕΡΟΜΗΝΙΑ|ΗΜΕΡ\/ΝΙΑ)$/.test(up(v)));
}
function declaredTotal(sheet: RawSheet): number | null {
  for (const row of sheet.rows) {
    if (!row) continue;
    const i = row.findIndex(v => /^ΣΥΝΟΛΟ( ΑΤΟΜΩΝ| ΔΥΝΑΜΗΣ)?:?$/.test(up(v)));
    if (i < 0) continue;
    for (const v of row.slice(i + 1)) { const t = txt(v); if (/^\d+$/.test(t)) return Number(t); }
  }
  return null;
}
