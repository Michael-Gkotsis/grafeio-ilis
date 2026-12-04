import { greekHolidays, type ISODate } from './dates';
import { normGreek } from './text';
import { normTime } from './hours';
import type { FormBinding, FormKind, ListKind, SourceBinding } from './sources';
import type { UserLists } from './ranks';
import type { Esso } from './esso';
import type { UnitKind } from './unit';
import type { Report, RepTpl } from './reports';
import type { Sig, SigForm } from './sigs';
import type { DocHead, HeadUse } from './docHead';
import type { Layout, LayoutForm } from './layout';
import type { ImerSettings } from './imer';
import type { HdDoc } from './hd';
import type { FileNames } from './fileNames';
import type { XlLook } from './xlLook';
import { sanitizeProfiles, type TplProfile } from './tplStore';
import type { CellMap } from './cellMap';

// ---------------------------------------------------------------------------
// Πρόσωπα
// ---------------------------------------------------------------------------
// Εφάπαξ εξαίρεση από υπηρεσίες (Michael, 24/10): από–έως (και οι δύο μέρες μετρούν), προαιρετική αιτιολογία
export interface Skip { id: string; from: ISODate; to: ISODate; why?: string }
export interface Person {
  id: number;
  rank: string;          // π.χ. ΣΤΡ, ΔΝΕΑΣ, ΛΧΙΑΣ (χωρίς την προέλευση)
  origin?: string;       // προέλευση (ΕΠΟΠ, ΟΒΑ, ΣΜΥ, ΣΣΕ…), δικό της πεδίο· στα έντυπα μπροστά από τον βαθμό (ranks.ts rankTxt)
  spec: string;          // Ο/Σ (ειδικότητα): ΠΖ, ΤΘ, ΜΧ…
  last: string;
  first: string;
  father: string;
  asm: string;           // ΑΣΜ
  phone: string;
  room: number | null;   // θάλαμος 1–8
  si: string;            // Σ.Ι.: Ι1, Ι2, Ι3 ΜΕ ΟΠΛΟ, Ι3 ΧΩΡΙΣ ΟΠΛΟ (παλιά «Ι3 ΑΟΠΛΟ»), Ι4
  siCat?: string;        // κατηγορία πάθησης για Ι3/Ι4 (ΟΡΘΟΠΑΙΔΙΚΟ…): μόνο στην εφαρμογή, όχι στο Excel (si.ts)
  post: string | null;   // πόστο (ΚΨΜ, ΙΑΤΡΟΣ ΣΤΕΠ…)
  role: string | null;   // ΘΑΛΑΜΑΡΧΗΣ, ΓΡΑΦΕΑΣ…
  essos: string;         // π.χ. 2026 Γ΄
  sub?: string;          // Λόχος / Ίλη της μονάδας (λειτουργία μονάδας): όνομα από τη λίστα «Λόχοι / Ίλες» (Ρυθμίσεις › Λίστες)
  came?: string;         // «Ήρθε από» (λειτουργία μονάδας): π.χ. ΚΕΝ ΑΥΛΩΝΑ, μετάθεση από… · στις 1. ΕΓΓΡΑΦΕΣ της ΗΚΑΙ (hkaiText.ts)
  attached: boolean;     // προσκολλημένος (όχι τοποθετημένος)
  active: boolean;       // false = εκτός δύναμης
  notes: string;
  dn?: boolean;          // έχει δικαίωμα ΔΝ (μόνιμο, από τον λοχία)
  weapon?: string;       // αριθμός όπλου: γράφεται μόνο δίπλα στον Λ/Υ και τον Δ/Υ στο έντυπο υπηρεσιών
  wtype?: string;        // τύπος όπλου (G3A3…), από τη λίστα «Τύποι όπλων»: μόνο στην εφαρμογή και στο Excel «Οπλισμός»
  rack?: string;         // θέση στον οπλοβαστό (π.χ. Ε6)
  wpos?: string;         // «Θέση» του όπλου (Michael, 18/10: στήλη στον Οπλισμό), ελεύθερο κείμενο με κεφαλαία
  monthMax?: number;     // ΕΠΟΠ/ΟΒΑ: πόσες υπηρεσίες τον μήνα το πολύ (rules.ts monthBlock)· μπαίνουν μόνο με το χέρι
  dutyMax?: number;      // δικό του όριο υπηρεσιών στρατιώτη (Michael, 24/11): υπερισχύει του Rules.dutyMax, με την ίδια περίοδο (Rules.dutyMaxPer)· άλλο από το monthMax
  cid?: string;          // στέλεχος σε θέση των Υπηρεσιών (rules.ts cadreSeat): όχι στο Δυναμολόγιο
  offDays?: number[];    // μέρες της εβδομάδας χωρίς υπηρεσία (0 = Κυριακή … 6 = Σάββατο), μόνιμα μέχρι να αλλάξουν
  skips?: Skip[];        // εφάπαξ εξαιρέσεις από υπηρεσίες με ημερομηνίες (Υπηρεσίες › Εξαιρέσεις), με σειρά ημερομηνίας
  inOn?: ISODate;        // μπήκε στη δύναμη αυτή τη μέρα («Νέος στρατιώτης» ή νέα γραμμή του Δυναμολογίου): 1. ΕΓΓΡΑΦΕΣ της ΗΚΑΙ
  outOn?: ISODate;       // βγήκε εκτός δύναμης αυτή τη μέρα: 2. ΔΙΑΓΡΑΦΕΣ της ΗΚΑΙ (φεύγει αν ξαναμπεί σε δύναμη)
  moves?: Move[];       // κινήσεις δύναμης (μονάδα): προγραμματισμένες και προηγούμενες, με σειρά καταχώρησης
  serve?: 9 | 12;       // μήνες θητείας για την απόλυση περίπου (μονάδα): λείπει = 12
  added?: boolean;       // φτιάχτηκε στην εφαρμογή («Νέος στρατιώτης»): μπαίνει σε νέα γραμμή στο Δυναμολόγιο ως την επόμενη εισαγωγή του
  iban?: string;         // έξτρα στοιχεία (shared/personal.ts): καρτέλα στήλες IBAN/ΑΜΚΑ/ΑΦΜ του ΣΥΝΟΛΙΚΟ (από 3/11) και στήλες στα Έντυπα (Michael, 4/11)· συμπαγή, χωρίς κενά
  amka?: string;
  afm?: string;
  email?: string;        // E-mail, e-mail συγγενή, ομάδα αίματος (shared/personal.ts): φύλλο ΘΑΛΑΜΟΙ του Δυναμολογίου και στήλες στα Έντυπα
  relEmail?: string;
  blood?: string;        // Α+, Α-, Β+, Β-, ΑΒ+, ΑΒ-, 0+, 0- (ή κείμενο όπως ήρθε από το Excel)
  eid?: string;          // Ειδικότητα (Michael, 24/11): από τη λίστα Ρυθμίσεις › Λίστες › Ειδικότητες (όπως των στελεχών, Cadre.eid)· καρτέλα, φίλτρο και στήλη στα Έντυπα, φίλτρο στο Προσωπικό· καμία επίδραση σε υπηρεσίες/ΗΚΑΙ, δεν γράφεται στο Excel του Δυναμολογίου
  eke?: { from?: ISODate; to?: ISODate };   // Σε ΕΚΕ, εκπαίδευση ειδικότητας (Michael, 24/11, μόνο λειτουργία μονάδας): από–έως (το έως λείπει = ανοιχτό)· η ειδικότητα που εκπαιδεύεται είναι το eid· σήμα στη λίστα, φίλτρο και στήλες στα Έντυπα· καμία επίδραση σε υπηρεσίες/ΗΚΑΙ/έξοδο, δεν γράφεται στο Excel του Δυναμολογίου
  deleted?: ISODate;     // μόνο στο AppState.gone: η μέρα της διαγραφής (personDelete.ts)
  religion?: string;     // Θρήσκευμα (Michael, 18/11): από τη λίστα Ρυθμίσεις › Λίστες › Θρησκεύματα· καρτέλα, φίλτρο στο Προσωπικό και στα Έντυπα, στήλη στα Έντυπα· καμία επίδραση σε υπηρεσίες/ΗΚΑΙ, δεν γράφεται στα Excel του Δυναμολογίου
}

// Κίνηση δύναμης (μονάδα): out = βγαίνει εκτός δύναμης, in = ξαναμπαίνει. on: η μέρα που ισχύει (και μελλοντική)· done: έχει εφαρμοστεί·
// back (μόνο στο out): πότε επιστρέφει, ο οποίος γράφεται και ως δεύτερη κίνηση in (of = id του out)
// st (μόνο στο out): λόγος που μένει σε δύναμη (Michael, 1/12): ο στρατιώτης μένει σε δύναμη με κατάσταση APS (kind = ο λόγος)· το st είναι το id της κατάστασης,
// η κίνηση είναι done από την αρχή και η επιστροφή (in, of = id του out) κλείνει το «έως» της κατάστασης
export interface Move { id: string; dir: 'out' | 'in'; why: string; where?: string; on: ISODate; back?: ISODate; done?: boolean; of?: string; st?: string }
// Αρχή των σημειώσεων όσων βγήκαν εκτός δύναμης από φύλλο «ΕΚΤΟΣ ΔΥΝΑΜΗΣ» (όχι με το χέρι)
export const OUT_NOTE = 'Εκτός δύναμης';
// Συνονόματοι (ίδιο επώνυμο και όνομα): όπου η εφαρμογή δείχνει ή γράφει όνομα μπαίνει και «του <πατρώνυμο>»
// (Michael, 13/10). Οι υπόλοιποι μένουν όπως ήταν. Το σύνολο βγαίνει από τα άτομα της τρέχουσας κατάστασης
// (και τα εκτός δύναμης): το ενημερώνουν η personMap, η βάση στο main και η ρίζα του renderer.
const nameKey = (p: { last: string; first: string }) => normGreek(p.last).replace(/[^Α-ΩA-Z0-9]/g, '') + '|' + normGreek(p.first).replace(/[^Α-ΩA-Z0-9]/g, '');
let twinKeys = new Set<string>(); let twinsFrom: Person[] | null = null;
export function noteNamesakes(people: Person[]): void {
  if (people === twinsFrom) return;
  twinsFrom = people; const seen = new Set<string>(); twinKeys = new Set();
  for (const p of people) { const k = nameKey(p); if (seen.has(k)) twinKeys.add(k); else seen.add(k); }
}
export const isNamesake = (p: { last: string; first: string }) => twinKeys.has(nameKey(p));
export const fatherTxt = (p: Person) => (p.father && isNamesake(p) ? ' του ' + p.father : '');
// Χωρίς πατρώνυμο: όπου φαίνεται ήδη δίπλα (στήλη ή «του …» από κάτω)
export const plainName = (p: Person) => p.last + ' ' + p.first;
export const fullName = (p: Person) => plainName(p) + fatherTxt(p);
export const shortName = (p: Person) => p.last + ' ' + (p.first ? p.first.charAt(0) + '.' : '') + fatherTxt(p);
// Θάλαμοι και ουλαμοί (Ρυθμίσεις › Θάλαμοι και ουλαμοί, Michael 17/10). Προεπιλογή: 8 θάλαμοι, 4 ανά ουλαμό
// (Κ-18: 1–4 → 1ος, 5–8 → 2ος). Οι ουλαμοί φτιάχνονται από τους δύο αριθμούς· αν άλλαξες ποιοι θάλαμοι ανήκουν
// πού, κρατιέται η δική σου λίστα (platoons) μέχρι να ξαναφτιάξεις τους ουλαμούς.
export interface Platoon { name: string; rooms: number[] }
export interface RoomSettings { n: number; per: number; platoons?: Platoon[] }
export const DEFAULT_ROOMS: RoomSettings = { n: 8, per: 4 };
export function makePlatoons(n: number, per: number): Platoon[] {
  const out: Platoon[] = []; const k = Math.max(1, per);
  for (let r = 1; r <= n; r += k) out.push({ name: (out.length + 1) + 'ος Ουλαμός', rooms: Array.from({ length: Math.min(k, n - r + 1) }, (_, i) => r + i) });
  return out;
}
export const roomCfg = (st?: Pick<Settings, 'rooms'> | null): RoomSettings => st?.rooms || DEFAULT_ROOMS;
export const platoonsOf = (st?: Pick<Settings, 'rooms'> | null): Platoon[] => { const c = roomCfg(st); return c.platoons || makePlatoons(c.n, c.per); };
// «1ος Ουλαμός» → «1ος Ουλ.» (στις λίστες και στα φίλτρα)
export const platoonShort = (name: string) => name.replace(/Ουλαμός$/, 'Ουλ.');
// Ουλαμός από θάλαμο: θάλαμος που δεν ανήκει σε κανέναν ουλαμό → «—»
export const unitOf = (p: Pick<Person, 'room'>, st?: Pick<Settings, 'rooms'> | null) => {
  if (p.room == null) return '—';
  const u = platoonsOf(st).find(x => x.rooms.includes(p.room!));
  return u ? platoonShort(u.name) : '—';
};
// Σειρά των ημερών στην κάρτα: Δευτέρα πρώτη
export const WEEK: number[] = [1, 2, 3, 4, 5, 6, 0];
export const roomTxt = (p: Person) => (p.room == null ? '—' : 'Θ' + p.room);

// ---------------------------------------------------------------------------
// Καταστάσεις (με διάστημα ημερομηνιών). Οι σημαίες ΕΙΝΑΙ ο πίνακας κανόνων του λοχία (10 §2).
// away: απών · noDuty: καμία υπηρεσία · noArmed: όχι ένοπλη θέση · noOut: δεν βγαίνει έξοδο
// light: ΕΟ/ΕΑ (λοχίας, 10/10): όχι μαγειρεία, σκοπιά μόνο αν δεν υπάρχει άλλος
// ---------------------------------------------------------------------------
export type TypeKey = 'EY' | 'EA' | 'EARV' | 'EO' | 'NOS' | 'STEP' | 'PUN' | 'LEAVE' | 'HON' | 'SICK' | 'OUT' | 'DN' | 'KOL' | 'AGN' | 'LIP' | 'ADK' | 'APS';
export type Cat = 'med' | 'abs' | 'out' | 'other' | 'pun' | 'kol';
export interface TypeDef {
  label: string; long: string; tone: string; cat: Cat;
  away?: boolean; noDuty?: boolean; noArmed?: boolean; noOut?: boolean; light?: boolean;
  hkai?: string;   // στήλη της ΗΚΑΙ
  kolAuto?: boolean;   // κωλυόμενος αυτόματα: αφαιρείται από τους παρόντες της Δύναμης· στην ΗΚΑΙ μόνο αν το STEP_COL έχει στήλη (rules.ts kolView)
  code?: string;   // κωδικός στο ημερολόγιο κωλυομένων-απόντων
}
export const TYPES: Record<TypeKey, TypeDef> = {
  EY:    { label: 'ΕΥ', long: 'Ελεύθερος Υπηρεσίας', tone: 'ey', cat: 'med', noDuty: true, noOut: true, hkai: 'ey', code: 'Ε.Υ' },
  EA:    { label: 'ΕΑ', long: 'Ελεύθερος Ασκήσεων', tone: 'ey', cat: 'med', noArmed: true, light: true, code: 'Ε.Α' },
  EARV:  { label: 'ΕΑΡΒ', long: 'Ελεύθερος Αρβύλων', tone: 'ey', cat: 'med' },   // χωρίς περιορισμούς σε υπηρεσίες και έξοδο (λοχίας, 12/10)
  EO:    { label: 'ΕΟ', long: 'Ελεύθερος Ορθοστασίας', tone: 'ey', cat: 'med', noArmed: true, light: true },
  STEP:  { label: 'ΣΤΕΠ', long: 'Εισαγωγή ΣΤΕΠ', tone: 'ey', cat: 'other', noDuty: true, noArmed: true, noOut: true, kolAuto: true },   // εισαγωγή μέσα στο στρατόπεδο: σε καμία υπηρεσία, όχι έξοδο (Michael, 13-14/10)· κωλυόμενος αυτόματα, αφαιρείται από τους παρόντες στη Δύναμη και στο Σήμερα, όχι σε στήλη της ΗΚΑΙ (Michael, 29/10)
  NOS:   { label: 'Νοσοκομείο', long: 'Εισαγωγή σε νοσοκομείο', tone: 'bad', cat: 'other', away: true, noDuty: true, noOut: true, hkai: 'nos' },
  PUN:   { label: 'Ποινή', long: 'Τιμωρημένος', tone: 'bad', cat: 'pun', noOut: true, hkai: 'tim' },
  LEAVE: { label: 'ΚΑ', long: 'Κανονική άδεια', tone: 'info', cat: 'abs', away: true, noDuty: true, noOut: true, hkai: 'ka', code: 'Κ.Α' },
  HON:   { label: 'Τιμητική', long: 'Τιμητική άδεια', tone: 'info', cat: 'abs', away: true, noDuty: true, noOut: true, hkai: 'eid' },
  SICK:  { label: 'Αναρρωτική', long: 'Αναρρωτική άδεια', tone: 'bad', cat: 'abs', away: true, noDuty: true, noOut: true, hkai: 'an', code: 'ΑΝ.ΑΔ' },
  // Άγνοια / Λιποταξία / Αδικαιολόγητη απουσία (Michael, 17/11): απών, σε καμία υπηρεσία, όχι έξοδο· στην ΗΚΑΙ στη στήλη «Αγνοούμενοι / Αδικαιολογήτως Απών» (adik) και στο 6. ΛΟΙΠΑ της πίσω όψης
  AGN:   { label: 'Άγνοια', long: 'Σε άγνοια', tone: 'bad', cat: 'other', away: true, noDuty: true, noOut: true, hkai: 'adik', code: 'ΑΓ' },
  LIP:   { label: 'Λιποταξία', long: 'Σε λιποταξία', tone: 'bad', cat: 'other', away: true, noDuty: true, noOut: true, hkai: 'adik', code: 'ΛΙΠ' },
  ADK:   { label: 'Αδικαιολ. απουσία', long: 'Αδικαιολόγητη απουσία', tone: 'bad', cat: 'other', away: true, noDuty: true, noOut: true, hkai: 'adik', code: 'Α/Α' },
  // Απόσπαση (Michael, 18/11): μένει σε δύναμη ως απών, στη στήλη της ΗΚΑΙ «Αποσπασμένοι σε άλλη μονάδα» (allh)· ο λόγος Απόσπαση της «Κίνησης δύναμης» δηλώνει πια αυτή την κατάσταση αντί να βγάζει εκτός δύναμης
  APS:   { label: 'Απόσπαση', long: 'Σε απόσπαση', tone: 'info', cat: 'other', away: true, noDuty: true, noOut: true, hkai: 'allh', code: 'ΑΠΟΣ' },
  OUT:   { label: 'Εξοδούχος', long: 'Εξοδούχος', tone: 'warn', cat: 'out', away: true, noDuty: true },
  DN:    { label: 'ΔΝ', long: 'Εξοδούχος με ΔΝ', tone: 'dn', cat: 'out', away: true, noDuty: true },
  // Κωλυόμενος (Michael, 24/10): υπηρεσία που δεν είναι δική μας (π.χ. ΣΤΕΠ). Παρών, σε καμία δική μας υπηρεσία· η έξοδος, η αφαίρεση
  // από τους παρόντες και η στήλη της ΗΚΑΙ ορίζονται ανά δήλωση (Status.noOut, minus, hkCol, rules.ts kolView)
  KOL:   { label: 'Κωλυόμενος', long: 'Κωλυόμενος (υπηρεσία εκτός δικών μας)', tone: 'warn', cat: 'kol', noDuty: true }
};
// Οι τρεις καταστάσεις της στήλης adik: πρόθεμα της πίσω όψης («ΣΕ ΑΓΝΟΙΑ», «ΕΠΕΣΤΡΕΨΕ … ΑΠΟ ΑΓΝΟΙΑ»)
export const ADIK_TYPES: TypeKey[] = ['AGN', 'LIP', 'ADK'];
// Μαζί με την Απόσπαση (στήλη allh): ό,τι έχει γραμμή στο 6. ΛΟΙΠΑ, κωδικό απόντος στο ημερολόγιο, δική του ομάδα Β της ΔΥΝΑΜΗΣ και ποτέ «φεύγουν για άδεια»
export const ADIK_APS_TYPES: TypeKey[] = [...ADIK_TYPES, 'APS'];
export const ADIK_IN: Record<string, string> = { AGN: 'Σε άγνοια', LIP: 'Σε λιποταξία', ADK: 'Σε αδικαιολόγητη απουσία', APS: 'Σε απόσπαση' };   // πώς λέγονται στις οθόνες (Σήμερα, Δύναμη, Εξοδούχοι)
// Εξοδούχοι «Όλη η δύναμη», σελίδα ΔΥΝΑΜΗ: σε ποια ομάδα Β μπαίνει όποιος είναι σε Άγνοια / Λιποταξία / Αδικαιολόγητη απουσία (κλειδί = τύπος κατάστασης, προεπιλογή B5)
export type AdikGroup = 'B1' | 'B2' | 'B3' | 'B4' | 'B5' | 'B6';
export const ADIK_GROUPS: AdikGroup[] = ['B1', 'B2', 'B3', 'B4', 'B5', 'B6'];
export const ADIK_GROUP_DEFAULT: AdikGroup = 'B5';
export const adikGroupDefault = (type: string): AdikGroup => (type === 'APS' ? 'B6' : ADIK_GROUP_DEFAULT);   // η Απόσπαση έχει δική της ομάδα Β6 «ΑΠΟΣΠΑΣΜΕΝΟΙ»
export const adikGroupOf = (st: { outsAdik?: Partial<Record<string, AdikGroup>> }, type: string): AdikGroup => {
  const g = st.outsAdik?.[type]; return g && ADIK_GROUPS.includes(g) ? g : adikGroupDefault(type);
};
export const ADIK_WORD: Record<string, string> = { AGN: 'ΑΓΝΟΙΑ', LIP: 'ΛΙΠΟΤΑΞΙΑ', ADK: 'ΑΔΙΚΑΙΟΛΟΓΗΤΗ ΑΠΟΥΣΙΑ', APS: 'ΑΠΟΣΠΑΣΗ' };
export const TYPE_KEYS = Object.keys(TYPES) as TypeKey[];
export const effects = (t: TypeDef, lists?: Pick<UserLists, 'hkCols' | 'stepCol'> | null) =>
  [t.away && 'Απών', t.noDuty ? 'Καμία υπηρεσία' : t.noArmed && 'Όχι σε ένοπλη θέση', !t.noDuty && t.light && 'Όχι μαγειρεία, σκοπιά μόνο αν δεν υπάρχει άλλος', t.noOut && 'Δεν βγαίνει έξοδο', t.kolAuto && 'Κωλυόμενος' + (stepColOf(lists) ? ' (ΗΚΑΙ: ' + kolColName(stepColOf(lists)!, lists) + ')' : ' (δεν μετρά σε στήλη της ΗΚΑΙ)'), t.cat === 'kol' && 'Έξοδος και ΗΚΑΙ όπως τα ορίζεις στη δήλωση'].filter(Boolean).join(' · ');
export const typeTip = (t: TypeDef) => t.long + (effects(t) ? ': ' + effects(t) : '');
export const RECORD_CATS: Cat[] = ['med', 'other', 'pun'];
export const PUN_KINDS = ['Περιορισμός', 'Κράτηση', 'Φυλάκιση', 'Στέρηση εξόδου'];
export const LEAVE_KINDS = ['Κανονική', 'Ειδική', 'ΑΜΔ', 'ΥΕΘΑ'];   // η τιμητική είναι δικός της τύπος (HON)

export interface Status {
  id: string;
  pid: number;
  type: TypeKey;
  from: ISODate;
  to: ISODate;
  kind?: string;      // είδος ποινής / άδειας / ΕΑ-ΕΥ
  note?: string;
  pending?: boolean;  // παλιά: ποινή που αιτούνταν στην ΗΚΑΙ (Κ-19)· πια οι ποινές ισχύουν αμέσως (noPending)
  by?: string;        // ποινή: ποιος τιμώρησε
  reason?: string;    // ποινή: «διότι …»
  on?: ISODate;       // ποινή: ημερομηνία τιμωρίας (αλλιώς η έναρξη)
  open?: boolean;     // χωρίς λήξη: στο Excel το «έως» είναι κενό· το «to» πάει μαζί με τη σημερινή μέρα (X4)
  fromTime?: string;  // άδεια: ώρα αναχώρησης την πρώτη μέρα (ΩΩ:ΛΛ), shared/hours.ts
  toTime?: string;    // άδεια: ώρα επιστροφής την τελευταία μέρα (ΩΩ:ΛΛ)
  top?: number;       // επικάλυψη αδειών: ποια φαίνεται στα πλέγματα (Michael, 28/11)· ψηλότερο = πρώτη, λείπει = 0 (rules.ts statusesOn, commands.ts setLeaveTop)
  leaveFrom?: ISODate;  // άδεια στρατιώτη με προαναχώρηση: η επίσημη πρώτη μέρα της άδειας· το from/fromTime είναι τότε η προαναχώρηση (shared/hours.ts preOf)
  req?: string;       // άδεια που εγκρίθηκε από αίτηση της ΗΚΑΙ (PersonRequest.id)
  dest?: string;      // άδεια: κατεύθυνση (Κόρινθος, Αθήνα…), προαιρετική· γράφεται στην ΗΚΑΙ μόνο αν το είδος έχει τη ρύθμιση (ranks.ts leaveText)
  minus?: boolean;    // κωλυόμενος: αφαιρείται από τους παρόντες και μπαίνει στην ΗΚΑΙ, στη στήλη hkCol
  hkCol?: string;     // κωλυόμενος: στήλη κωλυομένων της ΗΚΑΙ (KOL_COLS), προεπιλογή yp «Υπηρεσία» για παλιές δηλώσεις· '-' (KOL_NO_COL) = καμία (Michael, 29/10)
  noOut?: boolean;    // κωλυόμενος: δεν βγαίνει έξοδο (αλλιώς βγαίνει κανονικά)
  auto?: true;        // ΠΟΤΕ αποθηκευμένο: εικονική έξοδος της οθόνης/του Excel από τους «Αυτόματους εξοδούχους» (shared/autoOut.ts withAutoOuts)
  days?: number;      // στέρηση εξόδου: ημέρες ποινής· το «to» μετακινείται για κάθε μέρα με υπηρεσία ή βραδινή εκπαίδευση (shared/punish.ts)
}
// Οι ποινές ισχύουν αμέσως, χωρίς έγκριση (Michael, 17/10): όσες είχαν μείνει «αιτείται» από παλιότερη έκδοση ισχύουν κι αυτές.
// Τρέχει στο άνοιγμα της βάσης και μετά από κάθε ενέργεια (commands.ts apply).
export function noPending<S extends { statuses: Status[] }>(s: S): S {
  if (!s.statuses.some(x => x.pending)) return s;
  return { ...s, statuses: s.statuses.map(x => { if (!x.pending) return x; const y = { ...x }; delete y.pending; return y; }) };
}
// Ισχύει τη μέρα d; Η «χωρίς λήξη» ισχύει και κάθε επόμενη μέρα: το «to» της φτάνει μόνο ως σήμερα, αλλά οι υπηρεσίες
// και οι έξοδοι γίνονται για αύριο και μετά (Χορβάτ, ΣΤΕΠ χωρίς λήξη, 13/10)
export const coversDay = (s: { from: ISODate; to: ISODate; open?: boolean }, d: ISODate) => s.from <= d && (!!s.open || d <= s.to);

// ---------------------------------------------------------------------------
// Υπηρεσίες: μπλοκ θέσεων, όπως στο template (ρυθμίσιμα)
// ---------------------------------------------------------------------------
export type DutyKind = 'ly' | 'th' | 'op' | 'sk' | 'mg' | 'tae' | 'other';
export const KIND_LBL: Record<DutyKind, string> = { ly: 'Λ/Υ', th: 'Θαλ.', op: 'Οπλ.', sk: 'Σκοπ.', mg: 'Μαγ.', tae: 'ΤΑΕ', other: 'Άλλη' };
export const KIND_NAME: Record<DutyKind, string> = { ly: 'Λ/Υ - Δ/Υ', th: 'Θαλαμοφύλακας', op: 'Οπλοφύλακας', sk: 'Σκοπιά', mg: 'Μαγειρεία', tae: 'ΤΑΕ', other: 'Άλλη υπηρεσία (π.χ. πύλη)' };
// Κωδικός στον έλεγχο υπηρεσιών (δείγμα 03) και στο ημερολόγιο κωλυομένων (δείγμα 14)
export const KIND_CODE: Record<DutyKind, string> = { ly: 'ΛΥ', th: 'Θ', op: 'ΟΠ', sk: 'Σ', mg: 'Μ', tae: 'Τ', other: 'Υ' };
// Είδη που ρυθμίζονται ανά άτομο στη «Δυνατότητα υπηρεσιών» (δείγμα 02)
export const CAP_KINDS: [DutyKind, string][] = [['th', 'Θαλαμοφύλακας'], ['op', 'Οπλοφύλακας'], ['mg', 'Μαγειρεία'], ['sk', 'Σκοπιά'], ['tae', 'ΤΑΕ'], ['other', 'Άλλες (πύλη κ.λπ.)']];
export const CAP_ACC: Partial<Record<DutyKind, string>> = { th: 'θαλαμοφύλακα', op: 'οπλοφύλακα', mg: 'μαγειρεία', sk: 'σκοπιά', tae: 'ΤΑΕ', other: 'άλλη υπηρεσία' };

// Βάρδιες 2 ωρών, κύκλος 14:00 → 14:00 (δείγμα «ΦΡΟΥΡΑ»): οι προεπιλογές, όταν η υπηρεσία δεν έχει δικές της βάρδιες
export const ROT = [
  ['14:00-16:00', '22:00-00:00', '06:00-08:00'],
  ['16:00-18:00', '00:00-02:00', '08:00-10:00'],
  ['18:00-20:00', '02:00-04:00', '10:00-12:00'],
  ['20:00-22:00', '04:00-06:00', '12:00-14:00']
];
// Βάρδιες ανά υπηρεσία (Michael, 20/10): κάθε πόσα λεπτά αλλάζει το νούμερο, μέσα σε ποιες ώρες του κύκλου (κενό = όλος
// ο κύκλος, από την αρχή της υπηρεσίας ως την ίδια ώρα την επόμενη μέρα). Τα νούμερα μοιράζονται τις βάρδιες με τη σειρά.
// «Δικές μου βάρδιες» (Michael, 24/10): με list, ο λοχίας γράφει μόνος τις βάρδιες και διαλέγει ποιο νούμερο (n, από 0) κάνει
// την καθεμία· η list νικά τα every/from/to, που μένουν μόνο για να γυρίσει στο «κάθε τόσες ώρες» χωρίς να τα ξαναγράψει.
export interface ShiftOwn { from: string; to: string; n: number }
export interface ShiftDef { every: number; from?: string; to?: string; list?: ShiftOwn[] }
export const MAX_SHIFT_OWN = 48;
export const hasShift = (sh?: ShiftDef | null): sh is ShiftDef => !!sh && (sh.every > 0 || !!sh.list?.length);
export const DEFAULT_DUTY_START = '14:00';
export const SHIFT_EVERY = [60, 90, 120, 180, 240, 360, 480, 720];
const hhmm = (m: number) => String(Math.floor(((m % 1440) + 1440) % 1440 / 60)).padStart(2, '0') + ':' + String(((m % 60) + 60) % 60).padStart(2, '0');
const toMin = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
const okT = (t?: string) => !!t && /^\d\d:\d\d$/.test(t);
export const dutyStartOf = (st?: Pick<Settings, 'dutyStart'> | null) => (okT(st?.dutyStart) ? st!.dutyStart! : DEFAULT_DUTY_START);
// Σωστή δική μου βάρδια: δύο ώρες ΩΩ:ΛΛ, διαφορετικές (η ίδια ώρα θα ήταν 0 ή 24 ώρες: αμφίβολο, δεν γίνεται δεκτό)
export const okOwn = (x: ShiftOwn) => okT(x.from) && okT(x.to) && x.from !== x.to;
// Λεπτά από την αρχή του κύκλου (start) ως την ώρα t, 0..1439: η σειρά μέσα στον κύκλο
const cycPos = (start: string, t: string) => ((toMin(t) - toMin(start)) % 1440 + 1440) % 1440;
const ownLen = (x: ShiftOwn) => ((toMin(x.to) - toMin(x.from)) % 1440 + 1440) % 1440;
// Καθαρισμός πριν την αποθήκευση: ώρες σε ΩΩ:ΛΛ, κακές γραμμές φεύγουν, το νούμερο μέσα στα νούμερα της υπηρεσίας (count), ως 48 γραμμές.
// null = χωρίς βάρδιες (ούτε every ούτε λίστα).
export function cleanShift(sh: ShiftDef | null | undefined, count: number): ShiftDef | null {
  if (!sh) return null;
  const list = (sh.list || []).flatMap(x => { const a = normTime(x.from), b = normTime(x.to); return a && b && a !== b ? [{ from: a, to: b, n: Math.min(Math.max(0, Math.round(+x.n) || 0), Math.max(0, count - 1)) }] : []; }).slice(0, MAX_SHIFT_OWN);
  const every = Math.round(sh.every); if (!(every > 0) && !list.length) return null;
  return { every: every > 0 ? every : 120, ...(normTime(sh.from) ? { from: normTime(sh.from)! } : {}), ...(normTime(sh.to) ? { to: normTime(sh.to)! } : {}), ...(list.length ? { list } : {}) };
}
// Οι βάρδιες όλων των νούμερων: [νούμερο][βάρδια] = «14:00-16:00». Η τελευταία κόβεται στο τέλος των ωρών.
// Με δικές μου βάρδιες: ανά νούμερο, με τη σειρά του κύκλου από start· νούμερο χωρίς βάρδια παίρνει [].
export function shiftSlots(start: string, sh: ShiftDef, n: number): string[][] {
  const out: string[][] = Array.from({ length: Math.max(1, n) }, () => []);
  if (sh.list?.length) {
    const own = sh.list.filter(x => okOwn(x) && x.n >= 0 && x.n < out.length).sort((a, b) => cycPos(start, a.from) - cycPos(start, b.from));
    for (const x of own) out[Math.floor(x.n)].push(x.from + '-' + x.to);
    return out;
  }
  const a = toMin(okT(sh.from) ? sh.from! : start); const b0 = toMin(okT(sh.to) ? sh.to! : (okT(sh.from) ? sh.from! : start));
  const len = ((b0 - a) % 1440 + 1440) % 1440 || 1440; const ev = Math.max(15, sh.every || 120);
  for (let t = 0, j = 0; t < len; t += ev, j++) out[j % out.length].push(hhmm(a + t) + '-' + hhmm(a + Math.min(len, t + ev)));
  return out;
}
// «Ξεκίνα από “κάθε 2 ώρες”»: οι βάρδιες του κάθε-τόσες-ώρες ως λίστα, με τη σειρά της ώρας (από το «Από» ή την αρχή), με το νούμερό τους
export function shiftList(start: string, sh: ShiftDef, n: number): ShiftOwn[] {
  const every = { ...sh }; delete every.list; const from = okT(sh.from) ? sh.from! : start;
  return shiftSlots(start, every, n).flatMap((t, i) => t.map(x => ({ from: x.slice(0, 5), to: x.slice(6), n: i }))).sort((a, b) => cycPos(from, a.from) - cycPos(from, b.from)).slice(0, MAX_SHIFT_OWN);
}
// Ώρες με ελληνική υποδιαστολή: 7 ώρες, 2,5 ώρες, 1 ώρα
export const hoursTxt = (min: number) => { const h = Math.round(min / 60 * 100) / 100; return String(h).replace('.', ',') + (h === 1 ? ' ώρα' : ' ώρες'); };
// Έλεγχος των δικών μου βαρδιών (Michael, 24/10: προειδοποίηση, δεν εμποδίζει): ποιες πέφτουν μαζί, ποια ώρα του κύκλου δεν
// φυλάει κανείς, ποιο νούμερο δεν έχει βάρδια, και πόσες βάρδιες/ώρες έχει το κάθε νούμερο. a, b = θέσεις στη λίστα.
export interface ShiftReport { overlaps: { a: number; b: number; from: string; to: string }[]; gaps: { from: string; to: string }[]; empty: number[]; per: { n: number; count: number; min: number }[] }
export function shiftReport(start: string, list: ShiftOwn[], count: number): ShiftReport {
  const ok = list.map((x, i) => [x, i] as const).filter(([x]) => okOwn(x));
  const seg = ([x]: readonly [ShiftOwn, number]) => { const a = cycPos(start, x.from); return [a, a + ownLen(x)] as const; };
  const overlaps: ShiftReport['overlaps'] = [];
  for (let i = 0; i < ok.length; i++) for (let j = i + 1; j < ok.length; j++) {
    const [a1, e1] = seg(ok[i]), [a2, e2] = seg(ok[j]);
    // κύκλος: η δεύτερη βάρδια και μια μέρα πριν ή μετά (βάρδια που περνά το τέλος του κύκλου πέφτει πάνω στην αρχή του)
    for (const d of [-1440, 0, 1440]) { const lo = Math.max(a1, a2 + d), hi = Math.min(e1, e2 + d); if (hi > lo) overlaps.push({ a: ok[i][1], b: ok[j][1], from: hhmm(toMin(start) + lo), to: hhmm(toMin(start) + hi) }); }
  }
  const cov = new Uint8Array(1440);
  for (const o of ok) { const [a, e] = seg(o); for (let m = a; m < e; m++) cov[m % 1440] = 1; }
  const runs: [number, number][] = []; // [αρχή, τέλος) ασκέπαστων λεπτών
  for (let m = 0; m < 1440; m++) if (!cov[m]) { const r = runs[runs.length - 1]; if (r && r[1] === m) r[1] = m + 1; else runs.push([m, m + 1]); }
  // το κενό που κρατά από το τέλος του κύκλου ως την αρχή του επόμενου είναι ένα
  if (runs.length > 1 && runs[0][0] === 0 && runs[runs.length - 1][1] === 1440) { const f = runs.shift()!; runs[runs.length - 1][1] = 1440 + f[1]; }
  const gaps = ok.length ? runs.map(([a, e]) => ({ from: hhmm(toMin(start) + a), to: hhmm(toMin(start) + e) })) : [];
  const per = Array.from({ length: Math.max(1, count) }, (_, n) => { const own = ok.filter(([x]) => Math.floor(x.n) === n); return { n, count: own.length, min: own.reduce((t, [x]) => t + ownLen(x), 0) }; });
  return { overlaps, gaps, empty: per.filter(x => !x.count).map(x => x.n), per };
}
// code: ο κωδικός της θέσης στον έλεγχο υπηρεσιών (Θ1α, Μ2, ΛΥ…), αλλάζει στις Ρυθμίσεις
// grp (Michael, 4/11): νούμερο (από 0) σε υπηρεσίες χωρίς rot που έχουν 2+ άτομα στο ίδιο νούμερο· θέσεις με το ίδιο grp = ένα νούμερο, με ίδιες ώρες
export interface PostDef { k: string; label: string; short: string; rot?: number | null; grp?: number; hrs?: string; hidden?: boolean; gone?: ISODate; code?: string; unarmed?: boolean }
// gone (Michael, 1/12): μόνο για τον Λ/Υ και τον Δ/Υ (κάθε θέση μόνη της): διαγράφηκε τη μέρα gone· είναι και hidden, μένει στα δεδομένα για τα περασμένα. Ανενεργός Λ/Υ-Δ/Υ = hidden χωρίς gone
// unarmed (άοπλες θέσεις, PR 7): θέση ένοπλης υπηρεσίας που λειτουργεί σαν θέση άοπλης (Σ.Ι., ΕΑ, ΕΟ μπαίνουν, χωρίς όπλο)· μόνο όταν η υπηρεσία είναι ένοπλη, αλλιώς αγνοείται
// armWeapon (Michael, 24/10): στις ένοπλες υπηρεσίες, «own» (προεπιλογή, χωρίς πεδίο) = κάθε άτομο βγάζει το δικό του όπλο στο νούμερό του·
// «post» = ένα όπλο της θέσης, που περνά από χέρι σε χέρι στις αλλαγές (armed.ts)
// hkCol (Michael, 17/11): η στήλη της ΗΚΑΙ όπου μετρούν όσοι είναι στην υπηρεσία (κλειδί από HK_K ή HK_A, ranks.ts svcColOf). Λείπει = όπως πάντα
// (μαγειρεία 'mag', οι άλλες 'yp'). Στήλη απόντων = η υπηρεσία είναι εκτός στρατοπέδου: απόντες στην ΗΚΑΙ, στη Δύναμη και στο Σήμερα, και το όπλο ΑΠΩΝ
export interface StayDef { days: number; from: ISODate; at?: string }   // at (Michael, 3/12): «Αλλαγή στις» HH:MM = η ώρα που αλλάζει η ομάδα· μετρά μόνο στους ελέγχους αδειών/εξόδων (rules.ts stayAt). Λείπει = οι ώρες κάθε θέσης
export interface BlockDef { id: string; kind: DutyKind; name: string; armed: boolean; posts: PostDef[]; custom?: boolean; hidden?: boolean; gone?: ISODate; keep?: boolean; shift?: ShiftDef | null; armWeapon?: 'own' | 'post'; hkCol?: string; who?: 'cadre'; cadreGroup?: string; cadreAs?: string; from?: ISODate; to?: ISODate; of?: string; stay?: StayDef; only?: 'unarmed' }
// only (Michael, 3/12): «Αυστηρά άοπλη» = υπηρεσία χωρίς όπλο όπου μπαίνουν πρώτα οι άοπλοι· ένοπλος μόνο αν δεν υπάρχει ελεύθερος άοπλος (με προειδοποίηση). Ισχύει μόνο όταν !armed, όχι για Λ/Υ-Δ/Υ και όχι για «Μόνο στελέχη»· λείπει = όπως πάντα
// stay (Michael, 1/12): «Ίδια άτομα για X μέρες» = περίοδοι X μερών που μετριούνται από τη μέρα from· την 1η μέρα της περιόδου διαλέγει η δικαιοσύνη, τις άλλες κάθε θέση κρατά το ίδιο άτομο. Λείπει = όπως πάντα
// from/to (Michael, 1/12): «Πότε ισχύει: Από–έως» (και τα δύο ή το ένα). Έξω από τις μέρες η υπηρεσία δεν υπάρχει εκείνη τη μέρα (Θέσεις, αυτόματη συμπλήρωση, ΦΡΟΥΡΑ, Οπλισμός)· οι περασμένες υπηρεσίες μένουν
// of: «Νέα έκδοση από…» = το id της αρχικής υπηρεσίας (πάντα η πρώτη, ποτέ αντίγραφο αντιγράφου). Μετρά μαζί με την αρχική στη δικαιοσύνη και έχει την ίδια στήλη στον Έλεγχο υπηρεσιών
// gone (Michael, 1/12): διαγραμμένη υπηρεσία = η μέρα που διαγράφηκε. Είναι πάντα και hidden (ανενεργή, χωρίς keep): όλα τα υπάρχοντα φίλτρα την αφήνουν έξω από θέσεις,
// αυτόματη συμπλήρωση, έντυπο και επιλογές, ενώ μένει στα δεδομένα: οι περασμένες υπηρεσίες κρατούν τον κωδικό τους και τα κλειδιά/κωδικοί θέσεων μένουν πιασμένα (δεν ξαναδίνονται)
// keep (Michael, 24/11): ανενεργή υπηρεσία (hidden) που ΜΕΝΕΙ στο έντυπο: δεν μπαίνει στο πρόγραμμα, αλλά το μπλοκ της φαίνεται άγραφο (χωρίς keep, η ανενεργή φεύγει από το έντυπο)
// who (Michael, 24/11): «Μόνο στελέχη» = η υπηρεσία γεμίζει μόνο με στελέχη της ομάδας cadreGroup (id από τις ομάδες του προγράμματος στελεχών, shared/cadreDuty.ts)·
// cadreAs = η υπηρεσία του προγράμματος στελεχών που μετρά ως (π.χ. 24ωρη με ανάπαυση), από προεπιλογή η πρώτη της ομάδας. Λείπει = στρατιώτες, όπως πάντα
// Έντυπο υπηρεσιών: ΣΒΕΝ, ΣΠΕΝ ή δικό σου (Michael, 22/10: «dropdown και λίστα»). Το δικό σου έχει δικές του
// υπηρεσίες και βγαίνει στο Excel με το έντυπο της ΣΒΕΝ ή της ΣΠΕΝ (base), με το όνομά του.
export type BasePhase = 'sven' | 'spen';
export type Phase = string;
export const PHASE_NAME: Record<BasePhase, string> = { sven: 'ΣΒΕΝ', spen: 'ΣΠΕΝ' };
// gone (Michael, 1/12): διαγραμμένο έντυπο που είχε ιστορικό: κρύβεται παντού και μένει στα δεδομένα, ώστε οι περασμένες υπηρεσίες να κρατούν τους κωδικούς τους
export interface PhaseDef { id: string; name: string; base: BasePhase; blocks: BlockDef[]; gone?: ISODate }
export interface Post extends PostDef { block: string; kind: DutyKind; armed: boolean; slots: string[] | null; hours: string; cyc?: number; hkCol?: string; of?: string; stay?: StayDef; only?: 'unarmed' }   // of: id της αρχικής υπηρεσίας (BlockDef.of)

// Προεπιλογή = το πραγματικό έντυπο «ΦΡΟΥΡΑ ΣΒΕΝ» (δείγμα 01): Λ/Υ, Δ/Υ, 2 μπλοκ θαλαμοφυλάκων 4×3, μαγειρεία ×5.
// Ποιες θέσεις είναι ένοπλες θέλει επιβεβαίωση από τον λοχία: ρυθμίζεται.
export const DEFAULT_BLOCKS: BlockDef[] = [
  { id: 'ly', kind: 'ly', name: 'Λ/Υ και Δ/Υ', armed: false, posts: [{ k: 'ly', label: 'Λ/Υ', short: 'Λ/Υ', hrs: '14:00 → 14:00', code: 'ΛΥ' }, { k: 'dy', label: 'Δ/Υ', short: 'Δ/Υ', hrs: '14:00 → 14:00', code: 'ΔΥ' }] },
  { id: 'th', kind: 'th', name: 'Θαλαμοφύλακες (α΄ πίνακας)', armed: false, posts: [0, 1, 2, 3].map(i => ({ k: 'th' + (i + 1), label: 'Θαλαμοφύλακας ' + (i + 1) + 'ος (α΄)', short: (i + 1) + 'ος', rot: i, code: 'Θ' + (i + 1) + 'α' })) },
  { id: 'th2', kind: 'th', name: 'Θαλαμοφύλακες (β΄ πίνακας)', armed: false, posts: [0, 1, 2, 3].map(i => ({ k: 'th' + (i + 5), label: 'Θαλαμοφύλακας ' + (i + 1) + 'ος (β΄)', short: (i + 1) + 'ος', rot: i, code: 'Θ' + (i + 1) + 'β' })) },
  { id: 'mg', kind: 'mg', name: 'Μαγειρεία', armed: false, posts: [1, 2, 3, 4, 5].map(i => ({ k: 'mg' + i, label: 'Μαγειρεία ' + i + 'ος', short: i + 'ος', hrs: 'ημέρα', code: 'Μ' + i })) }
];
// «ΦΡΟΥΡΑ ΣΠΕΝ» (φωτογραφία του γραφέα, 10/10): θαλαμοφύλακες, οπλοφύλακες, μαγειρεία ×5, ΤΑΕ, σκοποί 3ης και 4ης σκοπιάς σε ζεύγη.
// Οπλοφύλακες και σκοποί είναι προεπιλεγμένα ένοπλοι· αλλάζει στις Ρυθμίσεις.
const skPost = (n: number, ab: string, rot: number): PostDef => ({ k: 'sk' + n + ab, label: 'Σκοπός ' + n + 'ης σκοπιάς (' + (ab === 'a' ? 'α' : 'β') + ')', short: n + 'η ' + (ab === 'a' ? 'α' : 'β'), rot, code: 'Σ' + n + (ab === 'a' ? 'α' : 'β') });
export const DEFAULT_BLOCKS_SPEN: BlockDef[] = [
  DEFAULT_BLOCKS[0],
  { id: 'th', kind: 'th', name: 'Θαλαμοφύλακες', armed: false, posts: [0, 1, 2, 3].map(i => ({ k: 'th' + (i + 1), label: 'Θαλαμοφύλακας ' + (i + 1) + 'ος', short: (i + 1) + 'ος', rot: i, code: 'Θ' + (i + 1) })) },
  { id: 'op', kind: 'op', name: 'Οπλοφύλακες', armed: true, posts: [0, 1, 2, 3].map(i => ({ k: 'op' + (i + 1), label: 'Οπλοφύλακας ' + (i + 1) + 'ος', short: (i + 1) + 'ος', rot: i, code: 'ΟΠ' + (i + 1) })) },
  { id: 'sk', kind: 'sk', name: 'Σκοποί', armed: true, posts: [skPost(3, 'a', 2), skPost(3, 'b', 2), skPost(4, 'a', 3), skPost(4, 'b', 3)] },
  DEFAULT_BLOCKS[3],
  // ΤΑΕ: ένοπλη, χωρίς σταθερές ώρες (λοχίας, 10/10)
  { id: 'tae', kind: 'tae', name: 'ΤΑΕ', armed: true, posts: [{ k: 'tae', label: 'ΤΑΕ', short: 'ΤΑΕ', hrs: '', code: 'ΤΑΕ' }] }
];
const ownPhase = (st: Settings, ph: Phase) => (ph === 'sven' || ph === 'spen' ? undefined : (st.phases || []).find(x => x.id === ph));
// Ισχύει η υπηρεσία τη μέρα day; (χωρίς from/to: πάντα)
export const blockOn = (b: Pick<BlockDef, 'from' | 'to'>, day: ISODate): boolean => (!b.from || day >= b.from) && (!b.to || day <= b.to);
export const blocksOf = (settings: Settings, phase: Phase = settings.phase): BlockDef[] => (phase === 'spen' ? settings.blocksSpen : ownPhase(settings, phase)?.blocks || settings.blocks);
// Με ποιο έντυπο της εφαρμογής βγαίνει (ΣΒΕΝ ή ΣΠΕΝ): για το template, τα κελιά, τις υπογραφές
export const phaseBase = (st: Settings, ph: Phase = st.phase): BasePhase => (ph === 'spen' ? 'spen' : ownPhase(st, ph)?.base || 'sven');
// Στη μονάδα (Michael, 13/11) το έντυπο υπηρεσιών λέγεται «ΦΡΟΥΡΑ» (το της ΣΠΕΝ, χωρίς ΣΒΕΝ/ΣΠΕΝ)· η ΣΒΕΝ μένει μόνο αν είναι ήδη το ενεργό έντυπο
const UNIT_FROURA = 'ΦΡΟΥΡΑ';
export const phaseName = (st: Settings, ph: Phase = st.phase): string => (ph === 'sven' || ph === 'spen' ? (st.mode === 'unit' && ph === 'spen' ? UNIT_FROURA : PHASE_NAME[ph]) : ownPhase(st, ph)?.name || PHASE_NAME.sven);
// Όλα τα έντυπα υπηρεσιών με τη σειρά: ΣΒΕΝ, ΣΠΕΝ, τα δικά σου
// Διαγραμμένα (PhaseDef.gone) και κρυμμένα (settings.phasesOff, «Κρύψε» ΣΒΕΝ/ΣΠΕΝ) έντυπα δεν φαίνονται· με all = true φαίνονται όλα (για αντίγραφο ως βάση)
export const phaseList = (st: Settings, all = false): { id: Phase; name: string; base: BasePhase; custom: boolean }[] => {
  const off = (id: Phase) => !all && id !== st.phase && !!st.phasesOff?.includes(id as BasePhase);
  return [...(st.mode === 'unit' && st.phase !== 'sven' || off('sven') ? [] : [{ id: 'sven' as Phase, name: PHASE_NAME.sven, base: 'sven' as BasePhase, custom: false }]), ...(off('spen') ? [] : [{ id: 'spen', name: phaseName(st, 'spen'), base: 'spen' as BasePhase, custom: false }]), ...(st.phases || []).filter(x => !x.gone).map(x => ({ id: x.id, name: x.name, base: x.base, custom: true }))];
};
// Λ/Υ ή Δ/Υ (k = 'ly' | 'dy') ανενεργός ή διαγραμμένος στο έντυπο που ισχύει: ούτε στην ΗΚΑΙ (πίσω όψη) ούτε στη ΦΡΟΥΡΑ ούτε μόνιμο άτομο
export const lyOff = (st: Settings, k: string, phase: Phase = st.phase || 'sven'): boolean => (blocksOf(st, phase) || []).some(b => b.kind === 'ly' && b.posts.some(p => p.k === k && p.hidden));
// Αρχή του ονόματος του Excel: «ΦΡΟΥΡΑ », «ΦΡΟΥΡΑ ΣΠΕΝ », «ΦΡΟΥΡΑ ΑΣΚΗΣΗ »
export const frouraFile = (st: Settings, ph: Phase = st.phase || 'sven') => 'ΦΡΟΥΡΑ ' + (ph === 'sven' || (st.mode === 'unit' && ph === 'spen') ? '' : phaseName(st, ph) + ' ');   // μονάδα: σκέτο «ΦΡΟΥΡΑ», όχι «ΦΡΟΥΡΑ ΦΡΟΥΡΑ»
// Οι υπηρεσίες κάθε εντύπου (ΣΒΕΝ, ΣΠΕΝ, δικά σου), για ό,τι κοιτά όλα τα έντυπα μαζί (κωδικοί, ιστορικό, στήλες)
export const phaseBlocks = (st: Settings): [Phase, BlockDef[]][] => [['sven', st.blocks || []], ['spen', st.blocksSpen || []], ...(st.phases || []).map(x => [x.id, x.blocks || []] as [Phase, BlockDef[]])];
export const everyBlock = (st: Settings): BlockDef[] => phaseBlocks(st).flatMap(([, b]) => b);
// Νέες εκδόσεις υπηρεσιών (BlockDef.of): id αντιγράφου → id της αρχικής. Άδειο όταν δεν υπάρχει καμία (το συνηθισμένο)
const rootIdx = new WeakMap<Settings, Map<string, string>>();
const NO_ROOTS = new Map<string, string>();
export function blockRoots(st: Settings): Map<string, string> {
  let m = rootIdx.get(st); if (m) return m;
  for (const b of everyBlock(st)) if (b.of) { if (!m) m = new Map(); m.set(b.id, b.of); }
  m = m || NO_ROOTS; rootIdx.set(st, m); return m;
}
export const rootOf = (st: Settings, id: string): string => blockRoots(st).get(id) ?? id;
// Οι ρυθμίσεις με νέες υπηρεσίες σε ένα έντυπο
export function withBlocks(st: Settings, ph: Phase, list: BlockDef[]): Settings {
  if (ph === 'spen') return { ...st, blocksSpen: list };
  if (ph === 'sven' || !ownPhase(st, ph)) return { ...st, blocks: list };
  return { ...st, phases: (st.phases || []).map(x => (x.id === ph ? { ...x, blocks: list } : x)) };
}

// Νούμερα μιας υπηρεσίας με βάρδιες: οι θέσεις με το ίδιο rot (ζεύγος σκοπών) ή το ίδιο grp (ζεύγος σε δική σου υπηρεσία) είναι ένα νούμερο· οι άλλες, ένα η καθεμία
export const groupKey = (p: PostDef) => (p.rot != null ? 'r' + p.rot : p.grp != null ? 'g' + p.grp : p.k);
export const shiftGroups = (b: BlockDef) => { const keys: string[] = []; for (const p of b.posts) { if (p.hidden) continue; const k = groupKey(p); if (!keys.includes(k)) keys.push(k); } return keys; };
// Σχήμα μιας υπηρεσίας (Michael, 4/11): πόσα νούμερα και πόσα άτομα σε κάθε νούμερο, από τις ορατές θέσεις
export function blockShape(b: BlockDef): { nums: number; per: number } {
  const g = new Map<string, number>();
  for (const p of b.posts) if (!p.hidden) g.set(groupKey(p), (g.get(groupKey(p)) || 0) + 1);
  return g.size ? { nums: g.size, per: Math.max(...g.values()) } : { nums: 1, per: 1 };
}
// Όρια επεξεργασίας υπηρεσίας (Michael, 11/11: πάνω από 10 άτομα): γράμματα α΄–κ΄ για τα άτομα του ίδιου νούμερου
export const MAX_NUMS = 30, MAX_PER = 10;
// Οι θέσεις ανά νούμερο, με τη σειρά, και οι κρυφές (για την αλλαγή σχήματος και τις ώρες ανά νούμερο)
export function blockGroups(posts: PostDef[]): PostDef[][] {
  const groups: PostDef[][] = []; const at = new Map<string, number>();
  for (const p of posts) { const k = groupKey(p); let i = at.get(k); if (i == null) { i = groups.length; at.set(k, i); groups.push([]); } groups[i].push(p); }
  return groups;
}
const GR = [...'αβγδεζηθικ'], LAT = [...'abcdefghij'];
// Οι θέσεις μιας υπηρεσίας με νέο πλήθος νούμερων και ατόμων ανά νούμερο (Michael, 4/11). Τα κλειδιά μένουν σταθερά για να μένει το
// ιστορικό: το άτομο α κρατά το παλιό κλειδί, τα β, γ… παίρνουν «<κλειδί α>_2», «_3»· νέο νούμερο σε υπηρεσία του εντύπου παίρνει
// «<id υπηρεσίας>_<Ν>» (σκοποί: «sk5a», «sk5b»). Θέσεις που περισσεύουν κρύβονται (ποτέ διαγραφή) και ξαναβγαίνουν οι ίδιες.
// used: όλα τα κλειδιά θέσεων όλων των εντύπων (νέα κλειδιά μοναδικά). name: το όνομα της υπηρεσίας μετά την αλλαγή.
export function reshapeBlock(b: BlockDef, nums: number, per: number, name: string, used: ReadonlySet<string> = new Set()): PostDef[] {
  if (b.kind === 'ly') return b.posts;
  nums = Math.min(MAX_NUMS, Math.max(1, Math.floor(nums) || 1)); per = Math.min(MAX_PER, Math.max(1, Math.floor(per) || 1));
  const groups = blockGroups(b.posts);
  const taken = new Set(used); for (const p of b.posts) taken.add(p.k);
  const fresh = (k: string) => { while (taken.has(k)) k += '_'; taken.add(k); return k; };
  const isRot = b.posts.some(p => p.rot != null); const isSk = b.kind === 'sk' && !b.custom;
  let nextRot = Math.max(-1, ...b.posts.map(p => (p.rot == null ? -1 : p.rot))) + 1;
  const firstNo = isSk ? +(/\d+/.exec(b.posts[0]?.short || b.posts[0]?.k || '')?.[0] || 3) : 0;
  // όνομα και κατάληξη των ετικετών: όπως είναι (Θαλαμοφύλακας 1ος (α΄)), εκτός αν άλλαξε το όνομα της υπηρεσίας του εντύπου
  const lab = /^(.*?)(?: \d+ος)?(?: [α-κ])?( \([^)]*\))?$/.exec(b.posts[0]?.label || '');
  const renamed = !b.custom && name !== b.name;
  const base = b.custom || renamed || !lab || !lab[1] ? name : lab[1]; const suffix = b.custom || renamed || !lab ? '' : lab[2] || '';
  const one = nums === 1 && per === 1;
  const out: PostDef[] = [];
  for (let i = 0; i < Math.max(nums, groups.length); i++) {
    const g = groups[i]; const no = firstNo + i;
    const baseKey = g ? g[0].k : fresh(isSk ? 'sk' + no + 'a' : b.id + '_' + (i + 1));
    const rot = g ? g[0].rot : isRot ? nextRot++ : undefined;
    const hrs = g ? g[0].hrs : b.posts[0]?.hrs || (isRot ? undefined : 'ημέρα');
    const list = g ? [...g] : [];
    for (let m = list.length; m < (g ? Math.max(per, 0) : per); m++) {
      const k = !g && m === 0 ? baseKey : isSk ? fresh('sk' + no + LAT[m]) : fresh(baseKey + '_' + (m + 1));
      list.push({ k, label: '', short: '', ...(rot != null ? { rot } : {}), ...(hrs != null && rot == null ? { hrs } : {}), ...(isSk ? { code: 'Σ' + no + GR[m] } : {}) });
    }
    list.forEach((p, m) => {
      const q: PostDef = { ...p };
      if (isSk) { q.label = 'Σκοπός ' + no + 'ης σκοπιάς' + (per > 1 ? ' (' + GR[m] + ')' : ''); q.short = no + 'η' + (per > 1 ? ' ' + GR[m] : ''); }
      else { q.label = base + (one ? '' : ' ' + (i + 1) + 'ος' + (per > 1 ? ' ' + GR[m] : '')) + suffix; q.short = one ? base : (i + 1) + 'ος' + (per > 1 ? ' ' + GR[m] : ''); }
      if (!isRot && q.rot == null) { if (list.length > 1) q.grp = i; else delete q.grp; if (m > 0 && hrs != null) q.hrs = hrs; }
      if (i >= nums || m >= per) q.hidden = true; else delete q.hidden;
      out.push(q);
    });
  }
  return out;
}
export function buildPosts(blocks: BlockDef[], start: string = DEFAULT_DUTY_START): Post[] {
  const def = start === DEFAULT_DUTY_START ? ROT : shiftSlots(start, { every: 120 }, 4);
  return blocks.flatMap(b => {
    const sh = hasShift(b.shift) ? b.shift : null;
    const groups = sh ? shiftGroups(b) : []; const sl = sh ? shiftSlots(start, sh, groups.length) : null;
    return b.posts.map(({ unarmed, ...p }) => {
      // με δικές μου βάρδιες, νούμερο χωρίς καμία βάρδια δεν έχει ώρες (null), όχι άδεια λίστα
      const mine = sl ? sl[groups.indexOf(groupKey(p))] : undefined;
      const slots = sl ? (sh!.list?.length && !mine?.length ? null : mine || null) : p.rot != null ? def[p.rot] : null;
      const hrs = p.hrs === '14:00 → 14:00' ? start + ' → ' + start : p.hrs;   // Λ/Υ, Δ/Υ: όλος ο κύκλος
      return { ...p, ...(hrs !== p.hrs ? { hrs } : {}), ...(b.hkCol ? { hkCol: b.hkCol } : {}), ...(b.of ? { of: b.of } : {}), ...(b.stay ? { stay: b.stay } : {}), ...(b.only === 'unarmed' && !b.armed && b.kind !== 'ly' && b.who !== 'cadre' ? { only: 'unarmed' as const } : {}), block: b.id, kind: b.kind, armed: b.armed && !unarmed, ...(b.armed && unarmed ? { unarmed: true } : {}), slots, hours: slots ? slots.join(' · ') : (hrs || ''), cyc: toMin(start) };
    });
  });
}
export const postTxt = (x: Post) => x.label + (x.slots ? ' ' + x.slots[0].slice(0, 5) : '');

// ---------------------------------------------------------------------------
// Κατάσταση εφαρμογής
// ---------------------------------------------------------------------------
export type Guards = Record<ISODate, Record<string, number>>;
// Ανά άτομο: είδος (th, mg…) ή δική σου υπηρεσία («b:» + id μπλοκ) → αιτία «δεν κάνει», ή null = ρητά «κάνει» (παρά Σ.Ι./πόστο)
export type CapKey = DutyKind | `b:${string}`;
export type Caps = Record<number, Partial<Record<CapKey, string | null>>>;

export interface Rules {
  noConsecHol: boolean;                  // Κ-13
  restDays: number;                      // Κ-14
  numRest: number;                       // ξανά στο ίδιο νούμερο μετά από τόσες μέρες (0 = όχι)· για ποια νούμερα: numRots
  numRots?: number[];                    // ποια νούμερα (0..3 = 1ο..4ο) έχουν το numRest (Michael, 1/11)· λείπει = [2, 3] (3ο και 4ο, όπως πάντα)
  outRooms: Record<number, number[]>;    // Κ-16: ημέρα εβδομάδας → θάλαμοι που βγαίνουν
  strictUnarmed?: boolean;               // «Αυστηρά Άοπλοι»: οι άοπλοι πρώτα σε μαγειρεία, μετά 2ο-3ο, μετά 1ο-4ο νούμερο· σκοποί μόνο ένοπλοι
  strictOrder?: string[];                // η σειρά των «Αυστηρά Άοπλοι» (Michael, 1/11): 'mg' μαγειρεία, 'mid' 2ο-3ο νούμερο, 'edge' 1ο-4ο νούμερο, 'b:' + id δική σου άοπλη υπηρεσία· λείπει = ['mg', 'mid', 'edge']
  newAvg?: boolean;                      // οι νέοι στη δύναμη (Person.inOn) ξεκινούν από τον μέσο όρο αργιών και υπηρεσιών της μέρας που ήρθαν (Michael, 1/11)· λείπει/false = από το 0
  twoPerDay?: 'never' | 'last' | 'free';   // μονάδα (Michael, 13/11): δύο υπηρεσίες την ίδια μέρα· λείπει = 'last' στη μονάδα (στο κέντρο δεν διαβάζεται)
  twoGap?: number;                       // ... με κενό τουλάχιστον τόσες ώρες ανάμεσά τους (προεπιλογή 2)
  rotate?: boolean;                      // εναλλαγή υπηρεσιών (Michael, 18/10): όλοι περνούν από όλες τις υπηρεσίες πριν ξανακάνουν την ίδια· false = κλειστό
  outTime?: string;                      // ΠΑΛΙΟ, δεν διαβάζεται πια (Michael, 1/11: μία ώρα εξόδου, η «Αρχή εξόδου» της μέρας στο week)· μένει για να φορτώνονται τα παλιά δεδομένα
  hkTime?: string;                       // ώρα της ΗΚΑΙ (ΩΩ:ΛΛ, προεπιλογή 08:00): όποιος γυρίσει ως τότε μετρά παρών εκείνη τη μέρα
  armBefore?: number;                    // ένοπλη υπηρεσία (Michael, 24/10): το όπλο βγαίνει τόσα λεπτά πριν από το νούμερο (προεπιλογή 15, armed.ts)
  armAfter?: number;                     // ... και μπαίνει τόσα λεπτά μετά (προεπιλογή 15)
  dutyMax?: number;                      // όριο υπηρεσιών στρατιώτη (Michael, 24/11): όποιος το φτάσει δεν μπαίνει από την αυτόματη όσο υπάρχουν άλλοι· λείπει = χωρίς όριο (Person.dutyMax το αλλάζει ανά άτομο)
  dutyMaxPer?: 'all' | 'month';          // ... μετρά 'all' = όλες τις υπηρεσίες που ξέρει η εφαρμογή (όπως «Όλοι οι μήνες» στον Έλεγχο), 'month' = τον μήνα της μέρας· λείπει = 'all'
  week?: Record<number, DayPlan>;        // ώρες εξόδου/επιστροφής και εκπαίδευση ανά ημέρα εβδομάδας (getDay), μόνο όσα διαφέρουν από την προεπιλογή (shared/returns.ts)
}
// Ώρες μιας μέρας (Michael, 24/10): out = αρχή εξόδου, backOut = επιστροφή εξοδούχων (ίδιο βράδυ), backDn = επιστροφή ΔΝ (το πρωί),
// train = πρωινή εκπαίδευση. Ως αλλαγή μιας μέρας (state.dayPlan) όσα λείπουν μένουν όπως η ημέρα εβδομάδας.
export interface DayPlan { out?: string; backOut?: string; backDn?: string; train?: boolean }
// Διόρθωση επιστροφής ενός ατόμου (Michael, 24/10), όταν άλλαξε κάτι προφορικά: day = η μέρα της ΔΝ/εξόδου του· stay = δεν γυρνά,
// συνεχίζει· at = γυρνά τη μέρα και την ώρα που λέει. id: «pid:day» (μία διόρθωση ανά άτομο και μέρα). why υποχρεωτικό.
export interface BackFix { id: string; pid: number; day: ISODate; stay?: true; at?: { day: ISODate; time: string }; why: string }
export const DEFAULT_NUM_ROTS = [2, 3];
export const DEFAULT_STRICT_ORDER = ['mg', 'mid', 'edge'];
export const DEFAULT_RULES: Rules = { noConsecHol: true, restDays: 1, numRest: 3, outRooms: { 6: [1, 2, 3, 4], 0: [5, 6, 7, 8] } };

export type OutsFmt = 'cur' | 'all';
export const OUTS_FMT: [OutsFmt, string][] = [['cur', 'Τωρινή'], ['all', 'Όλη η δύναμη']];
// Η παλιά μορφή «Σε 4 πίνακες» ('tab4', Michael 30/10) αντικαταστάθηκε από την «Όλη η δύναμη»: οι αποθηκευμένες ρυθμίσεις με 'tab4' διαβάζονται ως 'all'
export const isOutsAll = (st: { outsFmt?: OutsFmt | 'tab4' }) => st.outsFmt === 'all' || st.outsFmt === 'tab4';
// Μητρώο οπλισμού, υλικού και οχημάτων (17/11, φάσεις 4–5): σχήμα όπως στο sxima-mitroou.md. Οι κατηγορίες, οι τύποι, τα πεδία και οι
// λέξεις θέσης είναι λίστες του χρήστη (Ρυθμίσεις › Μητρώο οπλισμού και υλικού)· οι προεπιλογές είναι στο shared/assets.ts (assetCfgOf)
export interface AssetCat {
  id: string; name: string;
  kind: 'weapon' | 'material' | 'vehicle';
  types: string[];
  fields: { id: string; name: string }[];
  accs?: { name: string; qty?: number }[];   // παρελκόμενα που έχει συνήθως η κατηγορία (qty = προεπιλεγμένη ποσότητα)· λείπει στα παλιά δεδομένα
  every?: number;                        // συντήρηση κάθε N μήνες (προεπιλογή της κατηγορίας)
  everyKm?: number;                      // οχήματα: και κάθε N χλμ
  hours?: boolean;                       // οχήματα: μετρά ώρες κινητήρα αντί για χιλιόμετρα (ετικέτα «ώρ.»)· επέκταση του σχήματος της φάσης 5
}
export interface PlaceWord { word: string; means: 'rack' | 'box' | 'duty' | 'leave' | 'guard' | 'store' | 'other'; note?: string }
export interface AssetCfg { cats: AssetCat[]; places: PlaceWord[]; warnDays: number }
export type AssetHolder = { k: 'person'; pid: number } | { k: 'cadre'; cid: string } | { k: 'unit'; name: string } | { k: 'ext'; name: string };
export interface Asset {
  id: string;
  cat: string;                           // AssetCat.id
  type: string;
  no: string;                            // κανονικοποίηση όπως normWeapon/weaponKey
  qty?: number;
  holder?: AssetHolder;                  // λείπει = ΑΧΡΕΩΤΟ
  place?: string;
  rack?: string; wpos?: string;
  fileWord?: string;                     // η λέξη θέσης όπως είναι στο αρχείο της μονάδας (για τα COUNTIF τους)
  state: 'ok' | 'repair' | 'writeoff' | 'immobile';
  why?: string;
  warOnly?: boolean;
  maint?: { last?: ISODate; next?: ISODate; every?: number; lastKm?: number; nextKm?: number };
  extra?: Record<string, string>;
  acc?: string;                          // παρελκόμενα ως κείμενο: από εδώ γράφει το Excel· όταν υπάρχει το accs, γράφεται από αυτό (accsToText)
  accs?: { name: string; qty: number }[];   // παρελκόμενα ως λίστα (ποσότητα ανά είδος)· λείπει στα παλιά δεδομένα
  note?: string;
  plate?: string; driver?: { k: 'person'; pid: number } | { k: 'cadre'; cid: string }; km?: number; kmOn?: ISODate;
  gone?: ISODate;
}
export interface AssetEvent {
  id: string; aid: string; date: ISODate;
  what: 'maint' | 'assign' | 'repair' | 'back' | 'writeoff' | 'immobile' | 'fuel' | 'km' | 'note';
  text?: string;
  litres?: number; km?: number;
}
export interface Settings {
  hide?: string[];                       // κρυφές οθόνες και καρτέλες: «weapons» ή «guard.who» (Ρυθμίσεις › Οθόνες και καρτέλες)· ό,τι λείπει φαίνεται, άγνωστα id αγνοούνται· μόνο εμφάνιση, ο main δεν το διαβάζει
  assets?: Partial<AssetCfg>;            // μητρώο οπλισμού και υλικού: κατηγορίες, λέξεις θέσης, μέρες προειδοποίησης· ό,τι λείπει παίρνει την προεπιλογή (shared/assets.ts)
  cadreDuty?: Partial<CadreDutyCfg>;     // υπηρεσίες στελεχών: ομάδες, υπηρεσίες, όρια (Ρυθμίσεις › Υπηρεσίες στελεχών)· ό,τι λείπει παίρνει την προεπιλογή (shared/cadreDuty.ts)
  cadreLeave?: Partial<CadreLeaveCfg>;   // άδειες και απαλλαγές στελεχών (Ρυθμίσεις › Μονάδα και έντυπα)· ό,τι λείπει παίρνει την προεπιλογή (shared/cadreBalance.ts)
  checkCols?: { onlyUsed?: boolean; forms?: 'active' | 'all' };   // Έλεγχος υπηρεσιών: «Μόνο όσες έχουν υπηρεσίες τον μήνα» και «Έντυπο: Αυτό που ισχύει / Όλα» για τις στήλες υπηρεσιών (λίστα, πλέγμα, Excel)· ό,τι λείπει = όπως πριν (shared/checkCols.ts)
  fileNames?: FileNames;                 // ονόματα αρχείων: όνομα, διαχωριστικό και μορφή ημερομηνίας (fileNames.ts)
  unit: [string, string, string];        // κεφαλίδα 3 γραμμών
  unitName: string;                      // π.χ. 4ης ΙΛΗΣ
  unitKind?: UnitKind;                   // Ίλη/Επιλαρχία (ΗΚΑΙ, προεπιλογή) ή Λόχος/Τάγμα (ΗΚΑΛ), unit.ts
  place: string;                         // Αυλώνας
  tz?: string;                           // ζώνη ώρας εφαρμογής: κενό = Europe/Athens, 'system' = Windows, αλλιώς όνομα IANA (dates.ts)
  clockFix?: number;                     // διόρθωση ρολογιού σε λεπτά (−720..720), 0 = καμία
  blocks: BlockDef[];                    // ΣΒΕΝ
  blocksSpen: BlockDef[];                // ΣΠΕΝ
  phasesOff?: BasePhase[];               // ΣΒΕΝ/ΣΠΕΝ που έκρυψες από τις λίστες (Michael, 1/12): μένουν ως βάση των δικών σου εντύπων· λείπει = καμία
  phases?: PhaseDef[];                   // δικά σου έντυπα υπηρεσιών (αντίγραφο της ΣΒΕΝ ή της ΣΠΕΝ στην αρχή)
  phase: Phase;                          // ποιο έντυπο υπηρεσιών ισχύει τώρα
  holidays: Record<ISODate, string>;     // αργίες που πρόσθεσες (οι επίσημες βγαίνουν μόνες τους κάθε χρονιά, rules.ts)
  holidaysOff?: ISODate[];               // επίσημες αργίες που αφαίρεσες
  cadre: Record<string, number>;         // στελέχη ανά βαθμό για την ΗΚΑΙ
  signers: { sergeant: string; commander: string };
  hdTpl?: { file: string; name: string };  // δικό σου πρότυπο Word για την Ημερήσια Διαταγή (αρχείο στον φάκελο προτύπων)
  imer?: ImerSettings;                     // Ημερολόγιο κωλυομένων: τίτλος, φύλλα, κωδικοί και «Μετρά ως» (shared/imer.ts)
  sigs?: Partial<Record<SigForm, Sig[]>>;  // υπογραφές ανά έντυπο, από αριστερά προς τα δεξιά (κενό = όπως το έντυπο), sigs.ts
  layout?: Partial<Record<LayoutForm, Layout>>;  // πού μετακίνησες υπογραφές, κεφαλίδα, ημερομηνία πάνω στο χαρτί, layout.ts
  outputDir: string;                     // φάκελος για τα Excel (κενό = προεπιλογή)
  fixed: Partial<Record<string, number>>;   // μόνιμο άτομο ανά θέση (κλειδί θέσης: 'ly', 'dy', 'Θ1α'…): μπαίνει μόνο του κάθε μέρα, εκτός σειράς (Michael, 24/11: κάθε υπηρεσία)
  rev: number;                           // έκδοση ρυθμίσεων, για τις αλλαγές προεπιλογών
  views?: SavedView[];                   // αποθηκευμένες λίστες στο Προσωπικό (π.χ. «Θαλαμάρχες»)
  sources?: Partial<Record<ListKind, SourceBinding>>;   // από ποιο Excel/φύλλο/πίνακα διαβάζει κάθε είδος και πού γράφει
  forms?: Partial<Record<FormKind, FormBinding>>;        // ποιο template και ποιος φάκελος για κάθε έντυπο
  newDirs?: Partial<Record<ListKind, string>>;         // πού φτιάχνονται τα νέα Excel κάθε είδους (κενό = ο γενικός φάκελος)
  // Κωδικοί του αρχείου μιας ΑΛΛΗΣ μονάδας (προφίλ kind 'duties'): φτιάχνονται μόνο για τον υπολογισμό (dutyUnit.ts), δεν αποθηκεύονται ποτέ.
  // unitCodes: codeKey → θέση | «kind:<είδος>» | «abs» (κατάσταση) | «ignore»· διαβάζεται πρώτο και ό,τι δεν υπάρχει εδώ είναι άγνωστο.
  // unitOut: θέση ή «kind:<είδος>» → ο κωδικός που γράφεται στο αρχείο της μονάδας
  unitCodes?: Record<string, string>;
  unitOut?: Record<string, string>;
  dutyCodeAliases?: Record<string, string>;   // έλεγχος υπηρεσιών: άγνωστος κωδικός (codeKey) → θέση, «kind:<είδος>» χωρίς θέση, ή «ignore»
  reqFrom?: ISODate;                     // η πρώτη μέρα που άνοιξε η έκδοση με έγκριση σε όλες τις αιτήσεις: οι παλιότερες αιτήσεις χωρίς απάντηση πήραν old (markOldRequests)
  baselineReviewed?: boolean;            // ο έλεγχος των «προηγούμενων υπηρεσιών» μετά την αναβάθμιση (κωδικοί θέσεων) έγινε
  lists?: UserLists;                     // ό,τι πρόσθεσες ή έκρυψες στις λίστες (βαθμοί, Ο/Σ)· οι βασικές είναι στο ranks.ts
  hkai?: HkaiSettings;                   // ΗΚΑΙ: ενότητες που δεν χρησιμοποιεί η Ίλη, οχήματα, «Προβλέπονται»
  rooms?: RoomSettings;                  // πόσοι θάλαμοι, πόσοι ανά ουλαμό και ποιοι ανήκουν σε κάθε ουλαμό (κενό = 8 και 4)
  brand?: BrandSettings;                 // τίτλος και λογότυπο της εφαρμογής (κενό = «Γραφείο Λοχία»)
  reportTpls?: RepTpl[];                 // Έντυπα: τα πρότυπά σου (αρχεία στον φάκελο «Πρότυπα εντύπων»), shared/reports.ts
  reports?: Report[];                    // Έντυπα: τα έτοιμα έντυπα (πρότυπο, στήλες, ποιοι μπαίνουν, πού βγαίνει)
  unitSpen?: true;                       // το έντυπο υπηρεσιών το έβαλε στη ΣΠΕΝ η μετάβαση στη μονάδα (όχι ο χρήστης)· στην επιστροφή στο κέντρο γυρνά στη ΣΒΕΝ
  mode?: 'centre' | 'unit';              // Λειτουργία: κέντρο εκπαίδευσης (μία ΕΣΣΟ τη φορά, προεπιλογή) ή μονάδα (συνεχής ροή, πολλές ΕΣΣΟ)· λείπει = centre (shared/mode.ts)
  essoMonth?: Partial<Record<'Α' | 'Β' | 'Γ' | 'Δ', number>>;   // Λειτουργία μονάδας: ο μήνας (1–12) που κατατάσσεται κάθε σειρά ΕΣΣΟ, μόνο όσες άλλαξες· λείπει = ESSO_MONTH (mode.ts)
  essos?: Esso;                          // η τωρινή ΕΣΣΟ (Ρυθμίσεις › ΕΣΣΟ, «Νέα ΕΣΣΟ»)· χωρίς αυτήν, η πιο συχνή των ατόμων (esso.ts)
  dutyStart?: string;                    // πότε ξεκινά ο κύκλος των υπηρεσιών (ΩΩ:ΛΛ, κενό = 14:00): η μέρα της υπηρεσίας είναι από τότε ως την ίδια ώρα την επόμενη
  autoOut?: { from: ISODate };                    // «Αυτόματοι εξοδούχοι» (Λειτουργία μονάδας, shared/autoOut.ts): από αυτή τη μέρα, όσοι μπορούν να βγουν και δεν έχουν υπηρεσία είναι εξοδούχοι χωρίς να αποθηκευτεί τίποτα· λείπει = όχι
  outsFmt?: OutsFmt | 'tab4';                     // Excel Εξοδούχων: 'cur' = Τωρινή (προεπιλογή), 'all' = Όλη η δύναμη (το παλιό 'tab4' διαβάζεται ως 'all', isOutsAll)· η τελευταία επιλογή μένει, και το αυτόματο ξαναγράψιμο την ακολουθεί
  outsSig2?: 'same' | 'none' | 'own';             // Εξοδούχοι «Όλη η δύναμη», σελίδα 2 (ΔΥΝΑΜΗ): 'same' = οι ίδιες υπογραφές με τη σελίδα 1 (προεπιλογή), 'none' = καμία, 'own' = δική της λίστα (outsSigs2)
  outsAdik?: Partial<Record<string, AdikGroup>>;  // Εξοδούχοι «Όλη η δύναμη»: σε ποια ομάδα Β της ΔΥΝΑΜΗΣ μπαίνει κάθε κατάσταση Άγνοιας/Λιποταξίας/Αδικαιολόγητης απουσίας (AGN, LIP, ADK, APS)· λείπει = B5 (APS: B6)
  outsSigs2?: Sig[];                              // οι υπογραφές της σελίδας 2 όταν outsSig2 = 'own' (κενό = όπως οι υπογραφές των Εξοδούχων)
  hdLeft?: boolean;                     // true: κεφαλίδα πάνω αριστερά και ημερομηνία πάνω δεξιά (παλιά διάταξη)· κενό = ημερομηνία αριστερά, κεφαλίδα δεξιά (layout.ts swapHeadDate)· η ΗΚΑΙ δεν αλλάζει ποτέ (κεφαλίδα αριστερά)
  heads?: DocHead[];                     // επικεφαλίδες εγγράφων που σχεδίασες (χωρίς την «Όπως σήμερα»), docHead.ts
  headUse?: Partial<Record<SigForm, HeadUse>>;   // ανά έγγραφο: διαθέσιμες επικεφαλίδες + αρχική· λείπει = μόνο η «Όπως σήμερα»
  tplProfiles?: TplProfile[];            // μηχανή προσαρμογής: τι έμαθε η εφαρμογή για το αρχείο-πρότυπο της μονάδας (tplProfile.ts)· λείπει = []
  cellMaps?: CellMap[];                  // χάρτες προτύπων (cellMap.ts): τι μπαίνει σε κάθε κελί ενός εντύπου άλλης μονάδας· λείπει = []
  xl?: Partial<XlLook>;                  // γράμματα και στοίχιση σε ό,τι φτιάχνει η εφαρμογή στο Excel (κενό = Arial 12, κέντρο), xlLook.ts
}
// Τίτλος και λογότυπο (Michael, 17/10): ανάλογα με τον βαθμό όποιου τη χρησιμοποιεί, ή δικά σου.
// rank: βαθμός από τον πίνακα του brand.ts · title: δικός σου τίτλος (κενό = του βαθμού)
// logo: κενό = του βαθμού, ένα από τα σχέδια (brand.ts) ή εικόνα που ανέβασες (data:image/png…)
export interface BrandSettings { rank?: string; title?: string; logo?: string }
// Ενότητες της ΗΚΑΙ που ανοιγοκλείνουν (Michael, 17/10): κλειστή = δεν φαίνεται στην εφαρμογή και δεν γράφεται στο έντυπο
export const HK_SECTIONS: [HkSection, string, string][] = [
  ['veh', 'Κατάσταση οχημάτων', 'Είδος, προβλέπονται, σε κίνηση, προς επισκευή'],
  ['acc', 'Ατυχήματα', 'Ζημιές σε οχήματα και σε άνδρες (αλλιώς μένει το Ø του εντύπου)'],
  ['grd', 'Χορηγούμενες φρουρές', 'Νυκτοφρουρές και 24ωρες από τις υπηρεσίες της μέρας'],
  ['prov', 'Προβλέπονται από τη σύνθεση', 'Ένας αριθμός ανά βαθμό, ίδιος κάθε μέρα'],
  ['lv', 'Άδειες στο «3. Άδειες»: προεπιλογή για νέες μέρες', 'Άδειες που δηλώνεις απευθείας (στρατιωτών και στελεχών), τη μέρα που ξεκινούν. Κάθε μέρα αλλάζει χωριστά από τον διακόπτη πάνω από την προεπισκόπηση· όσες μέρες έχουν βγει στο Excel κρατούν ό,τι είχαν. Οι αιτήσεις που εγκρίθηκαν μένουν μόνο στο «5. Αιτήσεις».']
];
export type HkSection = 'veh' | 'acc' | 'grd' | 'prov' | 'lv';
// Κλειστές αν δεν τις ανοίξεις (hkai.on): οι άδειες στο 3. ΑΔΕΙΕΣ (Michael, 22/10: να μη γράφονται, αλλά να μένει η δυνατότητα)
export const HK_DEFAULT_OFF: HkSection[] = ['lv'];
export interface HkVehicle { type: string; prov?: number; kin?: number; maint?: number; dmg?: number }
// head: η κεφαλίδα της ΗΚΑΙ (2 γραμμές πάνω αριστερά, π.χ. ΚΕΤΘ / 2Η ΕΠΧΙΑ)· κενή = ό,τι έχει το έντυπο
// vehReg: «Από το μητρώο οχημάτων» (προεπιλογή κλειστό): τα κενά της κατάστασης οχημάτων γεμίζουν από το μητρώο (shared/vehicles.ts)· ό,τι γράφεις υπερισχύει
export interface HkaiSettings { off?: HkSection[]; on?: HkSection[]; veh?: HkVehicle; vehReg?: boolean; prov?: Record<string, number>; head?: string[] }
export const hkOn = (st: Settings, k: HkSection) => (HK_DEFAULT_OFF.includes(k) ? (st.hkai?.on || []).includes(k) : !(st.hkai?.off || []).includes(k));
// Ανοίγει ή κλείνει μία ενότητα, στη λίστα που της αντιστοιχεί (off για όσες είναι ανοιχτές από προεπιλογή, on για τις άλλες)
export function hkToggle(h: HkaiSettings, k: HkSection, on: boolean): HkaiSettings {
  const key = HK_DEFAULT_OFF.includes(k) ? 'on' : 'off'; const add = key === 'on' ? on : !on;
  const ls = (h[key] || []).filter(x => x !== k); if (add) ls.push(k);
  return { ...h, [key]: ls };
}
// 3. ΑΔΕΙΕΣ ανά μέρα (Michael, 24/10): ό,τι ορίστηκε για τη μέρα (hkaiManual[d].lv), αλλιώς η προεπιλογή της ενότητας «lv»
export const hkLvOn = (s: Pick<AppState, 'settings' | 'hkaiManual'>, d: ISODate): boolean => s.hkaiManual?.[d]?.lv ?? hkOn(s.settings, 'lv');
// Αποθηκευμένη λίστα: ουλαμός, θάλαμος, φίλτρο κατάστασης και κείμενο αναζήτησης
export interface SavedView { id: string; name: string; unit: string; room: number | null; filter: string; q: string }
export const DEFAULT_SETTINGS: Settings = {
  unit: ['ΚΕΝ ΑΥΛΩΝΑ (ΚΕΤΘ)', '2η ΕΠΧΙΑ Ν/Σ', '4η ΙΛΗ'],
  unitName: '4ης ΙΛΗΣ',
  place: 'Αυλώνας',
  blocks: DEFAULT_BLOCKS,
  blocksSpen: DEFAULT_BLOCKS_SPEN,
  phase: 'sven',
  holidays: {},
  cadre: { 'Επίλαρχοι': 0, 'Ίλαρχοι': 0, 'Ανθυπίλαρχοι-Ανθλγοι': 0, 'Ανθυπασπιστές': 0, 'ΔΕΑ': 0, 'Αρχιλοχίες': 0, 'Επιλοχίες': 0 },
  signers: { sergeant: '', commander: '' },
  outputDir: '',
  fixed: {},
  rev: 8
};
// Αλλαγές προεπιλογών σε ρυθμίσεις που έχουν ήδη αποθηκευτεί
export function migrateSettings(st: Settings): Settings {
  // προφίλ προτύπων (μηχανή προσαρμογής): ό,τι είναι χαλασμένο ή από νεότερη έκδοση φεύγει· χωρίς προφίλ δεν προστίθεται τίποτα
  if (st.tplProfiles) st = { ...st, tplProfiles: sanitizeProfiles(st.tplProfiles) };
  if ((st.rev || 0) < 2) {
    // rev 2: η ΤΑΕ είναι ένοπλη και χωρίς ώρες (λοχίας, 10/10)
    const blocksSpen = (st.blocksSpen || DEFAULT_BLOCKS_SPEN).map(b => (b.id === 'tae' ? { ...b, armed: true, posts: b.posts.map(p => ({ ...p, hrs: '' })) } : b));
    st = { ...st, blocksSpen, fixed: st.fixed || {}, rev: 2 };
  }
  if ((st.rev || 0) < 3) st = withCodes({ ...st, rev: 3 });
  if ((st.rev || 0) < 4) {
    // rev 4: οι επίσημες αργίες βγαίνουν μόνες τους κάθε χρονιά· όσες ήταν γραμμένες (οι παλιές προεπιλογές ως 15/8/2027)
    // φεύγουν από τις «δικές σου», ώστε η αφαίρεσή τους να δουλεύει όπως όλων των επίσημων
    const holidays = Object.fromEntries(Object.entries(st.holidays || {}).filter(([d]) => !greekHolidays(+d.slice(0, 4))[d]));
    st = { ...st, holidays, rev: 4 };
  }
  if ((st.rev || 0) < 5) {
    // rev 5: το «Ι3 ΑΟΠΛΟ» λέγεται «Ι3 ΧΩΡΙΣ ΟΠΛΟ» (Michael, 17/10)· οι γραμμές του πίνακα Σ.Ι. παίρνουν το νέο όνομα
    const cells = st.lists?.si?.cells;
    const old = 'Ι3 ΑΟΠΛΟ', now = 'Ι3 ΧΩΡΙΣ ΟΠΛΟ';
    const ren = (k: string) => (k === old || k.startsWith(old + ' · ') ? now + k.slice(old.length) : k);
    st = { ...st, rev: 5, ...(cells && Object.keys(cells).some(k => ren(k) !== k) ? { lists: { ...st.lists, si: { ...st.lists!.si, cells: Object.fromEntries(Object.entries(cells).map(([k, v]) => [ren(k), { ...(cells[ren(k)] || {}), ...v }])) } } } : {}) };
  }
  // rev 6 (δική της δυνατότητα υπηρεσιών για κάθε δική σου υπηρεσία) θέλει και τα s.caps: γίνεται στο db.ts (capsPerService),
  // μαζί με το rev 7 (κάθε δική σου υπηρεσία μετρά ως δική της, ownKinds), που πρέπει να γίνει μετά από αυτό
  return st;
}
// Κωδικοί θέσεων (rev 3): όσες θέσεις δεν έχουν κωδικό παίρνουν τον προεπιλεγμένο του εντύπου (Θ1α…Θ4β στη ΣΒΕΝ,
// Θ1…Θ4, ΟΠ1…ΟΠ4, Σ3α… στη ΣΠΕΝ, Μ1…Μ5, ΛΥ, ΔΥ, ΤΑΕ)· οι δικές σου υπηρεσίες γράμμα + αριθμό (Υ1, Υ2…), χωρίς να
// πέφτουν πάνω σε κωδικό που υπάρχει ήδη. Πρώτα οι κωδικοί του εντύπου και στα δύο έντυπα, μετά οι δικές σου: αλλιώς
// δική σου υπηρεσία θαλαμοφυλάκων στη ΣΒΕΝ θα έπαιρνε τα Θ1, Θ2 της ΣΠΕΝ και οι θαλαμοφύλακες της ΣΠΕΝ θα γίνονταν Θ3…Θ6
export function withCodes(st: Settings): Settings {
  const owner = new Map<string, string>();   // κλειδί κωδικού → θέση που τον έχει
  for (const b of everyBlock(st)) for (const p of b.posts) if (p.code) owner.set(codeKey(p.code), p.k);
  const free = (c: string, k: string) => { const o = owner.get(codeKey(c)); return o == null || o === k; };
  const fill = (ph: BasePhase, list: BlockDef[] | undefined, own: boolean) => (list || []).map(b => ({ ...b, posts: b.posts.map((p, i) => {
    if (p.code) return p;
    let c = defaultCode(ph, b.id, p.k);
    if (!c || !free(c, p.k)) { if (!own) return p; let n = i + 1; do c = KIND_CODE[b.kind] + n++; while (!free(c, p.k)); }
    owner.set(codeKey(c), p.k);
    return { ...p, code: c };
  }) }));
  const blocks = fill('sven', st.blocks, false), blocksSpen = fill('spen', st.blocksSpen, false);
  const own = (st.phases || []).map(x => ({ ...x, blocks: fill(x.base, x.blocks, false) }));
  return { ...st, blocks: fill('sven', blocks, true), blocksSpen: fill('spen', blocksSpen, true), ...(st.phases ? { phases: own.map(x => ({ ...x, blocks: fill(x.base, x.blocks, true) })) } : {}) };
}
// Ο κωδικός του εντύπου για μια θέση (ΣΒΕΝ/ΣΠΕΝ, υπηρεσία, θέση), όπως στις προεπιλογές
const DEF_CODES = new Map<string, string>();
for (const [ph, list] of [['sven', DEFAULT_BLOCKS], ['spen', DEFAULT_BLOCKS_SPEN]] as const) for (const b of list) for (const p of b.posts) if (p.code) DEF_CODES.set(ph + '|' + b.id + '|' + p.k, p.code);
export const defaultCode = (ph: BasePhase, block: string, k: string) => DEF_CODES.get(ph + '|' + block + '|' + k);
// Κλειδί σύγκρισης κωδικών: κεφαλαία, χωρίς τόνους, λατινικά που μοιάζουν → ελληνικά, χωρίς κενά και παύλες
export const codeKey = (raw: unknown) => normGreek(raw).replace(/[\s\-–—]+/g, '');

export interface AuditEntry {
  id: number;
  at: string;          // ΩΩ:ΛΛ
  day: ISODate;
  text: string;
  files: string[];
  source: 'app' | 'auto' | 'import' | 'excel';
  undoable: boolean;
  undone: boolean;
}

export interface AppState {
  people: Person[];
  gone?: Person[];                       // διαγραμμένοι (kv «gone», shared/personDelete.ts): μόνο ονόματα για τις παλιές υπηρεσίες και ο αριθμός που δεν ξαναδίνεται· κρυφοί παντού αλλού. Στρατιώτης: id = ο αριθμός του· στέλεχος: id = ο αρνητικός αριθμός θέσης του (cid = το id του)
  statuses: Status[];
  guards: Guards;
  caps: Caps;
  rules: Rules;
  settings: Settings;
  printed: Record<ISODate, string>;
  baseline: Record<number, Baseline>;    // υπηρεσίες πριν από την εφαρμογή (χωρίς ημερομηνία)
  dutyHand: Record<string, Record<number, DutyHandRow>>;   // υπηρεσίες του μήνα με το χέρι (kv «dutyHand»): ανά 'ΕΕΕΕ-ΜΜ', ανά άτομο (rules.ts handExtras)
  hkaiManual: Record<ISODate, HkaiManual>;
  cadreList: Cadre[];                    // στελέχη με ονόματα (αν είναι κενό, η ΗΚΑΙ παίρνει τους αριθμούς των Ρυθμίσεων)
  cadreAbs: CadreAbs[];                  // απουσίες στελεχών
  cadreNoDuty?: CadreNoDuty[];           // «Δεν θέλει υπηρεσία» (Πρόγραμμα αδειών): ΟΧΙ κατάσταση, δεν μπαίνει στην ΗΚΑΙ, στη Δύναμη ή στο ΣΤΕΛΕΧΗ.xlsx (kv «cadreNoDuty», shared/cadrePlan.ts)
  cadreDuties?: CadreDuty[];             // υπηρεσίες στελεχών του προγράμματος (kv «cadreDuties», shared/cadreDuty.ts): χωριστά από τις θέσεις των στρατιωτών
  cadreDutyOf?: Record<string, CadreDutyPerson>;   // ανά στέλεχος (cid): ομάδα, όριο, περιορισμοί (kv «cadreDutyOf»), ΟΧΙ στην εγγραφή Cadre ώστε το ΣΤΕΛΕΧΗ.xlsx να μένει ίδιο
  assets?: Asset[];                      // μητρώο οπλισμού και υλικού (kv «assets», shared/assets.ts): τα όπλα των ατόμων που δεν έχουν εγγραφή φαίνονται ως «εικονικές» γραμμές
  assetLog?: AssetEvent[];               // ιστορικό του μητρώου (kv «assetLog»)
  dutyOnce?: Record<ISODate, string[]>;  // «Μετρά για 1» (kv «dutyOnce», shared/dutyOnce.ts): ανά μέρα, όσοι έχουν 2+ υπηρεσίες και η μέρα τους μετρά ΜΙΑ· κλειδί: στρατιώτης String(pid), στέλεχος 'c:' + cadre.id. Χωρίς απάντηση μετρά κάθε υπηρεσία
  cadreGrants?: CadreGrant[];            // έξτρα άδειες, υπόλοιπο από πέρσι και αρχική απαλλαγών ανά στέλεχος (kv «cadreGrants», shared/cadreBalance.ts)
  requests: PersonRequest[];             // αιτήσεις στρατιωτών (ΗΚΑΙ, 5. ΑΙΤΗΣΕΙΣ)
  dutyLog: DutyLog;                      // υπηρεσίες με ημερομηνία αλλά χωρίς θέση (από Excel με σκέτο «Θ», «Μ», «Σ»)
  nightTraining: Record<ISODate, true>;  // μέρες με βραδινή εκπαίδευση: δεν μετράνε στη στέρηση εξόδου
  weaponLog: WeaponMove[];               // έξοδοι και είσοδοι όπλων από τον οπλοβαστό (καρτέλα Οπλισμός)
  dutyFix: DutyFix[];                    // διορθώσεις με το χέρι στις ώρες των ένοπλων υπηρεσιών, με λόγο (kv «dutyFix», shared/armed.ts)
  notes: Note[];                         // σημειώσεις του γραφείου: γενικές ή για στρατιώτη/στέλεχος, με προαιρετική υπενθύμιση (shared/notes.ts)
  dayPlan?: Record<ISODate, DayPlan>;    // αλλαγή ωρών/εκπαίδευσης για μία μέρα, πάνω από την ημέρα εβδομάδας (shared/returns.ts)
  backFix?: BackFix[];                   // διορθώσεις επιστροφής ανά άτομο, με λόγο (kv «backFix», shared/returns.ts)
  outStay?: Record<ISODate, number[]>;   // «Μένει» (kv «outStay», shared/autoOut.ts): ανά μέρα, όσοι θα έβγαιναν αυτόματα έξοδο και έμειναν μέσα
  outNotes?: Record<ISODate, Record<number, string>>;   // παρατήρηση εξοδούχου/παραμένοντα τη μέρα: «ΔΝ (ΙΑΤΡΟΣ ΣΤΕΠ)» (shared/weekend.ts)
  imer?: Record<ISODate, Record<number, string>>;   // κελιά του Ημερολογίου κωλυομένων που γράφτηκαν με το χέρι (shared/imer.ts): μόνο στο ημερολόγιο
  hd?: Record<ISODate, HdDoc>;           // Ημερήσιες Διαταγές που βγήκαν, όπως βγήκαν (shared/hd.ts)
  lastExpire: ISODate | '';               // πότε γράφτηκαν τελευταία στο Ιστορικό όσα έληξαν (για τις μέρες που η εφαρμογή ήταν κλειστή)
}
// Σημείωση (Michael, 24/10: «γράφουμε χαρτάκια και τα ξεχνάμε»). Χωρίς pid και cid είναι γενική. rem: μέρα υπενθύμισης·
// βγαίνει στο «Σήμερα» από εκείνη τη μέρα και μετά, μέχρι να ολοκληρωθεί. done: πότε ολοκληρώθηκε (μένει στις «Ολοκληρωμένες»)
// pids/cids: οι στρατιώτες και τα στελέχη στα οποία δένεται (καθόλου = γενική)· pid/cid: μόνο της πρώτης έκδοσης, μετατρέπονται στη φόρτωση (normNote)
export interface Note { id: string; text: string; at: ISODate; pids?: number[]; cids?: string[]; pid?: number; cid?: string; rem?: ISODate; star?: boolean; done?: ISODate }
// Κίνηση όπλου (Michael, 18/10: «όπως οι εξοδούχοι»): βγαίνει από τον οπλοβαστό με λόγο από τη λίστα «Λόγοι εξόδου όπλου»
// (ΕΚΠ, ΒΟΛΗ…) και ώρα, και μπαίνει με τον λόγο εισαγωγής του (ΛΗΞ ΕΚΠ…) και ώρα. Χωρίς inDay: είναι ακόμα εκτός.
// weapon: ο αριθμός όπλου τη στιγμή της εξόδου. Ώρες ΩΩ:ΛΛ, γράφονται μόνες τους (τώρα) και διορθώνονται.
export interface WeaponMove { id: string; pid: number; weapon: string; reason: string; outDay: ISODate; outTime: string; inDay?: ISODate; inTime?: string; inReason?: string; note?: string }
// Διόρθωση ώρας ένοπλου νούμερου (Michael, 24/10): πάνω στο αυτόματο, για τη γραμμή (μέρα κύκλου, θέση, πρώτο νούμερο). out/in:
// «ΕΕΕΕ-ΜΜ-ΗΗ ΩΩ:ΛΛ» (η ώρα μπορεί να πέφτει την άλλη μέρα)· λείπει = όπως βγαίνει αυτόματα. Χωρίς αντίστοιχο νούμερο, αγνοείται.
export interface DutyFix { id: string; day: ISODate; post: string; n: number; out?: string; in?: string; why: string }
// Υπηρεσία χωρίς θέση: μετρά στα σύνολα, στην ανάπαυση και στις αργίες· όχι στον κανόνα του ίδιου νούμερου
export interface SeatlessDuty { pid: number; kind: DutyKind }
export type DutyLog = Record<ISODate, SeatlessDuty[]>;
// Αίτηση στρατιώτη για την ΗΚΑΙ: «Ο ΣΤΡ … αιτείται {text}.»
// Αίτηση στην ΗΚΑΙ (5. ΑΙΤΗΣΕΙΣ). Αίτηση άδειας (leave): ο Διοικητής την εγκρίνει ή την απορρίπτει· με την έγκριση γίνεται άδεια
// (Status με req = το id της αίτησης). Στην ΗΚΑΙ γράφεται μόνο η αίτηση, μία φορά, όχι και στο 3. ΑΔΕΙΕΣ (Michael, 18/10).
// text: ό,τι αιτείται· στην άδεια η αιτιολόγηση (μπορεί να είναι κενή)
// Ώρες αναχώρησης/επιστροφής προαιρετικές (Michael, 21/10): γράφονται στην αίτηση και περνούν στην άδεια με το «Εγκρίθηκε»
// dest: κατεύθυνση (προαιρετική), περνά στην άδεια με το «Εγκρίθηκε»
// leaveFrom: επίσημη πρώτη μέρα όταν υπάρχει προαναχώρηση (τότε το from/fromTime είναι η προαναχώρηση, όπως στο Status)
export interface LeaveAsk { type: 'LEAVE' | 'HON'; kind?: string; from: ISODate; to: ISODate; fromTime?: string; toTime?: string; dest?: string; leaveFrom?: ISODate }
// Έγκριση σε όλες τις αιτήσεις (1/11): η άλλη αίτηση κρατά μόνο decision και decided. old: παλιά αίτηση χωρίς απάντηση (πριν την έκδοση που έφερε
// την έγκριση σε όλες): φαίνεται «χωρίς απάντηση (παλιά)» και δεν μετρά στα «περιμένουν» (db.ts oldRequests)
export interface PersonRequest { id: string; pid: number; date: ISODate; text: string; leave?: LeaveAsk; decision?: 'ok' | 'no'; decided?: ISODate; sid?: string; old?: boolean }
// Περιμένει απάντηση: χωρίς απόφαση και όχι παλιά (old)
export const isWaiting = (r: Pick<PersonRequest, 'decision' | 'old'>) => !r.decision && !r.old;
// Μία φορά, την πρώτη μέρα που ανοίγει η έκδοση με έγκριση σε όλες τις αιτήσεις (db.ts): οι αιτήσεις που δεν είναι άδεια, χωρίς απόφαση και με
// ημερομηνία πριν από σήμερα παίρνουν old, ώστε να μην ξυπνήσει μια λίστα από παλιές. Οι αιτήσεις άδειας περίμεναν πάντα απάντηση: δεν αλλάζουν.
export function markOldRequests(s: AppState, today: ISODate): AppState | null {
  if (s.settings.reqFrom) return null;
  const requests = s.requests.map(r => (!r.leave && !r.decision && !r.old && r.date < today ? { ...r, old: true } : r));
  return { ...s, requests, settings: { ...s.settings, reqFrom: today } };
}
// Στελέχη (καρτέλα «Στελέχη»): ονόματα, θέση, καταστάσεις της ΗΚΑΙ, που ταΐζουν και την ΗΚΑΙ
// origin: προέλευση (ΕΠΟΠ, ΟΒΑ, ΣΜΥ, ΣΣΕ…) · spec: Ο/Σ · am: αριθμός μητρώου · pos: η σειρά που όρισε ο χρήστης (ιεραρχία· χωρίς pos σε κανέναν, με τη σειρά της ΗΚΑΙ)
// monthMax: ΕΠΟΠ/ΟΒΑ που κάνουν υπηρεσίες (Michael, 21/10): πόσες τον μήνα το πολύ· pid: ο αριθμός του στις θέσεις των
// Υπηρεσιών (αρνητικός, για να μη συμπέσει με στρατιώτη), δίνεται μία φορά και μένει για το ιστορικό (rules.ts cadreSeat)
// Κάθε ενεργό στέλεχος μπαίνει με το χέρι σε οποιαδήποτε θέση (Michael, 26/10): παίρνει το pid τη στιγμή που μπαίνει πρώτη φορά
// στις θέσεις (commands.ts assign), όχι μόνο όσοι έχουν monthMax. weapon/wtype/rack/wpos: όπλο στελέχους, όπως του Person (ένοπλες θέσεις)
export interface Cadre { id: string; rank: string; origin?: string; hk: string; last: string; first: string; spec?: string; am?: string; phone?: string; role?: string; active: boolean; pos?: number; monthMax?: number; pid?: number; weapon?: string; wtype?: string; rack?: string; wpos?: string; eid?: string; iban?: string; amka?: string; afm?: string; religion?: string }
export interface CadreAbs { id: string; cid: string; kind: string; from: ISODate; to: ISODate; note?: string }
// «Δεν θέλει υπηρεσία» (Michael, 17/11, πρόταση λοχία): μέρες που το στέλεχος ζητά να μην μπει σε υπηρεσία. Δεν είναι κατάσταση (CadreAbs):
// φαίνεται μόνο στο Πρόγραμμα αδειών και στην καρτέλα του, και θα το διαβάζει το πρόγραμμα υπηρεσιών στελεχών
export interface CadreNoDuty { id: string; cid: string; from: ISODate; to: ISODate; note?: string }
// Άδειες και απαλλαγές στελεχών (Michael, 17/11, πρόταση λοχία): ετήσιο υπόλοιπο ανά είδος άδειας (LeaveQuota, με δική σου λίστα:
// Κανονική 30, ΑΜΔ 10, Γονική…) και καρτέλα απαλλαγών. Όλα προαιρετικά: χωρίς αυτά ισχύουν οι προεπιλογές του cadreBalance.ts.
// kinds: κωδικοί καταστάσεων στελεχών (ή ονόματα δικών σου) που το καταναλώνουν · all: false = μόνο όσοι έχουν δοσμένες μέρες (π.χ. Γονική)
export interface LeaveQuota { id: string; name: string; perYear: number; kinds: string[]; all: boolean }
export interface CadreLeaveCfg { quotas: LeaveQuota[]; count: 'calendar' | 'working'; apalPerDuty: number; apalHolExtra: number; apalExpire: 'never' | 'year' }
// extra: έξτρα μέρες της χρονιάς · carry: υπόλοιπο από πέρσι · start: αρχικό υπόλοιπο απαλλαγών (quota 'apal') για ό,τι έγινε πριν την εφαρμογή
export interface CadreGrant { id: string; cid: string; year: number; quota: string; days: number; kind: 'extra' | 'carry' | 'start'; note?: string }
// Υπηρεσίες στελεχών (Michael, 17/11, πρόταση λοχία): δικό τους πρόγραμμα μήνα, δίπλα στο «με το χέρι» στις θέσεις των στρατιωτών (και τα δύο
// μετρούν μαζί). Ομάδες και υπηρεσίες είναι δεδομένα που γράφει ο χρήστης (π.χ. ΑΥΔΜ, Πύλη), όχι κώδικας. Όλα προαιρετικά.
// short: ο κωδικός στο κελί · perDay: πόσα άτομα τη μέρα · h24: 24ωρη (μετά ακολουθεί ανάπαυση) · hkCol: στήλη της ΗΚΑΙ ('' = καμία) · days: μέρες εβδομάδας (0 = Κυρ), κενό = κάθε μέρα
export interface CadreService { id: string; name: string; short: string; perDay: number; h24: boolean; hkCol: string; offOnly?: boolean; days?: number[] }
export interface CadreDutyGroup { id: string; name: string; services: CadreService[] }
export interface CadreDutyCfg { groups: CadreDutyGroup[]; limits: { off: { base: number; extra: number }; nco: { base: number; extra: number } }; rest: number; carry: boolean; fairHol: boolean }
// none: ελαφράς, καμία υπηρεσία · only: ελαφράς, μόνο αυτές · no24: όχι 24ωρες (π.χ. μητέρα) · until: ως ποια μέρα (κενό = χωρίς λήξη) · noDow: μέρες εβδομάδας που δεν θέλει (0 = Κυρ)
export interface CadreDutyPerson { group?: string; limit?: number; none?: { until?: ISODate }; only?: { services: string[]; until?: ISODate }; no24?: { until?: ISODate; why?: string }; noDow?: number[] }
// via: η θέση «μόνο για στελέχη» (κλειδί θέσης στις Υπηρεσίες) που είναι δεμένη με αυτή την υπηρεσία: η μία πλευρά γράφει και σβήνει την άλλη (cadreDuty.ts syncLinked)
export interface CadreDuty { id: string; date: ISODate; svc: string; cid: string; auto?: boolean; why?: string; via?: string }
// Καταστάσεις στελέχους = οι στήλες της ΗΚΑΙ (Michael, 17/10: «οι καταστάσεις τους να αφορούν τις καταστάσεις της ΗΚΑΙ»):
// [κωδικός, όνομα, στήλη ΗΚΑΙ]. Πρώτα οι κωλυόμενοι, μετά οι απόντες, όπως στο έντυπο· «Άλλο» μένει μόνο στη λίστα.
// Οι παλιοί κωδικοί (ka, an, eid, nos, fp, ekp, allh, other) κρατούν το ίδιο όνομα, για όσες έχουν ήδη γραφτεί.
export const CADRE_ABS: [string, string, string][] = [
  ['yp', 'Υπηρεσία εντός στρατοπέδου', 'yp'], ['ey', 'Ελεύθερος υπηρεσίας', 'ey'], ['tim', 'Τιμωρημένος', 'tim'], ['os', 'Ο/Σ', 'os'],
  ['mag', 'Μαγειρεία', 'mag'], ['sid', 'Σιδηρουργείο', 'sid'], ['kin', 'Σε κίνηση', 'kin'],
  ['ka', 'Κανονική άδεια', 'ka'], ['amd', 'Άδεια μικρής διάρκειας', 'ka'], ['an', 'Αναρρωτική άδεια', 'an'], ['eid', 'Ειδική άδεια', 'eid'], ['nos', 'Νοσοκομείο', 'nos'], ['prat', 'Πρατήριο', 'prat'],
  ['adik', 'Αγνοούμενος / αδικαιολογήτως', 'adik'], ['fp', 'Φύλλο πορείας', 'fp'], ['fyl', 'Φυλάκιο', 'fyl'], ['apal', 'Απαλλαγή', 'apal'],
  ['ekp', 'Εκπαίδευση', 'ekp'], ['allh', 'Απόσπαση σε άλλη μονάδα', 'allh'], ['other', 'Άλλο (μόνο στη λίστα)', '']
];
// Στήλες κωλυομένων της ΗΚΑΙ που διαλέγει η δήλωση του κωλυόμενου: οι πρώτες επτά του CADRE_ABS (Υπηρεσία, ΕΥ, Τιμ., Ο/Σ, Μαγειρεία…)
export const KOL_COLS: [string, string][] = CADRE_ABS.slice(0, 7).map(([k, l]) => [k, k === 'yp' ? 'Υπηρεσία' : l]);
export const KOL_DEFAULT_COL = 'yp';
// «Καμία στήλη» (Michael, 29/10: η στήλη της ΗΚΑΙ είναι προαιρετική): hkCol '-' = κωλυόμενος στη Δύναμη και στο Σήμερα, όχι σε στήλη κωλυομένων της ΗΚΑΙ.
// Παλιές δηλώσεις (hkCol λείπει) μένουν στην Υπηρεσία όπως πάντα.
export const KOL_NO_COL = '-';
// Η στήλη της ΗΚΑΙ ενός κωλυόμενου (άκυρη ή λείπει: Υπηρεσία· '-' = καμία). Δική σου στήλη κωλυομένων (lists.hkCols, 'kol') δεκτή όσο υπάρχει
type OwnCols = { hkCols?: { key: string; name: string; grp: string; short?: string }[]; stepCol?: string };
const ownKol = (k: string | undefined, lists?: OwnCols | null) => !!k && !!lists?.hkCols?.some(x => x.key === k && x.grp === 'kol' && x.name?.trim());
export const kolColOf = (s: { hkCol?: string }, lists?: OwnCols | null): string => (s.hkCol === KOL_NO_COL ? KOL_NO_COL : KOL_COLS.some(x => x[0] === s.hkCol) || ownKol(s.hkCol, lists) ? s.hkCol! : KOL_DEFAULT_COL);
// Η στήλη της ΗΚΑΙ που μετρά πραγματικά, null όταν δεν μπαίνει σε καμία
export const kolHk = (s: { hkCol?: string }, lists?: OwnCols | null): string | null => { const c = kolColOf(s, lists); return c === KOL_NO_COL ? null : c; };
export const kolColName = (k: string, lists?: OwnCols | null): string => (k === KOL_NO_COL ? 'χωρίς στήλη ΗΚΑΙ' : KOL_COLS.find(x => x[0] === k)?.[1] || lists?.hkCols?.find(x => x.key === k)?.name || k);
// οι στήλες κωλυομένων που διαλέγει η δήλωση: οι βασικές και οι δικές σου
export const kolColsOf = (lists?: OwnCols | null): [string, string][] => [...KOL_COLS, ...(lists?.hkCols || []).filter(x => ownKol(x.key, lists)).map(x => [x.key, x.name] as [string, string])];
// Η στήλη της ΗΚΑΙ για όποιον έχει ΣΤΕΠ (Michael, 29/10: κωλυόμενος αυτόματα, «πουθενά» για τώρα). null = δεν μετρά σε καμία στήλη (μόνο στη Δύναμη
// και στο Σήμερα)· κλειδί των KOL_COLS ('ey', 'yp'…) = μπαίνει σε εκείνη τη στήλη της ΗΚΑΙ ως κωλυόμενος. Μία γραμμή για να αλλάξει.
export const STEP_COL = null as string | null;
// Λ1: «Στήλη ΗΚΑΙ για ΣΤΕΠ» στις Ρυθμίσεις (lists.stepCol): κλειδί στήλης κωλυομένων (βασικής ή δικής σου)· λείπει ή άκυρο (π.χ. σβήστηκε η στήλη) = dflt (τώρα πουθενά)
export const stepColOf = (lists?: OwnCols | null, dflt: string | null = STEP_COL): string | null => {
  const c = lists?.stepCol; return c && kolColsOf(lists).some(x => x[0] === c) ? c : dflt;
};
// Προηγούμενες υπηρεσίες ανά είδος (+ πόσες σε ΣΚ/αργία), γραμμένες με το χέρι
export type Baseline = Partial<Record<DutyKind, number>> & { hol?: number };
// Υπηρεσίες ενός μήνα γραμμένες με το χέρι (Michael, 27/11): n = το ΣΥΝΟΛΟ του μήνα ανά κλειδί δικαιοσύνης (fairKey: είδος ή 'b:' + id δικής σου υπηρεσίας),
// hol = πόσες από αυτές σε ΣΚ/αργία, on = η μέρα της αποθήκευσης (ό,τι έχει ήδη η εφαρμογή ως τότε δεν προστίθεται ξανά)
export interface DutyHandRow { on: ISODate; n: Record<string, number>; hol?: number }
// Ό,τι στην ΗΚΑΙ δεν βγαίνει από την εφαρμογή: αριθμοί ανά βαθμό και στήλη, και κείμενα της πίσω σελίδας
// lv: 3. ΑΔΕΙΕΣ ναι/όχι για τη μέρα (λείπει = η προεπιλογή των Ενοτήτων)· μπαίνει με τον διακόπτη της μέρας ή όταν βγαίνει το Excel
export interface HkaiManual { cells: Record<string, Record<string, number>>; text: Record<string, string>; lv?: boolean }

export const emptyState = (): AppState => ({
  people: [], statuses: [], guards: {}, caps: {}, rules: { ...DEFAULT_RULES }, settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)), printed: {}, baseline: {}, dutyHand: {}, hkaiManual: {}, cadreList: [], cadreAbs: [], requests: [], notes: [], dutyLog: {}, nightTraining: {}, weaponLog: [], dutyFix: [], dayPlan: {}, backFix: [], outNotes: {}, imer: {}, hd: {}, lastExpire: ''
});
