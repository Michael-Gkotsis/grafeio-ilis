// Καθαρές συναρτήσεις κανόνων: ίδιες στο main process και στο UI (09 §2, shared/rules)
import { HK } from './unit';
import { isUnit, leavingBlock, notYet } from './mode';
import { collator, upper } from './text';
import { addDays, daysBetween, dm, dmy, dow, greekHolidays, isWeekend, parseD, weekday, DOW_FULL, type ISODate } from './dates';
import { apsMove, cadreAbsOf, guessHk, hkClaimOf, hkOfRank, hkRowList, hkRowsOf, HK_COL_KEY, absKeysOf, hkColsOf, isAbsCol, isKolCol, kolKeysOf, isAway, svcAbsent, svcColOf, svcDefault, isEpopOrigin, LEAVE_AWAY_NO_COL, LEAVE_NO_COL, leaveCol, typeHkOf, leaveMode, leaveNameKey, live, medNote, medNoteXl, medWarns, notesOf, noDutyOf, originRow, statusLbl, type UserLists } from './ranks';
import { siAllows, siIsUnarmed, siOf } from './si';
import { STAT_ROWS, statDefault, statIsUnarmed, statNoOut, statOn, type StatCell } from './stat';
import { backBy, hasTimes, mins } from './hours';
import { onceDays, onceKeyOfCadre, onceKeyOfPid } from './dutyOnce';
import { dayTimes, leaveOut, outHeld } from './returns';   // κυκλική εξάρτηση: καλείται μέσα σε συναρτήσεις (returns.ts)
import {
  ADIK_APS_TYPES, TYPES, TYPE_KEYS, RECORD_CATS, DEFAULT_NUM_ROTS, DEFAULT_STRICT_ORDER, STEP_COL, stepColOf, kolColName, kolColOf, kolColsOf, kolHk, coversDay, CAP_KINDS, CAP_ACC, buildPosts, blocksOf, everyBlock, phaseBlocks, blockOn, rootOf, withBlocks, dutyStartOf, DEFAULT_BLOCKS, DEFAULT_BLOCKS_SPEN, postTxt, shortName, noteNamesakes,
  KIND_NAME, type AppState, type CapKey, type Caps, type Phase, type Baseline, type DutyHandRow, type Cadre, type CadreAbs, type CadreDuty, type DutyLog, type Person, type PersonRequest, type Post, type Skip, type Status, type TypeKey, type DutyKind, type Guards, type Settings, type Rules, type BlockDef, type StayDef
} from './domain';

// --------------------------- ευρετήρια (cache ανά αντικείμενο) ---------------------------
const peopleIdx = new WeakMap<Person[], Map<number, Person>>();
export function personMap(people: Person[]): Map<number, Person> {
  noteNamesakes(people);   // συνονόματοι για fullName/shortName (domain.ts)
  let m = peopleIdx.get(people);
  if (!m) { m = new Map(people.map(p => [p.id, p])); peopleIdx.set(people, m); }
  return m;
}
export const activePeople = (s: AppState) => s.people.filter(p => p.active);
// όσοι είναι σε δύναμη τη μέρα d: οι ενεργοί χωρίς όσους έχουν ημερομηνία εισαγωγής μετά τη d (Michael, 4/12). Για κάθε αριθμό ή λίστα ΜΙΑΣ μέρας
export const strengthOn = (s: AppState, d: ISODate) => s.people.filter(p => p.active && !notYet(p, d));
// ΕΠΟΠ και ΟΒΑ στρατιώτες (Michael, 21/10): μετρούν σαν στελέχη (καταστάσεις, απαλλαγή με το χέρι) αλλά κάνουν
// ορισμένες υπηρεσίες τον μήνα (όριο monthMax), μόνο με το χέρι, ποτέ από την αυτόματη συμπλήρωση. Συνήθως είναι στα
// Στελέχη: όποιο στέλεχος έχει όριο παίρνει αριθμό θέσης (Cadre.pid, αρνητικός) και μπαίνει στις θέσεις σαν άτομο (cadreSeat).
// Αν κάποιος ΕΠΟΠ είναι στο Δυναμολόγιο (από το Excel): όποιος έχει προέλευση ΕΠΟΠ ή ΟΒΑ (ή, από παλιά, ΕΠΟΠ/ΟΒΑ μέσα
// στον βαθμό), ή δικό σου βαθμό που στην ΗΚΑΙ μπαίνει στη γραμμή «ΕΠΟΠ/ΟΒΑ Στρατιώτης», ισχύουν τα ίδια.
export const EPOP_ROWS = ['ΕΠΟΠ Στρατιώτης', 'ΟΒΑ Στρατιώτης'];
export const isEpop = (p: Pick<Person, 'rank' | 'origin'>, lists?: UserLists) => isEpopOrigin(p.origin) || /(^|[^Α-Ω])(ΕΠΟΠ|ΟΒΑ)([^Α-Ω]|$)/.test((p.rank || '').toUpperCase().replace(/\./g, '')) || EPOP_ROWS.includes(hkRankOf(p.rank || '', lists, p.origin));
// Όσοι μπαίνουν στην αυτόματη συμπλήρωση και στη σειρά δικαιοσύνης: όλοι σε δύναμη εκτός από ΕΠΟΠ/ΟΒΑ
const poolIdx = new WeakMap<Person[], { lists?: UserLists; out: Person[] }>();
export function dutyPool(s: AppState): Person[] {
  const c = poolIdx.get(s.people); if (c && c.lists === s.settings.lists) return c.out;
  const out = s.people.filter(p => p.active && !isEpop(p, s.settings.lists)); poolIdx.set(s.people, { lists: s.settings.lists, out });
  return out;
}
// Κάθε ενεργό στέλεχος μπαίνει σε οποιαδήποτε θέση, μόνο με το χέρι (Michael, 26/10)· αν δεν έχει ακόμα pid, παίρνει προσωρινό αριθμό
// PROV - θέση στη λίστα στελεχών (μόνο για την επιλογή· το assign δίνει το πραγματικό pid, αρνητικό και μοναδικό, και μένει για πάντα)
export const PROV = -1e6;
export const cadreSeat = (c: Cadre, id: number = c.pid!): Person => ({
  id, cid: c.id, rank: c.rank, ...(c.origin ? { origin: c.origin } : {}), spec: c.spec || '', last: c.last, first: c.first, father: '', asm: c.am || '', phone: c.phone || '',
  room: null, si: '', post: null, role: c.role || null, essos: '', attached: false, active: c.active, notes: '', ...(c.monthMax ? { monthMax: c.monthMax } : {}),
  ...(c.weapon ? { weapon: c.weapon } : {}), ...(c.wtype ? { wtype: c.wtype } : {}), ...(c.rack ? { rack: c.rack } : {}), ...(c.wpos ? { wpos: c.wpos } : {})
});
// το στέλεχος ενός αριθμού θέσης: πραγματικού (pid) ή προσωρινού (PROV)
export const cadreOf = (s: Pick<AppState, 'cadreList'>, pid: number): Cadre | undefined => (pid <= PROV ? (s.cadreList || [])[PROV - pid] : pid < 0 ? (s.cadreList || []).find(c => c.pid === pid) : undefined);
// ο επόμενος ελεύθερος αριθμός θέσης στελέχους (αρνητικός, δεν ξαναδίνεται ποτέ)
// gone: και των διαγραμμένων στελεχών (personDelete.ts), για να μη ξαναδοθεί ο αριθμός τους
export const nextCadrePid = (cl: Cadre[], gone?: Person[]): number => Math.min(0, ...cl.map(y => y.pid ?? 0), ...(gone || []).map(y => y.id)) - 1;
const seatsIdx = new WeakMap<Cadre[], Person[]>();
// τα στελέχη που έχουν (ή είχαν) θέσεις, σαν άτομα: και όσα είναι εκτός δύναμης, για το ιστορικό
export function cadreSeats(s: Pick<AppState, 'cadreList'>): Person[] {
  const cl = s.cadreList || []; let v = seatsIdx.get(cl);
  if (!v) { v = cl.filter(c => c.pid != null).map(c => cadreSeat(c)); seatsIdx.set(cl, v); }
  return v;
}
// όσοι διαλέγονται για θέση: οι στρατιώτες και τα στελέχη με υπηρεσίες (σε δύναμη, με όριο)· και στον Έλεγχο υπηρεσιών
const seatPplIdx = new WeakMap<Person[], { cl: Cadre[]; v: Person[] }>();
export function seatPeople(s: Pick<AppState, 'people' | 'cadreList'>): Person[] {
  const cl = s.cadreList || []; const c = seatPplIdx.get(s.people); if (c && c.cl === cl) return c.v;
  const extra = cadreSeats(s).filter(p => p.active && p.monthMax); const v = extra.length ? [...s.people, ...extra] : s.people;
  seatPplIdx.set(s.people, { cl, v });
  return v;
}
// όσοι διαλέγονται με το χέρι για θέση (Θέσεις, «Αλλαγή…», ΦΡΟΥΡΑ): οι στρατιώτες και ΟΛΑ τα ενεργά στελέχη, με προσωρινό αριθμό όσα δεν έχουν ακόμα
const pickIdx = new WeakMap<Person[], { cl: Cadre[]; v: Person[] }>();
export function pickPeople(s: Pick<AppState, 'people' | 'cadreList'>): Person[] {
  const cl = s.cadreList || []; const c = pickIdx.get(s.people); if (c && c.cl === cl) return c.v;
  const extra = cl.flatMap((x, i) => (x.active ? [cadreSeat(x, x.pid ?? PROV - i)] : [])); const v = extra.length ? [...s.people, ...extra] : s.people;
  pickIdx.set(s.people, { cl, v });
  return v;
}
// ποιος είναι σε μια θέση: στρατιώτης ή στέλεχος (αρνητικός αριθμός)· και οι διαγραμμένοι (gone), για τα ονόματα στις παλιές υπηρεσίες
const seatMapIdx = new WeakMap<Person[], { cl: Cadre[]; gone: Person[] | undefined; m: Map<number, Person> }>();
export function seatMap(s: Pick<AppState, 'people' | 'cadreList'> & { gone?: Person[] }): Map<number, Person> {
  const pm = personMap(s.people); const cl = s.cadreList || []; const gone = s.gone?.length ? s.gone : undefined;
  if (!gone && !cl.some(c => c.pid != null)) return pm;
  const c = seatMapIdx.get(s.people); if (c && c.cl === cl && c.gone === gone) return c.m;
  const m = new Map(pm); for (const p of cadreSeats(s)) m.set(p.id, p);
  for (const p of gone || []) if (!m.has(p.id)) m.set(p.id, p);
  seatMapIdx.set(s.people, { cl, gone, m });
  return m;
}
// μία φορά ανά άτομο και λίστες (η αυτόματη το ρωτά για κάθε άτομο σε κάθε θέση, και το isEpop διαβάζει βαθμό και λίστες· έλεγχος 25/11)
const limCache = new WeakMap<Person, { lists: UserLists | undefined; v: boolean }>();
const limited = (p: Person, lists?: UserLists) => {
  const c = limCache.get(p); if (c && c.lists === lists) return c.v;
  const v = !!p.cid || isEpop(p, lists); limCache.set(p, { lists, v }); return v;
};
// Υπηρεσίες του μήνα της μέρας (χωρίς την ίδια τη μέρα): όσες μέρες έχει υπηρεσία, από το ημερολόγιο και από το Excel.
// withDay: και η ίδια η μέρα (καρτέλα: «σήμερα» μετρά κι αυτή· στην επιλογή και στο όριο η μέρα που διαλέγεις δεν μετρά)
export function monthDuties(s: AppState, date: ISODate, pid: number, idx?: Map<number, Set<ISODate>>, withDay = false): number {
  const ds = (idx || dutyIndexOf(s)).get(pid);
  const ym = date.slice(0, 7); let n = 0;
  if (ds) for (const d of ds) if ((withDay || d !== date) && d.slice(0, 7) === ym) n++;
  // κάθε υπηρεσία μετρά (Michael, 26/11): όποια μέρα έχει 2, μετρά 2· το «μετρά για 1» (state.dutyOnce) την κάνει 1 παρακάτω
  const multi = ds ? multiIndex(s.guards, s.dutyLog || NO_LOG).get(pid) : undefined;
  if (multi) for (const [d, k] of multi) if ((withDay || d !== date) && d.slice(0, 7) === ym) n += k - 1;
  // στέλεχος: μετρούν μαζί και οι υπηρεσίες του προγράμματος στελεχών (Michael, 17/11: «μετρούν μαζί»), όπως στο cadreDuty.ts monthCount
  const c = pid < 0 ? cadreOf(s, pid) : undefined;
  if (c && s.cadreDuties) for (const x of s.cadreDuties) if (x.cid === c.id && !x.via && (withDay || x.date !== date) && x.date.slice(0, 7) === ym) n++;
  if (s.dutyOnce) {
    const who = c ? onceKeyOfCadre(c.id) : pid > 0 ? onceKeyOfPid(pid) : null;
    if (who) for (const d of onceDays(s.dutyOnce, who)) {
      if (d.slice(0, 7) !== ym || (!withDay && d === date)) continue;
      // οι υπηρεσίες εκείνης της μέρας (θέσεις και πρόγραμμα στελεχών): αν είναι 2+, μετρά 1
      let k = ds?.has(d) ? multi?.get(d) || 1 : 0;
      if (c && s.cadreDuties) for (const x of s.cadreDuties) if (x.cid === c.id && !x.via && x.date === d) k++;
      if (k > 1) n -= k - 1;
    }
  }
  return n + handMonth(s, ym, pid);   // υπηρεσίες του μήνα με το χέρι (χωρίς ημερομηνία)
}
// Το όριο του μήνα ενός στελέχους σε θέση στρατιωτών (Michael, 24/11): ΕΝΑ όριο από τα δύο που υπήρχαν χωριστά. Πρώτα το δικό του
// «υπηρεσίες τον μήνα» (Cadre.monthMax, χωρίς έξτρα), μετά το προσωπικό όριο του προγράμματος στελεχών (cadreDutyOf.limit, με το έξτρα της
// κατηγορίας), τέλος η βάση της κατηγορίας (αξιωματικοί/υπαξιωματικοί, με έξτρα). Το έξτρα (+1) μετρά «αν χρειαστεί» όπως στο πρόγραμμα
// στελεχών: το όριο που ζητά επιβεβαίωση είναι η βάση. Εδώ και όχι στο cadreDuty.ts (εξαρτάται από το rules.ts): οι προεπιλογές 3+1 / 4+1 και ο
// έλεγχος τιμής είναι ίδια με το dutyCfgOf (test/duty-limit.test.ts τα συγκρίνει).
export interface SeatLimit { base: number; extra: number; src: 'monthMax' | 'own' | 'cat' }
const cfgNum = (v: unknown, d: number) => (typeof v === 'number' && isFinite(v) && v >= 0 ? v : d);
export function cadreSeatLimit(s: Pick<AppState, 'settings' | 'cadreDutyOf'>, c: Cadre): SeatLimit {
  const cat = hkRowsOf(s.settings.lists).off.includes(c.hk) ? 'off' : 'nco';
  const raw = s.settings.cadreDuty?.limits?.[cat]; const extra = cfgNum(raw?.extra, 1);
  if (c.monthMax) return { base: c.monthMax, extra: 0, src: 'monthMax' };
  const own = s.cadreDutyOf?.[c.id]?.limit;
  if (typeof own === 'number' && isFinite(own) && own >= 0) return { base: Math.floor(own), extra, src: 'own' };
  return { base: cfgNum(raw?.base, cat === 'off' ? 3 : 4), extra, src: 'cat' };
}
const seatLimitTxt = (l: SeatLimit) => l.base + (l.extra ? '+' + l.extra : '');
// Το όριο του μήνα: «έφτασε το όριο» αν με αυτή τη μέρα το ξεπερνά (ζητά επιβεβαίωση, όπως όλοι οι κανόνες)
export function monthBlock(s: AppState, date: ISODate, pid: number, idx?: Map<number, Set<ISODate>>): string | null {
  const c = pid < 0 ? cadreOf(s, pid) : undefined;
  if (c) {
    if (!c.active) return 'Στέλεχος εκτός δύναμης';
    // στέλεχος με κατάσταση εκείνη τη μέρα (άδεια, απαλλαγή, ΕΥ…): μόνο η «Υπηρεσία εντός στρατοπέδου» τον αφήνει
    const a = cadreAbsOn(s, c.id, date); const k = a && cadreAbsOf(a.kind, s.settings.lists);
    if (k && k[2] && k[2] !== 'yp') return 'Στέλεχος: ' + k[1] + ' ' + dm(a!.from) + (a!.to !== a!.from ? '–' + dm(a!.to) : '');
    const l = cadreSeatLimit(s, c); const n = monthDuties(s, date, pid, idx);
    return n >= l.base ? 'Έφτασε το όριο του μήνα: ' + n + ' από ' + seatLimitTxt(l) + ' υπηρεσίες' : null;
  }
  const p = personMap(s.people).get(pid);
  const max = p?.monthMax;
  if (!p || !max || !limited(p, s.settings.lists)) return null;
  const n = monthDuties(s, date, pid, idx);
  return n >= max ? 'Έφτασε το όριο του μήνα: ' + n + ' από ' + max + ' υπηρεσίες' : null;
}
// «2 από 4 τον μήνα» για την επιλογή ατόμου και την καρτέλα (withDay: η καρτέλα μετρά και τη σημερινή υπηρεσία, Michael 3/11)
export function monthTxt(s: AppState, date: ISODate, p: Person, withDay = false): string {
  if (!limited(p, s.settings.lists)) return '';
  const n = monthDuties(s, date, p.id, undefined, withDay);
  return p.monthMax ? n + ' από ' + p.monthMax + ' τον μήνα' : n + ' τον μήνα';
}

// --------------------------- Όριο υπηρεσιών στρατιώτη (Michael, 24/11) ---------------------------
// «Όριο 19 υπηρεσίες κάποιος και μετά να συμπληρώνει τους υπόλοιπους μέχρι να έρθουν even. Και προειδοποίηση όταν ξεπερνάει το όριο.»
// Όριο από τους κανόνες (Rules.dutyMax) ή δικό του (Person.dutyMax, υπερισχύει)· περίοδος Rules.dutyMaxPer: 'all' (όλες οι υπηρεσίες που ξέρει η
// εφαρμογή, όπως «Όλοι οι μήνες» στον Έλεγχο υπηρεσιών: ημερολόγιο, Excel, προηγούμενες) ή 'month' (ο μήνας της μέρας). Μετράει εκτός από την
// ίδια τη μέρα. Η αυτόματη συμπλήρωση δεν παίρνει όποιον το έφτασε όσο υπάρχει άλλος· με το χέρι ζητά επιβεβαίωση (ruleBlock), ποτέ μπλοκάρισμα.
export interface DutyLimit { max: number; per: 'all' | 'month'; own: boolean }
const posInt = (v: unknown): number => { const n = Math.floor(Number(v)); return n > 0 && isFinite(n) ? n : 0; };
export function dutyLimitOf(rules: Pick<Rules, 'dutyMax' | 'dutyMaxPer'>, p: Pick<Person, 'dutyMax'> | undefined): DutyLimit | null {
  const own = posInt(p?.dutyMax); const max = own || posInt(rules.dutyMax);
  return max ? { max, per: rules.dutyMaxPer === 'month' ? 'month' : 'all', own: !!own } : null;
}
// πόσες υπηρεσίες έχει στην περίοδο του ορίου (withDay: μετρά και η ίδια η μέρα)
export function dutyCount(s: AppState, date: ISODate, pid: number, per: 'all' | 'month', idx?: Map<number, Set<ISODate>>, withDay = false): number {
  if (per === 'month') return monthDuties(s, date, pid, idx, withDay);
  const st = statOf(s, pid); let n = st.total;
  if (!withDay) {
    let k = 0;
    for (let i = st.log.length - 1; i >= 0 && st.log[i].d >= date; i--) if (st.log[i].d === date) { n--; k++; }
    if (k > 1 && st.once?.includes(date)) n += k - 1;   // η μέρα μετρούσε 1 στο σύνολο: βγαίνει μόνο αυτό το 1
  }
  return n;
}
// η αυτόματη συμπλήρωση μιας μέρας κρατά τους μετρητές όλης της δύναμης μία φορά (ίδια μέρα, ίδιο αποτέλεσμα)
let limitGate: { date: ISODate; n: Map<number, number> } | null = null;
let limitOff = false;   // στη συμπλήρωση «πάνω από το όριο» το όριο δεν ισχύει (fillOverLimit)
function limitBlock(s: AppState, date: ISODate, pid: number, idx?: Map<number, Set<ISODate>>): string | null {
  if (pid <= 0 || limitOff) return null;
  // πρώτα αν υπάρχει όριο (φτηνό), μετά αν είναι ΕΠΟΠ/στέλεχος (ακριβό): χωρίς όριο η αυτόματη δεν πληρώνει το δεύτερο (έλεγχος 25/11)
  const p = personMap(s.people).get(pid); if (!p) return null;
  const lim = dutyLimitOf(s.rules, p); if (!lim || limited(p, s.settings.lists)) return null;
  const n = (limitGate?.date === date ? limitGate.n.get(pid) : undefined) ?? dutyCount(s, date, pid, lim.per, idx);
  return n >= lim.max ? 'Πάνω από το όριο: θα είναι η ' + (n + 1) + 'ή υπηρεσία του (όριο ' + lim.max + ')' : null;
}
const limitsOn = (s: Pick<AppState, 'rules' | 'people'>) => !!posInt(s.rules.dutyMax) || s.people.some(p => posInt(p.dutyMax));
// «18 από 19» για τον Έλεγχο υπηρεσιών και την καρτέλα (στρατιώτης: όριο υπηρεσιών· στέλεχος: το όριο του μήνα για θέσεις). over: πάνω από το όριο
export interface LimitInfo { n: number; txt: string; limit: string; per: 'all' | 'month'; over: boolean; own: boolean }
export function dutyLimitInfo(s: AppState, date: ISODate, p: Person, withDay = true): LimitInfo | null {
  if (p.cid) {
    const c = cadreOf(s, p.id); if (!c) return null;
    const l = cadreSeatLimit(s, c); const n = monthDuties(s, date, p.id, undefined, withDay);
    return { n, limit: seatLimitTxt(l), txt: n + ' από ' + seatLimitTxt(l), per: 'month', over: n > l.base, own: l.src !== 'cat' };
  }
  if (limited(p, s.settings.lists)) return null;
  const lim = dutyLimitOf(s.rules, p); if (!lim) return null;
  const n = dutyCount(s, date, p.id, lim.per, undefined, withDay);
  return { n, limit: String(lim.max), txt: n + ' από ' + lim.max, per: lim.per, over: n > lim.max, own: lim.own };
}

// Θέσεις του εντύπου που ισχύει τώρα (ΣΒΕΝ, ΣΠΕΝ ή δικό σου), χωρίς όσες έχουν αφαιρεθεί
const postsIdx = new WeakMap<Settings['blocks'], { start: string; p: Post[] }>();
export function postsOf(settings: Settings): Post[] {
  const blocks = blocksOf(settings) || settings.blocks; const start = dutyStartOf(settings);
  let c = postsIdx.get(blocks);
  if (!c || c.start !== start) { c = { start, p: buildPosts(blocks.filter(b => !b.hidden), start).filter(x => !x.hidden) }; postsIdx.set(blocks, c); }
  return c.p;
}
// Θέσεις μιας μέρας (Michael, 1/12): όσες υπηρεσίες ισχύουν εκείνη τη μέρα (BlockDef.from/to). Χωρίς ημερομηνίες σε καμία υπηρεσία είναι ακριβώς η postsOf
// (ίδιος πίνακας, χωρίς κόστος): στην αυτόματη συμπλήρωση μήνα καλείται μία φορά ανά μέρα. Ό,τι δεν έχει μέρα μένει στην postsOf.
const datedIdx = new WeakMap<Settings['blocks'], boolean>();
const postsDayIdx = new WeakMap<Post[], Map<string, Post[]>>();
export function postsOn(settings: Settings, day: ISODate): Post[] {
  const all = postsOf(settings); const blocks = blocksOf(settings) || settings.blocks;
  let dated = datedIdx.get(blocks); if (dated === undefined) { dated = blocks.some(b => b.from || b.to); datedIdx.set(blocks, dated); }
  if (!dated) return all;
  const off = blocks.filter(b => !blockOn(b, day)).map(b => b.id).join(',');
  if (!off) return all;
  let m = postsDayIdx.get(all); if (!m) { m = new Map(); postsDayIdx.set(all, m); }
  let p = m.get(off); if (!p) { const gone = new Set(off.split(',')); p = all.filter(x => !gone.has(x.block)); m.set(off, p); }
  return p;
}
// Η κατάσταση όπως τη βλέπει το έντυπο μιας μέρας (ΦΡΟΥΡΑ): υπηρεσία εκτός ημερομηνιών = ανενεργή (δεν μπαίνει στο έντυπο)· η έκδοση που ισχύει
// (BlockDef.of) παίρνει τη θέση της αρχικής με τα κλειδιά θέσεων της αρχικής, ώστε να πέφτει στα κουτιά του template, και οι υπηρεσίες της μέρας μεταφέρονται στα ίδια κλειδιά.
// Χωρίς ημερομηνίες επιστρέφει την ίδια κατάσταση (τίποτα δεν αλλάζει).
export function stateOn(s: AppState, phase: Phase, day: ISODate): AppState {
  const list = blocksOf(s.settings, phase) || [];
  if (!list.some(b => b.from || b.to)) return s;
  const guards = { ...(s.guards[day] || {}) }; let moved = false;
  const out = list.filter(b => !b.of).map(b => {
    if (b.gone) return b;
    const act = list.find(x => (x.of || x.id) === b.id && blockOn(x, day));
    if (act === b) return b;
    if (!act) { const { keep: _k, ...r } = b; return { ...r, hidden: true }; }
    for (let i = 0; i < act.posts.length && i < b.posts.length; i++) { const k = act.posts[i].k; if (guards[k] != null) { guards[b.posts[i].k] = guards[k]; delete guards[k]; moved = true; } }
    const { of: _o, ...r } = act;
    return { ...r, id: b.id, posts: act.posts.map((p, i) => (b.posts[i] ? { ...p, k: b.posts[i].k } : p)) } as BlockDef;
  });
  return { ...s, settings: withBlocks(s.settings, phase, out), guards: moved ? { ...s.guards, [day]: guards } : s.guards };
}
// Όλες οι θέσεις που έχουν υπάρξει (όλων των εντύπων, και όσες αφαιρέθηκαν): για το ιστορικό και τον έλεγχο υπηρεσιών
const allIdx = new WeakMap<Settings, Post[]>();
export function allPosts(settings: Settings): Post[] {
  let p = allIdx.get(settings);
  if (!p) {
    const seen = new Set<string>(); p = [];
    for (const x of [...postsOf(settings), ...buildPosts(everyBlock(settings), dutyStartOf(settings))]) if (!seen.has(x.k)) { seen.add(x.k); p.push(x); }
    allIdx.set(settings, p);
  }
  return p;
}
// θέση από το κλειδί της: με ευρετήριο, γιατί καλείται για κάθε υπηρεσία του ημερολογίου (σύνολα, «Γιατί αυτός;»)
const postKeyIdx = new WeakMap<Settings, Map<string, Post>>();
export const postBy = (s: AppState, k: string): Post | undefined => {
  let m = postKeyIdx.get(s.settings);
  if (!m) { m = new Map(allPosts(s.settings).map(p => [p.k, p])); postKeyIdx.set(s.settings, m); }
  return m.get(k);
};
// Υπηρεσίες μόνο για στελέχη (Michael, 24/11): οι θέσεις των υπηρεσιών με BlockDef.who = 'cadre', του εντύπου που ισχύει. Γεμίζουν μόνο με στελέχη της ομάδας
// τους (cadreDuty.ts), ποτέ με την αυτόματη συμπλήρωση στρατιωτών· αποθηκεύονται όπως οι θέσεις που διαλέγεις με το χέρι (αρνητικός αριθμός θέσης στο guards)
export interface CadreOnly { group: string; as?: string; label: string }
const coIdx = new WeakMap<Settings, Map<string, CadreOnly>>();
const NO_CO = new Map<string, CadreOnly>();
export function cadreOnlyOf(st: Settings): Map<string, CadreOnly> {
  let m = coIdx.get(st); if (m) return m;
  const bl = blocksOf(st) || [];
  if (!bl.some(b => b.who === 'cadre' && !b.hidden)) m = NO_CO;
  else { m = new Map(); for (const p of postsOf(st)) { const b = bl.find(x => x.id === p.block); if (b?.who === 'cadre') m.set(p.k, { group: b.cadreGroup || '', ...(b.cadreAs ? { as: b.cadreAs } : {}), label: p.label }); } }
  coIdx.set(st, m); return m;
}
// Για το ιστορικό (έλεγχος 25/11): και οι θέσεις «Μόνο στελέχη» που δεν γεμίζουν σήμερα, δηλαδή ανενεργές ή άλλου εντύπου (ΣΒΕΝ ↔ ΣΠΕΝ).
// Οι υπηρεσίες που έγιναν σε αυτές μένουν ως η υπηρεσία του προγράμματος στελεχών (π.χ. ΑΥΔΜ). Πρώτα του εντύπου που ισχύει· κλειδί που είναι
// σήμερα θέση στρατιωτών δεν μπαίνει. Μόνο για την αντιστοίχιση θέσης ↔ προγράμματος (cadreDuty.ts linkedSvc), όχι για τη συμπλήρωση.
const coAllIdx = new WeakMap<Settings, Map<string, CadreOnly>>();
export function cadreOnlyAll(st: Settings): Map<string, CadreOnly> {
  let m = coAllIdx.get(st); if (m) return m;
  const all = everyBlock(st).filter(b => b.who === 'cadre');
  if (!all.length) m = NO_CO;
  else {
    m = new Map(cadreOnlyOf(st)); const live = new Set(postsOf(st).map(p => p.k));
    for (const b of all) for (const p of b.posts) if (!m.has(p.k) && !live.has(p.k)) m.set(p.k, { group: b.cadreGroup || '', ...(b.cadreAs ? { as: b.cadreAs } : {}), label: p.label });
  }
  coAllIdx.set(st, m); return m;
}
// Η συμπλήρωση των θέσεων στελεχών μιας μέρας γράφεται στο cadreDuty.ts (εξαρτάται από το rules.ts): εκεί δηλώνεται εδώ, ώστε να μη γίνει κυκλική εισαγωγή
export interface CadreSeatFill { put: { k: string; cid: string }[]; empty: { k: string; group: string }[]; extra: { k: string; cid: string }[] }
let cadreFiller: ((s: AppState, date: ISODate) => CadreSeatFill) | null = null;
export const setCadreFiller = (f: (s: AppState, date: ISODate) => CadreSeatFill) => { cadreFiller = f; };

// --------------------------- αργίες ---------------------------
// Οι επίσημες αργίες βγαίνουν για κάθε χρονιά (σταθερές και από το Πάσχα, dates.ts), μαζί με όσες πρόσθεσες
// (settings.holidays) και χωρίς όσες αφαίρεσες (settings.holidaysOff). Κρατιούνται ανά λίστες και έτος.
const holIdx = new WeakMap<object, WeakMap<object, Map<number, Map<ISODate, string>>>>();
const NO_OFF: ISODate[] = [];
export function holidaysOf(settings: Settings, year: number): Map<ISODate, string> {
  const add = settings.holidays || {}, off = settings.holidaysOff || NO_OFF;
  let a = holIdx.get(add); if (!a) { a = new WeakMap(); holIdx.set(add, a); }
  let b = a.get(off); if (!b) { b = new Map(); a.set(off, b); }
  let m = b.get(year);
  if (!m) {
    const no = new Set(off); m = new Map();
    for (const [d, n] of Object.entries(greekHolidays(year))) if (!no.has(d)) m.set(d, n);
    for (const [d, n] of Object.entries(add)) if (+d.slice(0, 4) === year) m.set(d, n);
    b.set(year, m);
  }
  return m;
}
export const holOf = (settings: Settings, d: ISODate) => holidaysOf(settings, +d.slice(0, 4)).get(d);
export const isHol = (settings: Settings, d: ISODate) => isWeekend(d) || holOf(settings, d) != null;
export const holName = (settings: Settings, d: ISODate) => holOf(settings, d) || (isWeekend(d) ? 'ΣΚ' : '');

// --------------------------- καταστάσεις ---------------------------
const ORDER = (k: TypeKey) => TYPE_KEYS.indexOf(k);
// Όλες οι ενεργές καταστάσεις ενός ατόμου μια μέρα. Πρώτα οι απουσίες. Οι ποινές που αιτούνται δεν μετράνε (Κ-19).
// Ευρετήριο καταστάσεων ανά άτομο: κάθε έξοδος/ΔΝ είναι κατάσταση, οπότε σε έναν χρόνο είναι δεκάδες χιλιάδες.
// Φτιάχνεται μία φορά για κάθε πίνακα καταστάσεων (οι εντολές φτιάχνουν πάντα νέο πίνακα, δεν τον αλλάζουν).
const byPidIdx = new WeakMap<Status[], Map<number, Status[]>>();
const NONE: Status[] = [];
export function statusesOf(statuses: Status[], pid: number): Status[] {
  let m = byPidIdx.get(statuses);
  if (!m) {
    m = new Map();
    for (const x of statuses) { const l = m.get(x.pid); if (l) l.push(x); else m.set(x.pid, [x]); }
    byPidIdx.set(statuses, m);
  }
  return m.get(pid) || NONE;
}
// Ίδια ερώτηση ξανά και ξανά (κάθε υποψήφιος σε κάθε θέση της αυτόματης συμπλήρωσης): κρατιέται ανά πίνακα, μέρα και άτομο.
// Το αποτέλεσμα είναι μόνο για ανάγνωση.
const onIdx = new WeakMap<Status[], Map<ISODate, Map<number, Status[]>>>();
export function statusesOn(statuses: Status[], pid: number, date: ISODate): Status[] {
  let byDay = onIdx.get(statuses); if (!byDay) { byDay = new Map(); onIdx.set(statuses, byDay); }
  let byPid = byDay.get(date); if (!byPid) { byPid = new Map(); byDay.set(date, byPid); }
  let r = byPid.get(pid);
  if (!r) {
    r = statusesOf(statuses, pid).filter(s => !s.pending && coversDay(s, date));
    r = r.length ? r.sort((a, b) => (Number(!!TYPES[b.type].away) - Number(!!TYPES[a.type].away)) || (b.top || 0) - (a.top || 0) || ORDER(a.type) - ORDER(b.type)) : NONE;
    byPid.set(pid, r);
  }
  return r;
}
// «Μόνο σημείωση» (Michael, 4/11): οι σημειώσεις υγείας που ισχύουν τη μέρα date (για την καρτέλα και τα Ιατρικά › Σημειώσεις)
export const notesOn = (s: Pick<AppState, 'statuses' | 'settings'>, pid: number, date: ISODate): Status[] => notesOf(statusesOf(s.statuses, pid), s.settings.lists).filter(x => !x.pending && coversDay(x, date));
export const noteTxt = (x: Status, lists?: UserLists) => statusLbl(x, lists) + (x.open ? ' (χωρίς λήξη)' : ' ως ' + dm(x.to));
// Ώρες επιστροφής (Michael, 18/10): η τελευταία μέρα μιας άδειας (ή νοσοκομείου, ΣΤΕΠ) με ώρα επιστροφής μετρά μόνο ως
// εκείνη την ώρα. Κάθε έλεγχος έχει τη δική του στιγμή: η έξοδος ξεκινά στην «Αρχή εξόδου» της μέρας (outMinOn), η ΗΚΑΙ μετρά στις
// rules.hkTime, οι υπηρεσίες στην αρχή του κύκλου, settings.dutyStart (ανά θέση το backBefore πιο κάτω). Η πρώτη μέρα μετρά πάντα ολόκληρη, όπως
// και κάθε μέρα χωρίς ώρα.
export const DEFAULT_HK_TIME = '08:00';
// Αρχή του κύκλου των υπηρεσιών σε λεπτά (Ρυθμίσεις › Υπηρεσίες, προεπιλογή 14:00)
export const dutyMin = (st?: Pick<Settings, 'dutyStart'> | null) => mins(dutyStartOf(st));
const timeOr = (t: string | undefined, def: string) => (t && /^\d\d:\d\d$/.test(t) ? t : def);
// Μία ώρα εξόδου (Michael, 1/11): η «Αρχή εξόδου» της μέρας d, από τον πίνακα εβδομάδας και την αλλαγή της μιας μέρας (returns.ts dayTimes).
// Το παλιό rules.outTime (16:00) δεν διαβάζεται πια: ήταν δεύτερη ώρα εξόδου, μόνο για όσους γυρίζουν από άδεια.
export const outMinOn = (s: Pick<AppState, 'rules' | 'settings'> & Partial<Pick<AppState, 'dayPlan'>>, d: ISODate) => mins(dayTimes(s, d).out);
export const hkMin = (r?: Pick<Rules, 'hkTime'> | null) => mins(timeOr(r?.hkTime, DEFAULT_HK_TIME));
// Οι καταστάσεις που ισχύουν τη μέρα date από τις m και μετά (λεπτά από τα μεσάνυχτα): χωρίς όσες τελείωσαν ως τότε
export function statusesFrom(statuses: Status[], pid: number, date: ISODate, m: number): Status[] {
  const ss = statusesOn(statuses, pid, date);
  return ss.some(x => backBy(x, date, m)) ? ss.filter(x => !backBy(x, date, m)) : ss;
}
// Οι καταστάσεις της μέρας date στη στιγμή at (λεπτά) όπως τις μετρά η Δύναμη: οι άδειες όπως στο statusesFrom, η έξοδος και η ΔΝ με την
// ώρα (Michael, 24/10): ο εξοδούχος παρών ως την αρχή εξόδου, ο ΔΝ απών ως την επιστροφή του, ακόμα και την επόμενη μέρα.
// Άδεια που ξεκινά τη μέρα με ώρα αναχώρησης μετά τη στιγμή at: παρών ως να φύγει, όπως στην ΗΚΑΙ (Michael, 1/11 και 2/11: «να είναι
// consistent μεταξύ τους» το Σήμερα, η Δύναμη και η ΗΚΑΙ). Οι υπηρεσίες και η έξοδος κρίνονται αλλού και δεν αλλάζουν.
export function statusesAt(s: AppState, pid: number, date: ISODate, at: number): Status[] {
  const ss = notLeftYet(statusesFrom(live(s), pid, date, at), date, at), held = outHeld(s, pid, date, at);
  if (held === undefined) return ss;
  // άδεια που τελειώνει σήμερα με έξοδο/ΔΝ σήμερα: από την αρχή εξόδου μετρά μόνο η έξοδος/ΔΝ (leaveOut)
  const lists = s.settings.lists, lo = !!leaveOut(s, pid, date, at), rest = ss.filter(x => TYPES[x.type].cat !== 'out' && !(lo && isAway(x, lists)));
  return held ? [...rest, held].sort((a, b) => (Number(isAway(b, lists)) - Number(isAway(a, lists))) || ORDER(a.type) - ORDER(b.type)) : rest;
}
// Τώρα (Michael, 20/10: «όταν κάποιος γυρνά, να γυρνά το state του στο κανονικό»): όποιος γύρισε σήμερα ως την ώρα
// που είναι τώρα (now, λεπτά) δεν λείπει πια στο Δυναμολόγιο, στις Άδειες και στο «Σήμερα». Άλλες μέρες: ολόκληρη η μέρα.
export const statusesNow = (statuses: Status[], pid: number, date: ISODate, today: ISODate, now: number) =>
  (date === today ? statusesFrom(statuses, pid, date, now) : statusesOn(statuses, pid, date));
// Άδεια που δεν έχει τελειώσει ακόμα τώρα (σήμερα, now λεπτά)
export const awayNow = (s: Status, today: ISODate, now: number) => s.to > today || (s.to === today && !backBy(s, today, now));
const untilTxt = (s: Status, date: ISODate) => (s.open ? ' (χωρίς λήξη)' : s.to === date ? '' : ' έως ' + dm(s.to));
export const isRecordExpiredOn = (s: Status, date: ISODate) => !s.open && RECORD_CATS.includes(TYPES[s.type].cat) && s.to === addDays(date, -1);

// Κάθε άτομο μετριέται μία φορά (Michael, 22/10: «δεν βγαίνουν τα μαθηματικά»): counts/lists ανά είδος, ένας άνθρωπος
// μία φορά ανά είδος· away/awayLists μόνο οι απόντες, ο καθένας στον πρώτο λόγο που λείπει (νοσοκομείο, άδεια, μετά
// έξοδος/ΔΝ), ώστε τα νούμερά τους να κάνουν ακριβώς absent = total − present.
// awayLeave: οι απόντες με άδεια ανά όνομα (ΚΑ, ΥΠΗΡΕΣΙΑΚΟ…), για το awayText (Michael, 3/11)
export interface Strength { awaySvc: Person[]; total: number; present: number; absent: number; counts: Record<TypeKey, number>; lists: Record<TypeKey | 'present', Person[]>; away: Record<TypeKey, number>; awayLists: Record<TypeKey, Person[]>; awayLeave: Record<string, number> }
// at: η στιγμή της μέρας που μετρά (λεπτά)· προεπιλογή η ώρα της ΗΚΑΙ (οι Εξοδούχοι μετρούν από την ώρα εξόδου)
export function strengthOf(s: AppState, date: ISODate, at = hkMin(s.rules)): Strength {
  const people = strengthOn(s, date);
  const counts = {} as Record<TypeKey, number>, away = {} as Record<TypeKey, number>;
  const lists = { present: [] } as unknown as Strength['lists'], awayLists = {} as Strength['awayLists'];
  TYPE_KEYS.forEach(k => { counts[k] = 0; lists[k] = []; away[k] = 0; awayLists[k] = []; });
  let present = 0; const awayLeave: Record<string, number> = {}, lv = s.settings.lists;
  const awaySvc: Person[] = [], dmap = hasSvcAway(s.settings) ? dutyColsOn(s, date) : null;   // υπηρεσία εκτός στρατοπέδου (BlockDef.hkCol): απών
  for (const p of people) {
    const ss = statusesAt(s, p.id, date, at);
    // διπλή εγγραφή του ίδιου είδους (π.χ. δύο έξοδοι την ίδια μέρα): μία φορά
    new Set(ss.map(x => x.type)).forEach(k => { counts[k]++; lists[k].push(p); });
    // οι καταστάσεις είναι ταξινομημένες: πρώτα οι απουσίες, με τη σειρά των ειδών
    const a = ss.find(x => isAway(x, lv));
    if (a) { away[a.type]++; awayLists[a.type].push(p); if (a.type === 'LEAVE') { const l = statusLbl(a, lv); awayLeave[l] = (awayLeave[l] || 0) + 1; } } else if (dmap && svcAwayOf(s, ss, dmap.get(p.id), date, at)) awaySvc.push(p); else { present++; lists.present.push(p); }
  }
  return { awaySvc, total: people.length, present, absent: people.length - present, counts, lists, away, awayLists, awayLeave };
}
// Η στιγμή που μετρά η Δύναμη μιας μέρας: σήμερα όπως η ΗΚΑΙ ως τις 08:00 και μετά όποιος γύρισε ως τώρα (το «Σήμερα»,
// η Δύναμη και το Δυναμολόγιο το ίδιο)· άλλες μέρες η ώρα της ΗΚΑΙ.
export const strengthAt = (r: Rules | null | undefined, date: ISODate, today: ISODate, now: number) => (date === today ? Math.max(hkMin(r), now) : hkMin(r));
// Σύνοψη των απόντων: «24 έξοδος · 29 ΔΝ · 4 ΚΑ», με τη σειρά των ειδών· αθροίζει στους Απόντες
// Οι άδειες ανά είδος, όπως γράφονται: «1 ΚΑ · 2 ΥΠΗΡΕΣΙΑΚΟ» (η Κανονική πρώτη, μετά κατά όνομα)
export const SVC_AWAY_LBL = 'υπηρεσία εκτός';   // απόντες λόγω υπηρεσίας εκτός στρατοπέδου (BlockDef.hkCol)
export const awayText = (c: Strength) => [...TYPE_KEYS.filter(k => c.away[k] > 0).flatMap(k => k === 'LEAVE' && c.awayLeave
  ? Object.keys(c.awayLeave).sort((a, b) => Number(b === TYPES.LEAVE.label) - Number(a === TYPES.LEAVE.label) || collator.compare(a, b)).map(l => c.awayLeave[l] + ' ' + l)
  : [c.away[k] + ' ' + (k === 'OUT' ? 'έξοδος' : TYPES[k].label)]), ...(c.awaySvc.length ? [c.awaySvc.length + ' ' + SVC_AWAY_LBL] : [])].join(' · ');

// --------------------------- Δυνατότητα υπηρεσιών (Κ-15) ---------------------------
// Για την κάρτα του ατόμου (ανά είδος): πόστο, ή Σ.Ι. που δεν μπαίνει σε καμία υπηρεσία αυτού του είδους (blocks: και των
// δύο εντύπων). Ο έλεγχος ανά θέση γίνεται στο capBlock, ανά υπηρεσία.
export function defaultCaps(p: Person, lists?: UserLists, blocks: BlockDef[] = [...DEFAULT_BLOCKS, ...DEFAULT_BLOCKS_SPEN]): Partial<Record<DutyKind, string>> {
  // όποιος έχει πόστο εξαιρείται από όλες τις υπηρεσίες εκτός από Λ/Υ και Δ/Υ· εκεί μπαίνει μόνο με το χέρι (η αυτόματη συμπλήρωση δεν τον βάζει, allowedOn)
  if (p.post) return Object.fromEntries(CAP_KINDS.map(([k]) => [k, 'Πόστο: ' + p.post]));
  const out: Partial<Record<DutyKind, string>> = {};
  for (const [k] of CAP_KINDS) {
    const bs = blocks.filter(b => b.kind === k && !b.hidden);
    if (bs.length && bs.every(b => !siAllows(p, b, lists))) out[k] = 'Σ.Ι. ' + siOf(p, lists).text;
  }
  return out;
}
const blocksIdx = new WeakMap<Settings, BlockDef[]>();
const allBlocks = (st: Settings): BlockDef[] => {
  let b = blocksIdx.get(st);
  if (!b) { const seen = new Set<string>(); b = [...(blocksOf(st) || []), ...everyBlock(st)].filter(x => !seen.has(x.id) && !!seen.add(x.id)); blocksIdx.set(st, b); }
  return b;
};
export function capsOf(s: AppState, pid: number): Partial<Record<DutyKind, string>> {
  const p = personMap(s.people).get(pid);
  const c: Partial<Record<CapKey, string | null>> = { ...(p ? defaultCaps(p, s.settings.lists, allBlocks(s.settings)) : {}), ...(s.caps[pid] || {}) };
  const out: Partial<Record<DutyKind, string>> = {};
  CAP_KINDS.forEach(([k]) => { if (c[k]) out[k] = c[k] as string; });
  return out;
}
// Η ρύθμιση του λοχία για μια θέση: της δικής σου υπηρεσίας («b:» + id) μόνο, αλλιώς του είδους της. Η δική σου
// υπηρεσία (π.χ. Πύλη) έχει δική της στήλη και δεν ακολουθεί το είδος της (Michael, 22/10: «Πύλη σκέτο, όχι σαν Μαγειρεία»).
// string = δεν κάνει (αιτία), null = ρητά κάνει (παρά Σ.Ι./πόστο), undefined = ό,τι λένε Σ.Ι. και πόστο
const manOf = (own: Partial<Record<CapKey, string | null>>, block: string | undefined, kind: DutyKind, custom: boolean): string | null | undefined =>
  (custom && block ? own[('b:' + block) as CapKey] : own[kind]);
// Μία φορά (settings.rev 6): ό,τι ίσχυε για μια δική σου υπηρεσία μέσω του είδους της (π.χ. «δεν κάνει μαγειρεία» και
// για την Πύλη που είχε είδος μαγειρεία) γράφεται στη δική της στήλη, ώστε να μην αλλάξει τίποτα. null = καμία αλλαγή.
export function capsPerService(st: Settings, caps: Caps): Caps | null {
  const own = allBlocks(st).filter(b => b.custom && b.kind !== 'ly');
  if (!own.length) return null;
  let out: Caps | null = null;
  for (const [id, c] of Object.entries(caps)) {
    let next: Partial<Record<CapKey, string | null>> | null = null;
    for (const b of own) {
      const key = ('b:' + b.id) as CapKey;
      if (c[b.kind] === undefined || c[key] !== undefined) continue;
      next = next || { ...c }; next[key] = c[b.kind];
    }
    if (next) { out = out || { ...caps }; out[Number(id)] = next; }
  }
  return out;
}

// Μία φορά (settings.rev 7, Michael 22/10: «κάθε υπηρεσία να μετρά ως δική της»): οι δικές σου υπηρεσίες που είχαν
// είδος του εντύπου (π.χ. Πύλη ως μαγειρεία) γίνονται «άλλη»: δική τους στήλη στον έλεγχο και στη σειρά, όχι πια
// στα σύνολα των μαγειρείων. Οι κωδικοί τους μένουν (διαβάζονται τα παλιά Excel). Όπου ο πίνακας Καταστάσεων έλεγε
// κάτι άλλο λόγω του είδους (ΕΑ/ΕΟ όχι σε μαγειρεία, σε σκοπιά μόνο αν δεν υπάρχει άλλος) γράφεται ρητά, ώστε να μην
// αλλάξει ποιος μπαίνει. Πρώτα το capsPerService (θέλει το παλιό είδος). null = καμία αλλαγή.
export function ownKinds(st: Settings): Settings | null {
  const conv = everyBlock(st).filter(b => b.custom && b.kind !== 'other' && b.kind !== 'ly');
  if (!conv.length) return null;
  const old = st.lists?.stat?.cells || {}; const cells: Record<string, Record<string, StatCell>> = { ...old };
  for (const b of conv) for (const t of STAT_ROWS) {
    const was = statDefault(TYPES[t], b), now = statDefault(TYPES[t], { kind: 'other', armed: b.armed });
    if (was !== now && !cells[t]?.[b.id]) cells[t] = { ...(cells[t] || {}), [b.id]: was };
  }
  const ids = new Set(conv.map(b => b.id));
  const fix = (list: BlockDef[] | undefined) => list && list.map(b => (ids.has(b.id) && b.custom ? { ...b, kind: 'other' as DutyKind } : b));
  const out: Settings = { ...st, blocks: fix(st.blocks)!, blocksSpen: fix(st.blocksSpen)!, ...(st.phases ? { phases: st.phases.map(x => ({ ...x, blocks: fix(x.blocks)! })) } : {}) };
  if (JSON.stringify(cells) !== JSON.stringify(old)) out.lists = { ...(st.lists || {}), stat: { ...(st.lists?.stat || {}), cells } };
  return out;
}

// --------------------------- «Ποιος κάνει τι» (Υπηρεσίες, Michael 18/10) ---------------------------
// Στήλες: τα είδη των υπηρεσιών του εντύπου (θαλαμοφύλακας, οπλοφύλακας, σκοπιά, μαγειρεία, ΤΑΕ) και κάθε δική σου
// υπηρεσία χωριστά (πύλη…), από όλα τα έντυπα μαζί (ΣΒΕΝ, ΣΠΕΝ, δικά σου). Όχι οι κρυμμένες, όχι Λ/Υ-Δ/Υ (ορίζονται με το χέρι). Νέα υπηρεσία
// μπαίνει μόνη της ως στήλη. Τα δεδομένα είναι τα ίδια με το αρχείο «Δυνατότητα υπηρεσιών» (s.caps).
export interface CapCol { key: CapKey; kind: DutyKind; label: string; short: string; armed: boolean; phases: Phase[]; block?: BlockDef }
const colsIdx = new WeakMap<Settings, CapCol[]>();
const CAP_SHORT: Partial<Record<DutyKind, string>> = { th: 'Θαλαμοφ.', op: 'Οπλοφ.', other: 'Άλλες' };
export function capCols(st: Settings): CapCol[] {
  let out = colsIdx.get(st);
  if (out) return out;
  const kinds = new Map<DutyKind, CapCol>(); const own = new Map<string, CapCol>();
  for (const [ph, bs] of phaseBlocks(st)) for (const b of bs) {
    if (b.hidden || b.kind === 'ly') continue;
    const m = b.custom ? own : kinds; const id = b.custom ? rootOf(st, b.id) : b.kind;
    let c = (m as Map<string, CapCol>).get(id);
    if (!c) { c = b.custom ? { key: ('b:' + id) as CapKey, kind: b.kind, label: b.name, short: b.name, armed: b.armed, phases: [], block: b } : { key: b.kind, kind: b.kind, label: capLabel(b.kind), short: CAP_SHORT[b.kind] || capLabel(b.kind), armed: false, phases: [] }; (m as Map<string, CapCol>).set(id, c); }
    if (!b.custom && b.armed) c.armed = true;
    if (!c.phases.includes(ph)) c.phases.push(ph);
  }
  out = [...CAP_KINDS.filter(([k]) => kinds.has(k)).map(([k]) => kinds.get(k)!), ...own.values()];
  colsIdx.set(st, out);
  return out;
}
// Ένα κελί: κάνει ή όχι, και από πού. auto = από Σ.Ι./πόστο (ή τίποτα), man = ο λοχίας, force = κάνει παρά τη
// Σ.Ι./το πόστο (why = τι παρακάμπτει)
export interface CapCell { on: boolean; src: 'auto' | 'man' | 'force'; why: string }
export function capDefault(s: AppState, p: Person, col: CapCol): string | null {
  if (col.block) return p.post ? 'Πόστο: ' + p.post : siAllows(p, col.block, s.settings.lists) ? null : 'Σ.Ι. ' + siOf(p, s.settings.lists).text;
  return defaultCaps(p, s.settings.lists, allBlocks(s.settings).filter(b => !b.custom))[col.kind] || null;
}
export function capCell(s: AppState, p: Person, col: CapCol): CapCell {
  const v = manOf(s.caps[p.id] || {}, col.block && rootOf(s.settings, col.block.id), col.kind, !!col.block);
  if (typeof v === 'string') return { on: false, src: 'man', why: v };
  const def = capDefault(s, p, col);
  if (def) return v === null ? { on: true, src: 'force', why: def } : { on: false, src: 'auto', why: def };
  return { on: true, src: 'auto', why: '' };
}
// Μέρες της εβδομάδας χωρίς υπηρεσία (λοχίας, 12/10) και εφάπαξ εξαιρέσεις από–έως (Michael, 24/10): μετρά η μέρα της
// υπηρεσίας (κύκλος π.χ. 14:00 → 14:00). Εδώ περνούν και η αυτόματη συμπλήρωση, ο «Επόμενος», η εναλλαγή και το ΣΚ που «χρωστά»
export const skipTxt = (k: Skip) => 'Εξαίρεση ' + dm(k.from) + (k.to > k.from ? '-' + dm(k.to) : '') + (k.why ? ': ' + k.why : '');
export function skipOn(p: Person | undefined, date: ISODate): Skip | undefined { return p?.skips?.find(k => k.from <= date && date <= k.to); }
export function offDayBlock(s: AppState, date: ISODate, pid: number): string | null {
  const p = personMap(s.people).get(pid); if (!p) return null;
  const k = skipOn(p, date); if (k) return skipTxt(k);
  const w = p.offDays;
  if (!w || !w.length) return null;
  const d = weekday(date);
  return w.includes(d) ? 'Δεν κάνει υπηρεσία ' + DOW_FULL[d] : null;
}
// Όπως η δυνατότητα υπηρεσιών: η αυτόματη συμπλήρωση δεν τον βάζει, με το χέρι μπαίνει μόνο με αιτία
export function capBlock(s: AppState, date: ISODate, pid: number, post?: Post | null): string | null {
  const off = offDayBlock(s, date, pid); if (off) return off;
  if (!post || post.kind === 'ly') return null;   // Λ/Υ-Δ/Υ: ορίζονται με το χέρι, όπως πριν
  const b = post.block ? allBlocks(s.settings).find(x => x.id === post.block) : undefined; const custom = !!b?.custom;
  const no = (why: string) => 'Δεν κάνει ' + (custom ? b!.name : CAP_ACC[post.kind] || post.kind) + ' (' + why + ')';
  // «Δυνατότητα υπηρεσιών» του ατόμου: «δεν κάνει» με αιτία, ή ρητά «κάνει» (null) που περνά πάνω από πόστο και Σ.Ι.
  const man = manOf(s.caps[pid] || {}, rootOf(s.settings, post.block), post.kind, custom);
  if (man) return no(man);
  if (man === null) return null;
  const p = personMap(s.people).get(pid); if (!p) return null;
  if (p.post) return no('Πόστο: ' + p.post);
  // Σ.Ι.: ανά υπηρεσία (Ρυθμίσεις › Σ.Ι.)
  return siAllows(p, { id: post.block, armed: post.armed }, s.settings.lists) ? null : no('Σ.Ι. ' + siOf(p, s.settings.lists).text);
}
export const capLabel = (k: DutyKind) => CAP_KINDS.find(x => x[0] === k)?.[1] || k;

// Κ-01, Κ-02, Κ-05: γιατί κάποιος ΔΕΝ μπαίνει σε μια θέση (null = μπαίνει). Χωρίς θέση: ελέγχει σαν ένοπλη.
// lists: ό,τι άλλαξες στον πίνακα καταστάσεων (stat.ts)· χωρίς αυτό ισχύουν οι κανόνες του λοχία όπως πριν
type DutyPost = { armed: boolean; kind?: DutyKind; block?: string; slots?: string[] | null; hrs?: string; cyc?: number; stay?: StayDef };
export function dutyBlock(statuses: Status[], date: ISODate, pid: number, post?: DutyPost | null, lists?: UserLists): string | null {
  for (const s of statusesOn(statuses, pid, date)) {
    if (backBefore(s, date, post)) continue;
    const c = statOn(s, post, lists); if (c.v !== 'no') continue;
    const t = TYPES[s.type];
    if (c.from !== 'def') return statusLbl(s, lists) + ': όχι ' + ((post?.kind && CAP_ACC[post.kind]) || 'σε αυτή την υπηρεσία') + untilTxt(s, date);
    if (t.noDuty) return (s.type === 'KOL' || s.type === 'LEAVE' ? statusLbl(s, lists) : t.label) + untilTxt(s, date);
    if (t.noArmed && (!post || post.armed)) return 'Άοπλος: ' + t.label + untilTxt(s, date);
    return 'Όχι μαγειρεία: ' + t.label + untilTxt(s, date);
  }
  return leavesBefore(statuses, date, pid, post, lists);
}
// --------------------------- ώρες στις άδειες (Michael, 13/10) ---------------------------
// Η μέρα της υπηρεσίας είναι από την αρχή του κύκλου (settings.dutyStart, π.χ. 14:00) ως την ίδια ώρα την επόμενη. Πότε ξεκινά και πότε τελειώνει μια θέση, σε λεπτά από τα μεσάνυχτα της μέρας
// της υπηρεσίας: από τις βάρδιες (14:00-16:00, 22:00-00:00, 06:00-08:00 → 14:00 ως 08:00 της επόμενης) ή από τις ώρες
// της θέσης («14:00 → 14:00»). null = δεν ξέρουμε (μαγειρεία «ημέρα», ΤΑΕ χωρίς ώρες).
const spanIdx = new WeakMap<object, { start: number | null; end: number | null }>();
const timesIn = (txt: string) => [...txt.matchAll(/(\d{1,2}):(\d{2})/g)].map(m => +m[1] * 60 + +m[2]);
// Η ώρα κάθε βάρδιας της θέσης (post.slots), στα ίδια λεπτά με το postSpan: από τα μεσάνυχτα της μέρας υπηρεσίας, +1440 μετά τα
// μεσάνυχτα (ένοπλες υπηρεσίες ανά νούμερο, armed.ts). Θέση χωρίς βάρδιες: [].
const slotIdx = new WeakMap<object, { start: number; end: number }[]>();
export function slotSpans(post: DutyPost): { start: number; end: number }[] {
  let r = slotIdx.get(post);
  if (r) return r;
  r = [];
  if (post.slots && post.slots.length) {
    // βάρδια που ξεκινά πριν την αρχή του κύκλου είναι της επόμενης μέρας (π.χ. κύκλος 14:00, βάρδιες από 06:00)
    let day = post.cyc != null && (timesIn(post.slots[0])[0] ?? 1440) < post.cyc ? 1440 : 0, prev = -1;
    for (const sl of post.slots) {
      const [a, b] = timesIn(sl); if (a == null || b == null) continue;
      if (a < prev) day += 1440;
      prev = a;
      r.push({ start: a + day, end: b + day + (b <= a ? 1440 : 0) });
    }
  }
  slotIdx.set(post, r);
  return r;
}
export function postSpan(post: DutyPost): { start: number | null; end: number | null } {
  let r = spanIdx.get(post);
  if (r) return r;
  r = { start: null, end: null };
  const sp = slotSpans(post);
  if (sp.length) { r.start = sp[0].start; r.end = sp[sp.length - 1].end; }
  else if (post.hrs) {
    const [a, b] = timesIn(post.hrs);
    if (a != null) { r.start = a; if (b != null) r.end = b + (b <= a ? 1440 : 0); }
  }
  spanIdx.set(post, r);
  return r;
}
// Γύρισε από την άδεια την τελευταία μέρα πριν ξεκινήσει η θέση (π.χ. επιστροφή 12:00, υπηρεσία από 14:00): μπαίνει.
// Χωρίς θέση ή με θέση χωρίς γνωστή ώρα έναρξης μετρά όλη η μέρα, όπως πριν.
function backBefore(s: Status, date: ISODate, post?: DutyPost | null): boolean {
  if (!s.toTime || s.open || s.to !== date || !hasTimes(s.type) || !post) return false;
  // «Αλλαγή στις» (Michael, 3/12): μέσα σε περίοδο «ίδια άτομα» μετρά η ώρα αλλαγής, όχι οι ώρες της θέσης· μόνο την 1η μέρα μπαίνει όποιος γυρίζει ως τότε, τις άλλες πρέπει να είναι όλη μέρα
  const sa = stayAt(post, date); if (sa) return sa.n === 1 && mins(s.toTime) <= sa.at;
  const st = postSpan(post).start;
  return st != null && mins(s.toTime) <= st;
}
// Φεύγει για άδεια την επόμενη μέρα πριν τελειώσει η υπηρεσία που ξεκινά σήμερα (π.χ. αναχώρηση 10:00, η υπηρεσία
// τελειώνει 14:00): δεν μπαίνει. Θέση χωρίς γνωστό τέλος τελειώνει στην αρχή του κύκλου της επόμενης· η μαγειρεία είναι της ημέρας.
function leavesBefore(statuses: Status[], date: ISODate, pid: number, post?: DutyPost | null, lists?: UserLists): string | null {
  if (!post) return null;
  const next = addDays(date, 1);
  // άδεια δικού σου είδους που μετρά παρούσα δεν φεύγει πουθενά (Michael, 3/11)
  const s = statusesOf(statuses, pid).find(x => x.from === next && x.fromTime && !x.pending && hasTimes(x.type) && leaveMode(x, lists) !== 'present');
  if (!s) return null;
  // «Αλλαγή στις»: η ομάδα παραδίδει στην ώρα αλλαγής τη μέρα μετά την τελευταία· τις ενδιάμεσες μέρες η αναχώρηση της επόμενης μέρας κρίνεται εκείνη τη μέρα (dutyBlock)
  const sa = stayAt(post, date); if (sa && sa.n < sa.days) return null;
  const end = sa ? 1440 + sa.at : postSpan(post).end ?? (post.kind === 'mg' ? null : 1440 + (post.cyc ?? 14 * 60));
  if (end == null || 1440 + mins(s.fromTime!) >= end) return null;
  return 'Φεύγει ' + statusLbl(s, lists) + ' ' + dm(next) + ' στις ' + s.fromTime;
}
// ΕΟ/ΕΑ σε (άοπλη) σκοπιά: επιτρέπεται, αλλά μόνο αν δεν υπάρχει άλλος (λοχίας, 10/10)· και ό,τι άλλο όρισες έτσι
// στον πίνακα καταστάσεων
export function lastResort(statuses: Status[], date: ISODate, pid: number, post?: { kind?: DutyKind; armed?: boolean; block?: string } | null, lists?: UserLists): string | null {
  if (!post?.kind) return null;
  for (const st of statusesOn(statuses, pid, date)) {
    const c = statOn(st, { ...post, armed: !!post.armed }, lists); if (c.v !== 'last') continue;
    return (c.from === 'def' && st.type !== 'LEAVE' ? TYPES[st.type].label : statusLbl(st, lists)) + ': ' + (CAP_ACC[post.kind] || 'υπηρεσία') + ' μόνο αν δεν υπάρχει άλλος';
  }
  return null;
}
// Ιατρικό «μόνο προειδοποίηση» (π.χ. παραπεμπτικό για 401): μπαίνει σε υπηρεσία, με προειδοποίηση· η αυτόματη
// συμπλήρωση τον βάζει μόνο αν δεν υπάρχει άλλος
export function statusWarn(s: AppState, date: ISODate, pid: number): string | null {
  const st = statusesOn(live(s), pid, date).find(x => medWarns(x, s.settings.lists));
  return st ? statusLbl(st, s.settings.lists) + untilTxt(st, date) + ': έλεγξε αν μπορεί να κάνει υπηρεσία' : null;
}
// Μόνιμο άτομο μιας θέσης (Λ/Υ, Δ/Υ και, από 24/11, κάθε θέση κάθε υπηρεσίας): μπαίνει μόνο του κάθε μέρα, χωρίς κανόνες ανάπαυσης και σειρά δικαιοσύνης.
// Μετρούν μόνο όσες θέσεις υπάρχουν στο έντυπο που ισχύει (μια ξεχασμένη εγγραφή άλλου εντύπου ή σβησμένης θέσης δεν βγάζει κανέναν από τη σειρά)
export const isFixed = (s: AppState, pid: number, k?: string | null) => !!k && s.settings.fixed?.[k] === pid;
export const fixedIds = (s: AppState) => {
  const f = s.settings.fixed; const out = new Set<number>(); if (!f) return out;
  const live = new Set(postsOf(s.settings).map(x => x.k));
  for (const [k, v] of Object.entries(f)) if (v && live.has(k)) out.add(v);
  return out;
};
// «Ίδια άτομα για X μέρες» (Michael, 1/12): η περίοδος της μέρας day: n = η σειρά της μέρας μέσα στην περίοδο (1..days), start/end = πρώτη και τελευταία μέρα.
// null = η υπηρεσία δεν έχει «ίδια άτομα» ή η μέρα είναι πριν από το «από»
export function stayPos(st: StayDef | undefined, day: ISODate): { n: number; days: number; start: ISODate; end: ISODate } | null {
  if (!st || !(st.days >= 2) || !st.from || day < st.from) return null;
  const n = (daysBetween(st.from, day) - 1) % st.days + 1; const start = addDays(day, 1 - n);
  return { n, days: st.days, start, end: addDays(start, st.days - 1) };
}
// Η ομάδα της περιόδου σε μια θέση: όποιος είχε τη θέση την πρώτη μέρα της περιόδου που είχε κάποιον (όχι ο αντικαταστάτης μιας μέρας: αυτός μπαίνει αργότερα).
// null = πρώτη μέρα της περιόδου, ή η θέση δεν έχει «ίδια άτομα», ή κανείς μέχρι τώρα
export function stayTeam(s: AppState, x: Pick<Post, 'k' | 'stay'>, day: ISODate): number | null {
  const ps = stayPos(x.stay, day); if (!ps || ps.n === 1) return null;
  for (let i = 0; i < ps.n - 1; i++) { const p = (s.guards[addDays(ps.start, i)] || {})[x.k]; if (p) return p; }
  return null;
}
// Ο κανόνας ανάπαυσης (και τα ίδια νούμερα/αργίες) δεν σταματά τον ίδιο άνθρωπο μέσα στην ίδια περίοδο «ίδια άτομα»: η υπηρεσία τον θέλει κάθε μέρα.
// d = η διπλανή μέρα που έχει υπηρεσία του pid: ισχύει όταν είναι στην ίδια περίοδο και ήταν σε θέση της ίδιας υπηρεσίας
function stayLink(s: AppState, k: string | null | undefined, date: ISODate, d: ISODate, pid: number): boolean {
  const post = k ? postBy(s, k) : undefined; if (!post?.stay) return false;
  const a = stayPos(post.stay, date), b = stayPos(post.stay, d); if (!a || !b || a.start !== b.start) return false;
  const g = s.guards[d]; if (!g) return false;
  for (const kk in g) if (g[kk] === pid && postBy(s, kk)?.block === post.block) return true;
  return false;
}
// Ο pid είναι η ομάδα της περιόδου στη θέση k (από τη 2η μέρα της περιόδου)
function stayKeeps(s: AppState, k: string | null | undefined, date: ISODate, pid: number): boolean {
  const post = k ? postBy(s, k) : undefined;
  return !!post?.stay && stayTeam(s, post, date) === pid;
}
// «Αλλαγή στις» (Michael, 3/12): η ώρα αλλαγής της περιόδου (λεπτά) και η θέση της μέρας μέσα της· null = δεν έχει ώρα ή η μέρα είναι πριν από το «από»
function stayAt(post: DutyPost, date: ISODate): { at: number; n: number; days: number } | null {
  const a = post.stay?.at; if (!a || !/^\d{2}:\d{2}$/.test(a)) return null;
  const ps = stayPos(post.stay, date); return ps ? { at: mins(a), n: ps.n, days: ps.days } : null;
}
// Ποιες μέρες της περιόδου (από τη μέρα start ως το τέλος της) είναι ελεύθερος ο pid σε μια θέση «ίδια άτομα»: χωρίς κατάσταση/άδεια (με την ώρα αλλαγής),
// εξαίρεση, μέρα χωρίς υπηρεσία, δυνατότητα, αναχώρηση από τη δύναμη, ή άλλη υπηρεσία που έχει ήδη. Δεν κρίνει ανάπαυση/ΣΚ (αυτά τα κρίνει ο κανόνας κάθε μέρας).
// until = ως πότε μένει (π.χ. «Κυρ 06/12 06:00»), null αν είναι όλες οι μέρες ελεύθερος ή δεν μένει ούτε την πρώτη
// hol (έλεγχος δικαιοσύνης 4/12): μια αργία της περιόδου (από τη 2η μέρα) πέφτει κοντά σε αργία που έχει ήδη ο pid, με τον κανόνα «Όχι ΣΚ ή αργία
// δύο συνεχόμενες εβδομάδες»: π.χ. «έκανε αργία Παρ 01/01 · Τετ 06/01 είναι αργία»· null = όχι. Η 1η μέρα την κρίνει ήδη ο κανόνας της μέρας
export interface StayFree { days: ISODate[]; free: boolean[]; why: (string | null)[]; n: number; until: string | null; hol: string | null }
const stayFreeMemo = new WeakMap<object, Map<string, StayFree>>();
export function stayFree(s: AppState, post: Post, start: ISODate, pid: number, memo?: object): StayFree {
  const key = post.k + ':' + start + ':' + pid; let mm = memo ? stayFreeMemo.get(memo) : undefined;
  const hit = mm?.get(key); if (hit) return hit;
  const ps = stayPos(post.stay, start); const days: ISODate[] = []; const why: (string | null)[] = [];
  if (ps) for (let d = start; d <= ps.end; d = addDays(d, 1)) {
    days.push(d);
    why.push(dutyBlock(live(s), d, pid, post, s.settings.lists) || capBlock(s, d, pid, post) || leavingBlock(s, d, pid) || alreadyOn(s, d, pid, post.k));
  }
  const free = why.map(w => !w); const i = free.indexOf(false); let until: string | null = null;
  if (i > 0) {
    const st = statusesOn(live(s), pid, days[i]).find(x => x.from === days[i] && x.fromTime);
    until = st ? dow(days[i]) + ' ' + dm(days[i]) + ' ' + st.fromTime : dow(days[i - 1]) + ' ' + dm(days[i - 1]);
  }
  let hol: string | null = null; const ds = ps && s.rules.noConsecHol ? dutyIndexOf(s).get(pid) : undefined;
  if (ps && ds) for (let j = 1; j < days.length && !hol; j++) {
    const d = days[j]; if (!free[j] || !isHol(s.settings, d)) continue;
    for (let i = s.rules.restDays > 0 ? 2 : 1; i <= 9 && !hol; i++) for (const e of [addDays(d, -i), addDays(d, i)]) {
      if (e >= ps.start && e <= ps.end) continue;
      if (ds.has(e) && isHol(s.settings, e)) { hol = (e < d ? 'έκανε' : 'έχει') + ' αργία ' + dow(e) + ' ' + dm(e) + ' · ' + dow(d) + ' ' + dm(d) + ' είναι αργία'; break; }
    }
  }
  const r: StayFree = { days, free, why, n: free.filter(Boolean).length, until, hol };
  if (memo) { if (!mm) stayFreeMemo.set(memo, (mm = new Map())); mm.set(key, r); }
  return r;
}
// Η θέση κάποιου μια μέρα: ευρετήριο άτομο → θέσεις ανά αντικείμενο μέρας (καλείται για κάθε υποψήφιο σε κάθε θέση)
const dayIdx = new WeakMap<object, Map<number, string[]>>();
const keysOn = (g: Record<string, number>, pid: number): string[] | undefined => {
  let m = dayIdx.get(g); if (!m) { m = new Map(); for (const k in g) { const l = m.get(g[k]); if (l) l.push(k); else m.set(g[k], [k]); } dayIdx.set(g, m); }
  return m.get(pid);
};
export const postOf = (s: AppState, date: ISODate, pid: number, exceptKey?: string): Post | undefined => {
  const g = s.guards[date]; if (!g) return undefined;
  const ks = keysOn(g, pid); if (!ks) return undefined;
  return allPosts(s.settings).find(x => x.k !== exceptKey && ks.includes(x.k));
};
// Όλες οι άλλες θέσεις του ατόμου την ίδια μέρα (για τις δύο υπηρεσίες της μονάδας)
const personPostsOn = (s: AppState, date: ISODate, pid: number, exceptKey?: string): Post[] => {
  const g = s.guards[date]; const ks = g && keysOn(g, pid); if (!ks) return [];
  return ks.filter(k => k !== exceptKey).map(k => postBy(s, k)).filter((x): x is Post => !!x);
};
// --------------------------- Δύο υπηρεσίες την ίδια μέρα (μονάδα, Michael 13/11) ---------------------------
// Ίδια μέρα = ο ίδιος κύκλος υπηρεσίας (s.guards[date]). Στο κέντρο πάντα 'never' (σκληρό μπλοκ, όπως πάντα).
export type TwoMode = 'never' | 'last' | 'free';
export const twoMode = (s: Pick<AppState, 'settings' | 'rules'>): TwoMode => (isUnit(s.settings) ? s.rules.twoPerDay ?? 'last' : 'never');
export const twoGapMin = (r: Pick<Rules, 'twoGap'>): number => Math.max(0, r.twoGap ?? 2) * 60;
// Οι ώρες μιας θέσης σε λεπτά από τα μεσάνυχτα της μέρας υπηρεσίας: βάρδιες, αλλιώς ώρες θέσης (πριν την αρχή του κύκλου = επόμενη μέρα). null = άγνωστες
const twoIdx = new WeakMap<object, { start: number; end: number }[] | null>();
function twoSpans(post: Post): { start: number; end: number }[] | null {
  const c = twoIdx.get(post); if (c !== undefined) return c;
  let r: { start: number; end: number }[] | null = slotSpans(post);
  if (!r.length) {
    r = null;
    if (post.hrs) {
      const [a, b] = timesIn(post.hrs);
      if (a != null && b != null) { const d = a < (post.cyc ?? 0) ? 1440 : 0; r = [{ start: a + d, end: b + d + (b <= a ? 1440 : 0) }]; }
    }
  }
  twoIdx.set(post, r); return r;
}
// Δεν πέφτουν μαζί και έχουν κενό τουλάχιστον gap λεπτά (άγνωστες ώρες: όχι)
function twoFits(a: Post, b: Post, gap: number): boolean {
  const x = twoSpans(a), y = twoSpans(b); if (!x || !y) return false;
  return x.every(p => y.every(q => p.end + gap <= q.start || q.end + gap <= p.start));
}
// ⚠ «2η υπηρεσία σήμερα: Μαγειρεία 06:00-08:00» (η άλλη υπηρεσία του ίδιου κύκλου)· null = μία υπηρεσία ή κέντρο
// στέλεχος με υπηρεσία του προγράμματος στελεχών την ίδια μέρα: ειδοποίηση ⚠ χωρίς αιτία (δεν μπλοκάρει, όπως η 2η υπηρεσία)
export function rosterSameDay(s: AppState, date: ISODate, pid: number): string | null {
  const cd = pid < 0 ? cadreOf(s, pid) : undefined; if (!cd) return null;
  const same = (s.cadreDuties || []).filter(x => x.cid === cd.id && x.date === date && !x.via); if (!same.length) return null;   // via = η ίδια θέση, ήδη στις θέσεις
  const svcs = (s.settings.cadreDuty?.groups || []).flatMap(g => g.services || []);
  return 'Έχει ήδη υπηρεσία ' + same.map(y => svcs.find(v => v.id === y.svc)?.name || y.svc).join(', ') + ' αυτή τη μέρα (πρόγραμμα στελεχών)';
}
export function secondDuty(s: AppState, date: ISODate, pid: number, k: string | null): string | null {
  const rs = rosterSameDay(s, date, pid); if (rs) return rs;
  if (twoMode(s) === 'never') return null;
  const o = personPostsOn(s, date, pid, k || undefined)[0];
  return o ? '2η υπηρεσία σήμερα: ' + o.label + (o.hours ? ' ' + o.hours.replace(/ · /g, ', ') : '') : null;
}

// Ημερομηνίες υπηρεσίας ανά άτομο, ώστε οι κανόνες να μη σαρώνουν όλο το ιστορικό. Μαζί και οι υπηρεσίες χωρίς θέση
// (από Excel), για την ανάπαυση και τις αργίες.
const idxCache = new WeakMap<Guards, WeakMap<DutyLog, Map<number, Set<ISODate>>>>();
const NO_LOG: DutyLog = {};
export function dutyIndex(guards: Guards, log: DutyLog = NO_LOG): Map<number, Set<ISODate>> {
  let byLog = idxCache.get(guards); if (!byLog) { byLog = new WeakMap(); idxCache.set(guards, byLog); }
  let m = byLog.get(log);
  if (m) return m;
  m = new Map();
  const add = (id: number, d: ISODate) => { if (!m!.has(id)) m!.set(id, new Set()); m!.get(id)!.add(d); };
  for (const d in guards) for (const k in guards[d]) add(guards[d][k], d);
  for (const d in log) for (const e of log[d]) add(e.pid, d);
  byLog.set(log, m);
  return m;
}
export const dutyIndexOf = (s: AppState) => dutyIndex(s.guards, s.dutyLog || NO_LOG);
// Μέρες με 2 ή περισσότερες υπηρεσίες για το ίδιο άτομο (μονάδα: 2η υπηρεσία, ή με το χέρι): πόσες έχει κάθε μέρα. Συνήθως άδειο.
// Το dutyIndex κρατά μόνο ΜΕΡΕΣ (Set)· το «μετρά για 1» (dutyOnce.ts) και ο μήνας ορίου θέλουν και το πλήθος.
const multiCache = new WeakMap<Guards, WeakMap<DutyLog, Map<number, Map<ISODate, number>>>>();
function multiIndex(guards: Guards, log: DutyLog): Map<number, Map<ISODate, number>> {
  let byLog = multiCache.get(guards); if (!byLog) { byLog = new WeakMap(); multiCache.set(guards, byLog); }
  let m = byLog.get(log); if (m) return m;
  m = new Map();
  const day = (d: ISODate, g: Record<string, number> | undefined, l: DutyLog[string] | undefined) => {
    const c = new Map<number, number>();
    if (g) for (const k in g) c.set(g[k], (c.get(g[k]) || 0) + 1);
    if (l) for (const e of l) c.set(e.pid, (c.get(e.pid) || 0) + 1);
    c.forEach((n, pid) => { if (n > 1) { let x = m!.get(pid); if (!x) { x = new Map(); m!.set(pid, x); } x.set(d, n); } });
  };
  for (const d in guards) day(d, guards[d], log[d]);
  for (const d in log) if (!guards[d]) day(d, undefined, log[d]);
  byLog.set(log, m);
  return m;
}
// το κλειδί του ατόμου στο «μετρά για 1»: στρατιώτης ο αριθμός του, στέλεχος 'c:' + id (και για τον αριθμό θέσης του)
export function onceWho(s: Pick<AppState, 'cadreList'>, pid: number): string | null {
  if (pid > 0) return onceKeyOfPid(pid);
  const c = pid < 0 ? cadreOf(s, pid) : undefined; return c ? onceKeyOfCadre(c.id) : null;
}
export const seatlessOn = (s: AppState, date: ISODate, pid: number) => (s.dutyLog?.[date] || []).find(e => e.pid === pid);
// Κ-13, Κ-14: ανάπαυση μετά από υπηρεσία, όχι αργία/ΣΚ δύο συνεχόμενες εβδομάδες
export function ruleBlock(s: AppState, date: ISODate, pid: number, idx?: Map<number, Set<ISODate>>, k?: string | null): string | null {
  const r = s.rules;
  if (pid > 0 && k && cadreOnlyOf(s.settings).has(k)) return 'Υπηρεσία μόνο για στελέχη';   // Michael, 24/11: με το χέρι μόνο με αιτία
  const lv = leavingBlock(s, date, pid); if (lv) return lv;   // προγραμματισμένη αναχώρηση (μονάδα): από τη μέρα της δεν είναι σε δύναμη
  const lim = monthBlock(s, date, pid, idx); if (lim) return lim;
  const c = pid < 0 ? cadreOf(s, pid) : undefined;
  const rb = c && seatBlock(s, c, date); if (rb) return rb;   // στέλεχος: τα ίδια «δεν μπορεί» με το πρόγραμμα στελεχών (cadreDuty.ts)
  if (c && !c.monthMax && !isEpop(c, s.settings.lists)) return null;   // απλά στελέχη με το χέρι: μόνο η κατάσταση· ΕΠΟΠ/ΟΒΑ (και όποιο έχει όριο, #125) κρατούν τους κανόνες τους
  if (isFixed(s, pid, k)) return null;
  const ds = (idx || dutyIndexOf(s)).get(pid);
  if (ds) {
    for (let i = 1; i <= r.restDays; i++) for (const d of [addDays(date, -i), addDays(date, i)]) if (ds.has(d) && !stayLink(s, k, date, d, pid)) return 'Υπηρεσία ' + dm(d) + ' (ανάπαυση)';
    // από 2 μέρες: Παρασκευή αργία και Κυριακή είναι δύο αργίες στη σειρά (η 1 μέρα είναι ήδη ανάπαυση)· με ανάπαυση «Καμία» και η επόμενη
    // μέρα, άρα όχι Σάββατο και Κυριακή του ίδιου ΣΚ (έλεγχος δικαιοσύνης 4/12: αλλιώς οι αργίες ξεφεύγουν, κάποιοι κάνουν όλο το ΣΚ ξανά και ξανά)
    // «Ίδια άτομα»: η ομάδα της περιόδου κρατά τη θέση και στην αργία μέσα στην περίοδο (τη διάλεξε η δικαιοσύνη την 1η μέρα)
    if (r.noConsecHol && isHol(s.settings, date) && !stayKeeps(s, k, date, pid))
      for (let i = r.restDays > 0 ? 2 : 1; i <= 9; i++) for (const d of [addDays(date, -i), addDays(date, i)]) if (ds.has(d) && isHol(s.settings, d) && !stayLink(s, k, date, d, pid)) return 'Έκανε αργία ' + holName(s.settings, d) + ' ' + dm(d);
    const nb = k ? numBlock(s, date, pid, k, ds) : null; if (nb) return nb;
  }
  return limitBlock(s, date, pid, idx);   // όριο υπηρεσιών (Michael, 24/11): τελευταίο, ώστε να φαίνονται πρώτα οι άλλοι λόγοι
}
// Στέλεχος σε θέση στρατιωτών: ό,τι θα έβγαζε το πρόγραμμα στελεχών (cadreDuty.ts eligibility) για τη μέρα, ως ⚠ και όχι ως μπλοκάρισμα
// (Michael, 17/11: «μετρούν μαζί»). Εδώ και όχι στο cadreDuty.ts, που εξαρτάται από το rules.ts. Η θέση δεν είναι υπηρεσία του
// προγράμματος: ο «μόνο» περιορισμός και ο «όχι 24ωρες» την αφορούν πάντα. Ανάπαυση: ίδιος κανόνας με το πρόγραμμα (cadreDuty.rest, μέρες πριν και μετά).
const DOW_LOW = ['κυριακή', 'δευτέρα', 'τρίτη', 'τετάρτη', 'πέμπτη', 'παρασκευή', 'σάββατο'];
function seatBlock(s: AppState, c: Cadre, date: ISODate): string | null {
  const p = s.cadreDutyOf?.[c.id] || {}; const until = (u?: { until?: ISODate }) => (u?.until ? ' ως ' + dmy(u.until) : '');
  const ok = (u?: { until?: ISODate }) => !!u && (!u.until || date <= u.until);
  const nd = (s.cadreNoDuty || []).find(x => x.cid === c.id && x.from <= date && date <= x.to);
  if (nd) return 'Δεν θέλει υπηρεσία' + (nd.note ? ' (' + nd.note + ')' : '');
  if (p.noDow?.includes(weekday(date))) return 'Δεν θέλει ' + DOW_LOW[weekday(date)];
  if (p.none && ok(p.none)) return 'Ελαφράς: καμία υπηρεσία' + until(p.none);
  const svcs = (s.settings.cadreDuty?.groups || []).flatMap(g => g.services || []);
  if (p.only && ok(p.only)) return 'Ελαφράς: μόνο ' + p.only.services.map(id => svcs.find(v => v.id === id)?.short || id).join(', ') + until(p.only);
  if (p.no24 && ok(p.no24)) return 'Όχι 24ωρες' + (p.no24.why ? ' (' + p.no24.why + ')' : '') + until(p.no24);
  const mine = (s.cadreDuties || []).filter(x => x.cid === c.id); if (!mine.length) return null;
  const rest = s.settings.cadreDuty?.rest; const n = typeof rest === 'number' && isFinite(rest) && rest >= 0 ? Math.floor(rest) : 1;
  for (let k = 1; k <= n; k++) for (const d of [addDays(date, -k), addDays(date, k)]) if (mine.some(x => x.date === d)) return 'Ανάπαυση: έχει υπηρεσία ' + dm(d) + ' (πρόγραμμα στελεχών)';
  return null;
}
// Ξανά στο ίδιο νούμερο μόνο μετά από rules.numRest μέρες (λοχίας, 10/10): για τα νούμερα rules.numRots (Michael, 1/11), από προεπιλογή
// το 3ο και 4ο (οι βάρδιες 18:00/20:00)
function numBlock(s: AppState, date: ISODate, pid: number, k: string, ds: Set<ISODate>): string | null {
  const n = s.rules.numRest || 0; const post = postBy(s, k);
  if (n < 2 || !post || post.rot == null || !(s.rules.numRots ?? DEFAULT_NUM_ROTS).includes(post.rot)) return null;
  for (let i = 1; i < n; i++) for (const d of [addDays(date, -i), addDays(date, i)]) {
    if (!ds.has(d) || stayLink(s, k, date, d, pid)) continue;
    const g = s.guards[d] || {};
    for (const kk in g) if (g[kk] === pid && postBy(s, kk)?.rot === post.rot) return (post.rot + 1) + 'ο νούμερο στις ' + dm(d) + ' (ξανά μετά από ' + n + ' μέρες)';
  }
  return null;
}
// Ήδη σε άλλη θέση τη μέρα (ή υπηρεσία χωρίς θέση από Excel), ανεξάρτητα από κάθε άλλο λόγο· k: η θέση που κρίνεται (δεν μετρά)
// Στην αυτόματη συμπλήρωση η 2η υπηρεσία επιτρέπεται μόνο στο secondPass (όλοι πρώτα μία)· στη χειροκίνητη ανάθεση πάντα (με ⚠)
let autoFill = 0, secondOn = false;
export function alreadyOn(s: AppState, date: ISODate, pid: number, k: string | null): string | null {
  if (twoMode(s) !== 'never' && (!autoFill || secondOn)) {
    // μονάδα: 2η υπηρεσία μόνο χωρίς επικάλυψη και με κενό τουλάχιστον twoGap ωρών
    const me = k ? postBy(s, k) : undefined; const gap = twoGapMin(s.rules);
    for (const o of personPostsOn(s, date, pid, k || undefined)) if (!me || !twoFits(me, o, gap)) return 'Ήδη ' + postTxt(o) + (me ? ' (ώρες που πέφτουν μαζί ή κενό κάτω από ' + (s.rules.twoGap ?? 2) + ' ώρες)' : '');
  } else {
    const o = postOf(s, date, pid, k || undefined);
    if (o) return 'Ήδη ' + postTxt(o);
  }
  const sl = seatlessOn(s, date, pid);
  return sl ? 'Ήδη ' + KIND_NAME[sl.kind].toLowerCase() + ' χωρίς θέση (από Excel)' : null;
}
export function guardUnavailable(s: AppState, date: ISODate, pid: number, k: string | null, idx?: Map<number, Set<ISODate>>): string | null {
  const post = k ? postBy(s, k) : null;
  const r = dutyBlock(live(s), date, pid, post, s.settings.lists) || capBlock(s, date, pid, post);
  if (r) return r;
  return alreadyOn(s, date, pid, k) || ruleBlock(s, date, pid, idx, k);
}
// Κ-06, Κ-07, Κ-08: γιατί κάποιος ΔΕΝ βγαίνει έξοδο (null = βγαίνει)
export function outBlock(s: AppState, date: ISODate, pid: number): string | null {
  const o = postOf(s, date, pid);
  if (o) return 'Έχει υπηρεσία: ' + o.label;
  // γύρισε από άδεια (νοσοκομείο, ΣΤΕΠ) πριν από την ώρα εξόδου: βγαίνει κανονικά (Michael, 18/10)
  const st = statusesFrom(live(s), pid, date, outMinOn(s, date)).find(x => statNoOut(x, s.settings.lists));
  if (st) return statusLbl(st, s.settings.lists) + untilTxt(st, date) + (st.toTime && !st.open && st.to === date && hasTimes(st.type) ? ' (γυρίζει ' + st.toTime + ')' : '');
  // ποινή που ακόμα αιτείται: δεν μετρά στην ΗΚΑΙ (Κ-19), αλλά ο τιμωρημένος μένει μέσα
  const pend = statusesOf(s.statuses, pid).find(x => x.type === 'PUN' && x.pending && coversDay(x, date));
  return pend ? (pend.kind || 'Ποινή') + ' (αιτείται)' + untilTxt(pend, date) : null;
}
export const outRoomsOn = (rules: Rules, d: ISODate): number[] | null => rules.outRooms[parseD(d).getDay()] || null;

// --------------------------- Έλεγχος υπηρεσιών (από το ημερολόγιο υπηρεσιών) ---------------------------
// log: k = θέση, κενό για υπηρεσία χωρίς θέση (από Excel)· kind = είδος
// byKind: ανά είδος, και ανά δική σου υπηρεσία («b:» + id, μετρά ως δική της) · log.t: η δική σου υπηρεσία της θέσης
// once: μέρες με 2+ υπηρεσίες που μετρούν για 1 (state.dutyOnce): το total τις έχει ήδη μετρήσει μία φορά, ο byKind και το log όχι
// hand/handHol/handM: υπηρεσίες με το χέρι (state.dutyHand, handExtras) χωρίς ημερομηνία: όλοι οι μήνες μαζί, και ανά μήνα· μετρούν στο total, hol και byKind, ΟΧΙ στο log
export interface DutyStat { byKind: Record<string, number>; total: number; hol: number; last: ISODate | null; lastHol: ISODate | null; log: { d: ISODate; k: string; kind: DutyKind; h: boolean; t?: string }[]; once?: ISODate[]; hand?: Record<string, number>; handHol?: number; handM?: Record<string, HandX> }
// ανά ημερολόγιο υπηρεσιών, υπηρεσίες χωρίς θέση και λίστα αργιών: αν αλλάξουν οι αργίες, ξαναμετριούνται οι αργίες του καθενός
const statsCache = new WeakMap<Guards, { hol: Settings['holidays']; off: Settings['holidaysOff']; log: DutyLog; st: Map<number, DutyStat> }>();
export const emptyStat = (): DutyStat => ({ byKind: {}, total: 0, hol: 0, last: null, lastHol: null, log: [] });
export function dutyStats(s: AppState): Map<number, DutyStat> {
  const c = statsCache.get(s.guards); const log = s.dutyLog || NO_LOG;
  if (c && c.hol === s.settings.holidays && c.off === s.settings.holidaysOff && c.log === log) return withBaseline(s, withHand(s, withOnce(s, c.st)));
  const st = new Map<number, DutyStat>();
  const one = (pid: number, d: ISODate, k: string, kind: DutyKind, h: boolean) => {
    let x = st.get(pid); if (!x) { x = emptyStat(); st.set(pid, x); }
    x.byKind[kind] = (x.byKind[kind] || 0) + 1; x.total++;
    const t = k ? dutyType(s, k, kind) : kind; if (t !== kind) x.byKind[t] = (x.byKind[t] || 0) + 1;
    if (h) { x.hol++; x.lastHol = d; }
    x.last = d; x.log.push(t !== kind ? { d, k, kind, h, t } : { d, k, kind, h });
  };
  for (const d of [...new Set([...Object.keys(s.guards), ...Object.keys(log)])].sort()) {
    const g = s.guards[d] || {}; const h = isHol(s.settings, d);
    for (const k in g) { const post = postBy(s, k); if (post) one(g[k], d, k, post.kind, h); }
    for (const e of log[d] || []) one(e.pid, d, '', e.kind, h);
  }
  statsCache.set(s.guards, { hol: s.settings.holidays, off: s.settings.holidaysOff, log, st });
  return withBaseline(s, withHand(s, withOnce(s, st)));
}
// --------------------------- Υπηρεσίες του μήνα με το χέρι (Michael, 27/11) ---------------------------
// Ο χρήστης γράφει το ΣΥΝΟΛΟ του μήνα ανά υπηρεσία (state.dutyHand[ym][pid]). Το «έξτρα» είναι ό,τι περισσεύει από όσες έχει ήδη η εφαρμογή
// με ημερομηνία στον μήνα ως τη μέρα αποθήκευσης (on): extra = max(0, γραμμένο − εφαρμογή). Όσες γράψει η εφαρμογή μετά την on προστίθενται
// από πάνω· όσες μπουν αργότερα στο ημερολόγιο μέρα ≤ on μειώνουν το έξτρα (δεν μετρούν δύο φορές). Το κλειδί είναι της δικαιοσύνης (fairKey).
// byKey: έξτρα ανά κλειδί δικαιοσύνης· byKind: το ίδιο όπως το μετρά ο byKind των DutyStat (είδος, και για δική σου υπηρεσία και το κλειδί της)
export interface HandX { byKey: Record<string, number>; byKind: Record<string, number>; total: number; hol: number; on: ISODate }
const NO_HAND: Record<string, Record<number, DutyHandRow>> = {};
// όσες υπηρεσίες έχει η εφαρμογή με ημερομηνία στον μήνα (ym) ως τη μέρα on (χωρίς on: όλος ο μήνας), ανά άτομο και κλειδί δικαιοσύνης
export interface AppMonth { by: Record<string, number>; hol: number }
export function appMonth(s: AppState, ym: string, on?: ISODate): Map<number, AppMonth> {
  const m = new Map<number, AppMonth>(); const log = s.dutyLog || NO_LOG;
  const one = (pid: number, key: string, h: boolean) => { let x = m.get(pid); if (!x) { x = { by: {}, hol: 0 }; m.set(pid, x); } x.by[key] = (x.by[key] || 0) + 1; if (h) x.hol++; };
  for (let n = 1; n <= 31; n++) {
    const d = ym + '-' + (n < 10 ? '0' : '') + n; if (on && d > on) break;
    const g = s.guards[d], l = log[d]; if (!g && !l) continue;
    const h = isHol(s.settings, d);
    if (g) for (const k in g) { const post = postBy(s, k); if (post) one(g[k], fairKey(s, post), h); }
    if (l) for (const e of l) one(e.pid, e.kind, h);
  }
  return m;
}
const handCache = new WeakMap<object, { guards: Guards; log: DutyLog; settings: Settings; out: Map<string, Map<number, HandX>> }>();
export function handExtras(s: AppState): Map<string, Map<number, HandX>> {
  const hand = s.dutyHand || NO_HAND; const log = s.dutyLog || NO_LOG;
  const c = handCache.get(hand); if (c && c.guards === s.guards && c.log === log && c.settings === s.settings) return c.out;
  const out = new Map<string, Map<number, HandX>>();
  // ό,τι έχει η εφαρμογή με ημερομηνία στον μήνα ως την on (μία φορά ανά μήνα και on)
  const apps = new Map<string, Map<number, AppMonth>>();
  const appOf = (ym: string, on: ISODate) => { const key = ym + '|' + on; let m = apps.get(key); if (!m) { m = appMonth(s, ym, on); apps.set(key, m); } return m; };
  for (const ym in hand) {
    const rows = hand[ym]; let mm: Map<number, HandX> | null = null;
    for (const id in rows) {
      const r = rows[id]; const pid = Number(id); const app = appOf(ym, r.on).get(pid);
      const x: HandX = { on: r.on, byKey: {}, byKind: {}, total: 0, hol: Math.max(0, (r.hol || 0) - (app?.hol || 0)) };
      for (const k in r.n) { const e = Math.max(0, (r.n[k] || 0) - (app?.by[k] || 0)); if (e) {
        x.byKey[k] = e; x.total += e;
        const kind = handKind(s, k); if (kind) x.byKind[kind] = (x.byKind[kind] || 0) + e;
        if (k.startsWith('b:')) x.byKind[k] = (x.byKind[k] || 0) + e;
      } }
      if (!x.total && !x.hol) continue;
      if (!mm) { mm = new Map(); out.set(ym, mm); }
      mm.set(pid, x);
    }
  }
  handCache.set(hand, { guards: s.guards, log, settings: s.settings, out });
  return out;
}
// το είδος που μετρά μαζί με το κλειδί: το ίδιο, ή το είδος της δικής σου υπηρεσίας (null αν η υπηρεσία δεν υπάρχει πια)
const handKind = (s: AppState, key: string): DutyKind | null => {
  if (!key.startsWith('b:')) return key as DutyKind;
  const id = key.slice(2); return allPosts(s.settings).find(p => p.block === id)?.kind ?? null;
};
// τα έξτρα του μήνα ενός ατόμου (για το όριο του μήνα)
export const handMonth = (s: AppState, ym: string, pid: number): number => (s.dutyHand?.[ym] ? handExtras(s).get(ym)?.get(pid)?.total || 0 : 0);
// στα σύνολα (dutyStats): χωρίς ημερομηνία, άρα όχι στο log· όπως η one() προσθέτει το είδος και, για δική σου υπηρεσία, και το κλειδί της
const handCacheSt = new WeakMap<object, { from: Map<number, DutyStat>; hx: Map<string, Map<number, HandX>>; out: Map<number, DutyStat> }>();
function withHand(s: AppState, st: Map<number, DutyStat>): Map<number, DutyStat> {
  const hand = s.dutyHand; if (!hand || !Object.keys(hand).length) return st;
  const hx = handExtras(s); const c = handCacheSt.get(hand); if (c && c.from === st && c.hx === hx) return c.out;
  const out = new Map(st); const mine = new Map<number, DutyStat>();
  for (const [ym, rows] of hx) rows.forEach((h, pid) => {
    let x = mine.get(pid);
    if (!x) { const x0 = st.get(pid) || emptyStat(); x = { ...x0, byKind: { ...x0.byKind }, hand: {}, handHol: 0, handM: {} }; mine.set(pid, x); out.set(pid, x); }
    for (const [k, n] of Object.entries(h.byKind)) x.byKind[k] = (x.byKind[k] || 0) + n;
    for (const [k, n] of Object.entries(h.byKey)) x.hand![k] = (x.hand![k] || 0) + n;
    x.total += h.total; x.hol += h.hol; x.handHol! += h.hol; x.handM![ym] = h;
  });
  const r = mine.size ? out : st;
  handCacheSt.set(hand, { from: st, hx, out: r });
  return r;
}
// «Μετρά για 1»: το σύνολο όποιου έχει απάντηση σε μέρα με 2+ υπηρεσίες μετρά τη μέρα μία φορά. Ξεχωριστό αντίγραφο ανά dutyOnce (η βάση της μέτρησης μένει όπως είναι)
const onceCache = new WeakMap<object, { from: Map<number, DutyStat>; cl: Cadre[] | undefined; out: Map<number, DutyStat> }>();
function withOnce(s: AppState, st: Map<number, DutyStat>): Map<number, DutyStat> {
  const once = s.dutyOnce; if (!once) return st;
  const c = onceCache.get(once); if (c && c.from === st && c.cl === s.cadreList) return c.out;
  const out = new Map(st); const done = new Map<number, DutyStat>();
  const ids = new Map<string, number>();
  for (const cd of s.cadreList || []) if (cd.pid != null) ids.set(onceKeyOfCadre(cd.id), cd.pid);
  const seen = new Set<string>();
  for (const d in once) for (const w of once[d]) {
    if (seen.has(w)) continue; seen.add(w);
    const pid = w.startsWith('c:') ? ids.get(w) : Number(w); const x0 = pid != null ? st.get(pid) : undefined; if (!x0) continue;
    let cut = 0; const days: ISODate[] = [];
    for (const dd of onceDays(once, w)) { let k = 0; for (const e of x0.log) if (e.d === dd) k++; if (k > 1) { cut += k - 1; days.push(dd); } }
    if (cut) { const x = { ...x0, total: x0.total - cut, once: days }; out.set(pid!, x); done.set(pid!, x); }
  }
  const r = done.size ? out : st;
  onceCache.set(once, { from: st, cl: s.cadreList, out: r });
  return r;
}
// Προηγούμενες υπηρεσίες (χωρίς ημερομηνία) προστίθενται στα σύνολα, όχι στο ημερολόγιο
const baseCache = new WeakMap<object, { from: Map<number, DutyStat>; out: Map<number, DutyStat> }>();
export const baseTotal = (b: Baseline | undefined) => (b ? Object.entries(b).reduce((a, [k, n]) => a + (k === 'hol' ? 0 : n || 0), 0) : 0);
function withBaseline(s: AppState, st: Map<number, DutyStat>): Map<number, DutyStat> {
  const base = s.baseline; if (!base || !Object.keys(base).length) return st;
  const c = baseCache.get(base); if (c && c.from === st) return c.out;
  const out = new Map(st);
  for (const [id, b] of Object.entries(base)) {
    const pid = Number(id); const x0 = st.get(pid) || emptyStat();
    const x: DutyStat = { ...x0, byKind: { ...x0.byKind } };
    for (const [k, n] of Object.entries(b)) if (k !== 'hol' && n) x.byKind[k] = (x.byKind[k] || 0) + n;
    x.total += baseTotal(b); x.hol += b.hol || 0;
    out.set(pid, x);
  }
  baseCache.set(base, { from: st, out });
  return out;
}
export const statOf = (s: AppState, pid: number) => dutyStats(s).get(pid) || emptyStat();
// Έλεγχος υπηρεσιών ανά μήνα (ym = 'YYYY-MM'): μόνο οι υπηρεσίες με ημερομηνία μέσα στον μήνα, χωρίς τις προηγούμενες (baseline)
export function monthStats(st: Map<number, DutyStat>, ym: string): Map<number, DutyStat> {
  const out = new Map<number, DutyStat>();
  for (const [pid, x] of st) {
    let m: DutyStat | null = null;
    for (const e of x.log) {
      if (e.d.slice(0, 7) !== ym) continue;
      if (!m) { m = emptyStat(); out.set(pid, m); }
      m.byKind[e.kind] = (m.byKind[e.kind] || 0) + 1; if (e.t) m.byKind[e.t] = (m.byKind[e.t] || 0) + 1;
      if (!(x.once && m.last === e.d && x.once.includes(e.d))) m.total++;   // «μετρά για 1»: η 2η υπηρεσία της μέρας δεν προστίθεται στο σύνολο
      if (e.h) { m.hol++; m.lastHol = e.d; }
      m.last = e.d; m.log.push(e);
    }
    const h = x.handM?.[ym];   // υπηρεσίες με το χέρι του μήνα (χωρίς ημερομηνία: όχι στο log)
    if (h) {
      if (!m) { m = emptyStat(); out.set(pid, m); }
      m.hand = h.byKey; m.handHol = h.hol; m.total += h.total; m.hol += h.hol;
      for (const k in h.byKind) m.byKind[k] = (m.byKind[k] || 0) + h.byKind[k];
    }
  }
  return out;
}
// Μήνες με υπηρεσίες (νεότερος πρώτος)
export const dutyMonths = (s: AppState): string[] => [...new Set([...Object.keys(s.guards).filter(d => Object.keys(s.guards[d] || {}).length), ...Object.keys(s.dutyLog || {}).filter(d => (s.dutyLog![d] || []).length)].map(d => d.slice(0, 7)))].sort().reverse();

// --------------------------- Αυτόματη συμπλήρωση (σειρά δικαιοσύνης, έρευνα §3.2) ---------------------------
// 1. Φίλτρο: όλοι οι κανόνες (καταστάσεις, δυνατότητα, ανάπαυση, ΣΚ μετά από ΣΚ).
// 2. Στις άοπλες θέσεις πηγαίνουν τελευταίοι όσοι χρειάζονται για να γεμίσουν οι κενές ένοπλες θέσεις της μέρας
//    (χωρίς αυτούς κάποια ένοπλη θα έμενε κενή). Όταν οι ένοπλοι περισσεύουν, ισχύει για όλους η σειρά δικαιοσύνης,
//    και ο ΕΑ/ΕΟ δεν μπαίνει πρώτος σε κάθε άοπλη θέση (ΣΒΕΝ, σχέδιο 11/10).
// 3. Αργία/ΣΚ: λιγότερες αργίες → παλιότερη τελευταία αργία. Καθημερινή: παλιότερη τελευταία υπηρεσία → λιγότερες υπηρεσίες.
// 4. Εναλλαγή υπηρεσιών (rotate): από όσους είναι η σειρά τους σήμερα, όποιος χρωστά αυτή την υπηρεσία. Μετά: λιγότερες
//    φορές στο ίδιο είδος θέσης.
// 5. Ισοπαλία: κλήρωση με σταθερό σπόρο την ημερομηνία (ίδια μέρα → ίδια πρόταση, όχι αλφαβητικά).
export function seedRank(date: ISODate, pid: number): number {
  let h = 2166136261;
  const str = date + ':' + pid;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
// share: πόσες υπηρεσίες του αναλογούν ως τη μέρα (μέρες που μπορούσε × ρυθμός της δύναμης)· adj: η διόρθωση της καθημερινής σειράς σε μέρες (fairMap)
export interface Fair { total: number; hol: number; byKind: Record<string, number>; byType: Record<string, number>; lastBefore: ISODate; lastHolBefore: ISODate; avg?: true; share?: number; adj?: number }
// Τύπος υπηρεσίας για την εναλλαγή: το είδος (θαλαμοφύλακας α΄ και β΄ πίνακα μαζί, σκοπιά, μαγειρεία…), κάθε δική σου
// υπηρεσία χωριστά («b:» + id, όπως στο «Ποιος κάνει τι»). Υπηρεσία χωρίς θέση (από Excel): το είδος της.
const typeIdx = new WeakMap<Settings, Map<string, string>>();
export function dutyType(s: AppState, k: string, kind: DutyKind): string {
  let m = typeIdx.get(s.settings);
  if (!m) { const own = new Set(allBlocks(s.settings).filter(b => b.custom).map(b => b.id)); m = new Map(allPosts(s.settings).map(p => [p.k, own.has(p.block) ? 'b:' + rootOf(s.settings, p.block) : p.kind])); typeIdx.set(s.settings, m); }
  return (k && m.get(k)) || kind;
}
// Οι νέοι ξεκινούν από τον μέσο όρο (rules.newAvg, Michael 1/11): όποιος μπήκε στη δύναμη τη μέρα inOn (νέα ΕΣΣΟ, μετάθεση) μετρά σαν να είχε
// κάνει όσες αργίες και υπηρεσίες ο μέσος όρος εκείνη τη μέρα, από τους άλλους της σειράς που ήταν ήδη εκεί (χωρίς inOn, ή με πιο παλιό inOn):
// μόνο οι υπηρεσίες τους πριν από την inOn και η βάση τους. Μία φορά ανά μέρα inOn, για όλους τους νέους (κρατιέται με τα σύνολα και τη σειρά).
const newAvgIdx = new WeakMap<Map<number, DutyStat>, WeakMap<Person[], Map<ISODate, { hol: number; total: number }>>>();
function newcomerAvg(s: AppState, inOn: ISODate): { hol: number; total: number } {
  const stats = dutyStats(s), pool = dutyPool(s);
  let byPool = newAvgIdx.get(stats); if (!byPool) { byPool = new WeakMap(); newAvgIdx.set(stats, byPool); }
  let byDay = byPool.get(pool); if (!byDay) { byDay = new Map(); byPool.set(pool, byDay); }
  let r = byDay.get(inOn);
  if (!r) {
    let n = 0, hol = 0, total = 0;
    for (const q of pool) {
      if (q.inOn && q.inOn >= inOn) continue;
      n++;
      const b = s.baseline?.[q.id]; if (b) { total += baseTotal(b); hol += b.hol || 0; }
      for (const h of Object.values(stats.get(q.id)?.handM || {})) if (h.on < inOn) { total += h.total; hol += h.hol; }   // με το χέρι: όσες γράφτηκαν πριν μπει ο νέος
      const sx = stats.get(q.id); let cd = '';
      for (const e of sx?.log || []) { if (e.d >= inOn) break; if (!sx!.once || e.d !== cd || !sx!.once.includes(e.d)) total++; cd = e.d; if (e.h) hol++; }
    }
    r = { hol: n ? hol / n : 0, total: n ? total / n : 0 }; byDay.set(inOn, r);
  }
  return r;
}
// Στοιχεία δικαιοσύνης ενός ατόμου για μια ημέρα: μετρά όλες τις υπηρεσίες εκτός από την ίδια την ημέρα
export function fairOf(s: AppState, pid: number, date: ISODate): Fair {
  const st = statOf(s, pid);
  const f: Fair = { total: 0, hol: 0, byKind: {}, byType: {}, lastBefore: '', lastHolBefore: '' };
  let cd = '';   // «μετρά για 1»: η 2η υπηρεσία της ίδιας μέρας δεν προστίθεται στο σύνολο
  for (const e of st.log) {
    if (e.d === date) continue;
    const kind = e.kind; const ty = dutyType(s, e.k, kind);
    if (!st.once || e.d !== cd || !st.once.includes(e.d)) f.total++;
    cd = e.d; f.byKind[kind] = (f.byKind[kind] || 0) + 1; f.byType[ty] = (f.byType[ty] || 0) + 1; if (ty !== kind && ty.startsWith('b:')) f.byKind[ty] = (f.byKind[ty] || 0) + 1;
    if (e.h) { f.hol++; if (e.d < date && e.d > f.lastHolBefore) f.lastHolBefore = e.d; }
    if (e.d < date && e.d > f.lastBefore) f.lastBefore = e.d;
  }
  const b = s.baseline?.[pid];
  if (b) { for (const [k, n] of Object.entries(b)) if (k !== 'hol' && n) { f.byKind[k] = (f.byKind[k] || 0) + n; f.byType[k] = (f.byType[k] || 0) + n; } f.total += baseTotal(b); f.hol += b.hol || 0; }
  // υπηρεσίες του μήνα με το χέρι (χωρίς ημερομηνία: μετρούν στα σύνολα και στο είδος, όχι στο «τελευταία»)
  if (st.hand) {
    for (const h of Object.values(st.handM || {})) { for (const [k, n] of Object.entries(h.byKind)) f.byKind[k] = (f.byKind[k] || 0) + n; f.total += h.total; f.hol += h.hol; }
    for (const [k, n] of Object.entries(st.hand)) f.byType[k] = (f.byType[k] || 0) + n;
  }
  if (s.rules.newAvg && pid > 0) {
    const inOn = personMap(s.people).get(pid)?.inOn;
    if (inOn && inOn <= date) { const a = newcomerAvg(s, inOn); f.total += a.total; f.hol += a.hol; f.avg = true; }
  }
  return f;
}
// Με ποιο σύνολο συγκρίνονται στη σειρά: το είδος της θέσης, ή η ίδια η δική σου υπηρεσία («b:» + id)
export const fairKey = (s: AppState, x: Pick<Post, 'k' | 'kind'>): string => { const t = dutyType(s, x.k, x.kind); return t.startsWith('b:') ? t : x.kind; };
// Μέρα ως αριθμός (για αφαιρέσεις)· χωρίς μέρα: πολύ παλιά
const dayNum = (d: ISODate | undefined) => (d ? Date.parse(d) / 864e5 : -1e6);
// Μέρες υπηρεσίας που «αναλογούν» (Michael, 1/11): κάθε μέρα, από την πρώτη υπηρεσία του ημερολογίου (ή την inOn του νέου, εκτός
// αν ξεκινά από τον μέσο όρο: τότε από την αρχή, όπως το σύνολό του) ως τη μέρα, χωρίς όσες μέρες δεν έκανε υπηρεσία (άδεια,
// νοσοκομείο, ΕΥ, ΣΤΕΠ…· όχι έξοδος/ΔΝ, όχι ποινή που αιτείται), χωρίς επικαλύψεις.
function availDays(s: AppState, pid: number, from: ISODate, date: ISODate): number {
  const n = daysBetween(from, date) - 1; if (n <= 0) return 0;
  const last = addDays(date, -1); const iv: [number, number][] = [];
  for (const x of statusesOf(live(s), pid)) {
    if (!noDutyOf(x, s.settings.lists) || TYPES[x.type].cat === 'out' || x.pending) continue;
    const a = x.from > from ? x.from : from, b = x.open || x.to >= date ? last : x.to;
    if (a <= b) iv.push([dayNum(a), dayNum(b)]);
  }
  iv.sort((p, q) => p[0] - q[0]);
  let off = 0, end = -Infinity;
  for (const [a, b] of iv) { if (b <= end) continue; off += b - Math.max(a, end + 1) + 1; end = b; }
  return Math.max(0, n - off);
}
// Η σειρά δικαιοσύνης για μια μέρα: τα στοιχεία όλων, και στην καθημερινή η διόρθωση «πόσες αναλογούν» (Michael, 1/11).
// Η σειρά «παλιότερη τελευταία υπηρεσία» αφήνει όσους είχαν άδεια ή κατάσταση να μένουν πίσω στο σύνολο: adj = μέρες
// της θέσης × (σύνολο − όσες αναλογούν), ως ±2, προστίθεται στην τελευταία υπηρεσία. Όσοι έκαναν λιγότερες από όσες αναλογούν
// μπαίνουν νωρίτερα, όσοι περισσότερες αργότερα. L = όσοι στη σειρά ανά θέση (πόσες μέρες περιμένει ο καθένας).
// Ματιά μπροστά (Michael, 3/12: «ίδιος αριθμός για όλους», και στη συμπλήρωση της μίας μέρας): για κάθε στρατιώτη ο στόχος του μήνα (ίσος για
// όλους, ως όσες μέρες μπορεί) και οι μέρες του μήνα που μπορεί (monthPlan). Μόνο η σειρά αλλάζει, κανένας κανόνας.
export interface FillPlan { dates: ISODate[]; m: Map<number, { target: number; days: ISODate[] }> }   // ο μήνας: στόχος και μέρες που μπορεί ο καθένας
export function fairMap(s: AppState, people: Person[], date: ISODate, plan?: FillPlan | null): Map<number, Fair & { pid: number }> {
  const fair = new Map(people.map(p => [p.id, { ...fairOf(s, p.id, date), pid: p.id }]));
  if (!fair.size) return fair;
  let start = date;
  for (const d in s.guards) if (d < start && Object.keys(s.guards[d]).length) start = d;
  const dl = s.dutyLog || NO_LOG; for (const d in dl) if (d < start && dl[d].length) start = d;
  const pm = personMap(s.people); const av = new Map<number, number>(); let sumT = 0, sumA = 0;
  for (const f of fair.values()) {
    const inOn = pm.get(f.pid)?.inOn; const from = inOn && inOn > start && !f.avg ? inOn : start;
    const a = availDays(s, f.pid, from, date); av.set(f.pid, a); sumT += f.total; sumA += a;
  }
  if (!sumA) return fair;
  const r = sumT / sumA; const L = fair.size / (postsOf(s.settings).length || 1);
  for (const f of fair.values()) { f.share = r * av.get(f.pid)!; f.adj = L * Math.max(-2, Math.min(2, f.total - f.share)); }
  if (plan) planAdj(s, fair, date, plan, L);
  return fair;
}
// Ματιά μπροστά (Michael, 3/12: «ίδιος αριθμός για όλους»). Η συμπλήρωση μέρα τη μέρα δεν ξέρει ότι αργότερα λίγοι θα κρατούν όλες τις
// θέσεις (π.χ. όταν ένα γκρουπ φύγει για άδεια): όσοι μένουν έχουν ήδη κάνει το μερίδιό τους και φτάνουν το όριο, ενώ όσοι φεύγουν έκαναν
// λίγες. Για κάθε μήνα (ίδιο σε κάθε συμπλήρωση: μίας μέρας, ΠΣΚ, «Συμπλήρωση μήνα», «Επόμενος»): οι μέρες του μήνα που μπορεί ο καθένας (καταστάσεις και ώρες τους, εξαιρέσεις, δυνατότητα
// υπηρεσιών, Σ.Ι., αναχώρηση από τη δύναμη) και ένας ίσος στόχος για όλους, ως όσες μέρες μπορεί ο καθένας. Οι μόνιμοι Λ/Υ-Δ/Υ και
// οι θέσεις «Μόνο στελέχη» δεν μετρούν. Η σειρά κάθε μέρας το χρησιμοποιεί (planAdj)· οι κανόνες μένουν ίδιοι.
export function monthPlan(s: AppState, dates: ISODate[]): FillPlan | null {
  if (dates.length < 2) return null;
  const fx = fixedIds(s); const fk = s.settings.fixed || {}; const co = cadreOnlyOf(s.settings);
  const people = dutyPool(s).filter(p => !fx.has(p.id)); if (!people.length) return null;
  const st = live(s); const lists = s.settings.lists;
  // ανά μέρα: οι θέσεις που γεμίζουν οι στρατιώτες, σε ομάδες με ίδιους ελέγχους (υπηρεσία, είδος, οπλισμός, ώρες)
  const day = new Map<ISODate, { n: number; cls: Post[]; sn: number; sc: Post[] }>();
  for (const d of dates) {
    const ps = postsOn(s.settings, d).filter(x => !co.has(x.k) && !(fk[x.k] && fx.has(fk[x.k]!)));
    const cls = new Map<string, Post>(); for (const x of ps) { const key = [x.block, x.kind, x.armed, x.hrs, x.rot, x.cyc].join('|'); if (!cls.has(key)) cls.set(key, x); }
    const sp = ps.filter(x => x.only); const sc = new Map<string, Post>(); for (const x of sp) { const key = [x.block, x.kind, x.hrs, x.rot, x.cyc].join('|'); if (!sc.has(key)) sc.set(key, x); }
    day.set(d, { n: ps.length, cls: [...cls.values()], sn: sp.length, sc: [...sc.values()] });
  }
  const m: FillPlan['m'] = new Map(); const free = new Map<ISODate, number>();
  for (const p of people) {
    const days: ISODate[] = [];
    for (const d of dates) {
      if (leavingBlock(s, d, p.id)) continue;
      if (day.get(d)!.cls.some(x => !dutyBlock(st, d, p.id, x, lists) && !capBlock(s, d, p.id, x))) { days.push(d); free.set(d, (free.get(d) || 0) + 1); }
    }
    m.set(p.id, { target: 0, days });
  }
  // θέσεις που μπορούν να γεμίσουν: ως όσοι μπορούν εκείνη τη μέρα
  let seats = 0; for (const d of dates) seats += Math.min(day.get(d)!.n, free.get(d) || 0);
  // πόσες μπορεί το πολύ ο καθένας: οι μέρες του, με την ανάπαυση ανάμεσα (ανάπαυση 1 = μία μέρα στις δύο)
  const most = (e: { days: ISODate[] }) => e.days.length / ((s.rules.restDays || 0) + 1);
  // λίγοι για τις θέσεις (όλοι θα κάνουν όσες μπορούν): δεν έχει τι να μοιράσει, η σειρά μένει όπως πάντα
  let cap = 0; for (const e of m.values()) cap += most(e); if (cap <= seats) return null;
  // «Αυστηρά άοπλη» υπηρεσία (Michael, 3/12): οι θέσεις της μετρούν χωριστά. Κάθε μέρα όσες τις καλύπτουν ελεύθεροι άοπλοι (το λιγότερο από
  // τις θέσεις και τους ελεύθερους άοπλους) μοιράζονται ίσα στους άοπλους (ίδια μέθοδος, με την ανάπαυση)· ο ίσος στόχος λ λύνεται στις
  // υπόλοιπες θέσεις, και ο στόχος ενός άοπλου = το μερίδιό του στις αυστηρές + λ (ως όσες μπορεί). Χωρίς τέτοια υπηρεσία όπως πριν.
  const share = new Map<number, number>();
  if (dates.some(d => day.get(d)!.sn)) {
    const sdays = new Map<number, number>(); let covered = 0;
    for (const d of dates) {
      const { sn, sc } = day.get(d)!; if (!sn) continue;
      const u = people.filter(p => !leavingBlock(s, d, p.id) && isUnarmed(s, d, p.id) && sc.some(x => !dutyBlock(st, d, p.id, x, lists) && !capBlock(s, d, p.id, x)));
      covered += Math.min(sn, u.length); for (const p of u) sdays.set(p.id, (sdays.get(p.id) || 0) + 1);
    }
    const rest = (s.rules.restDays || 0) + 1; let a = 0, b = dates.length;
    for (let i = 0; i < 40; i++) { const mid = (a + b) / 2; let sum = 0; for (const n of sdays.values()) sum += Math.min(n / rest, mid); if (sum > covered) b = mid; else a = mid; }
    for (const [id, n] of sdays) share.set(id, Math.min(n / rest, a, most(m.get(id)!)));
    seats -= covered;
  }
  // ίσος στόχος λ, ως όσες μπορεί ο καθένας: Σ min(όσες μπορεί, λ) = θέσεις (ο άοπλος: όσες μπορεί μείον το μερίδιό του στις αυστηρές)
  let lo = 0, hi = dates.length;
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; let sum = 0; for (const [id, e] of m) sum += Math.min(most(e) - (share.get(id) || 0), mid); if (sum > seats) hi = mid; else lo = mid; }
  for (const [id, e] of m) e.target = Math.min(most(e), (share.get(id) || 0) + lo);
  return { dates, m };
}

// Το σχέδιο του μήνα της μέρας. Δεν εξαρτάται από τις θέσεις (μόνο από άτομα, καταστάσεις, δυνατότητες, ρυθμίσεις, κανόνες): μία φορά ανά μήνα
// όσο αυτά δεν αλλάζουν, και η συμπλήρωση πολλών ημερών το ξαναβρίσκει έτοιμο
const planIdx = new WeakMap<Status[], { people: Person[]; caps: AppState['caps']; settings: Settings; rules: Rules; m: Map<string, FillPlan | null> }>();
export function planFor(s: AppState, date: ISODate): FillPlan | null {
  let c = planIdx.get(s.statuses);
  if (!c || c.people !== s.people || c.caps !== s.caps || c.settings !== s.settings || c.rules !== s.rules) { c = { people: s.people, caps: s.caps, settings: s.settings, rules: s.rules, m: new Map() }; planIdx.set(s.statuses, c); }
  const ym = date.slice(0, 7); if (c.m.has(ym)) return c.m.get(ym)!;
  const dates: ISODate[] = []; for (let d = ym + '-01'; d.slice(0, 7) === ym; d = addDays(d, 1)) dates.push(d);
  const p = monthPlan(s, dates); c.m.set(ym, p); return p;
}
// Ματιά μπροστά: need = πόσες λείπουν ως τον στόχο, rem = μέρες που μπορεί από σήμερα ως το τέλος. Όποιος χρειάζεται περισσότερες από
// τον μέσο ρυθμό (u) στις μέρες που του μένουν (π.χ. φεύγει για άδεια αργότερα) μπαίνει νωρίτερα, όποιος λιγότερες αργότερα.
// Ίδια μονάδα με το adj: μέρες της θέσης (L) ανά υπηρεσία, ως ±PLAN_MAX.
const PLAN_MAX = 4;
function planAdj(s: AppState, fair: Map<number, Fair & { pid: number }>, date: ISODate, plan: FillPlan, L: number) {
  const done = new Map<number, number>();
  for (const d of plan.dates) { const g = s.guards[d]; if (g) for (const k in g) done.set(g[k], (done.get(g[k]) || 0) + 1); }
  const rows: { f: Fair & { pid: number }; need: number; rem: number }[] = []; let need = 0, rem = 0;
  for (const f of fair.values()) {
    const e = plan.m.get(f.pid); if (!e) continue;
    let r = 0; for (const d of e.days) if (d >= date) r++;
    const n = e.target - (done.get(f.pid) || 0); rows.push({ f, need: n, rem: r });
    if (r) { need += Math.max(0, n); rem += r; }
  }
  const u = rem ? need / rem : 0;
  // προστίθεται στη διόρθωση «αναλογούν» (όλοι οι μήνες), δεν την αντικαθιστά: η δικαιοσύνη ανάμεσα στους μήνες μένει όπως ήταν
  for (const x of rows) x.f.adj = (x.f.adj || 0) - L * Math.max(-PLAN_MAX, Math.min(PLAN_MAX, x.need - x.rem * u));
}
export function fairCompare(h: boolean, kind: string, date: ISODate) {
  const seed = new Map<number, number>(); const sr = (pid: number) => { let v = seed.get(pid); if (v === undefined) { v = seedRank(date, pid); seed.set(pid, v); } return v; };
  return (a: Fair & { pid: number }, b: Fair & { pid: number }) =>
    // καθημερινή (Michael, 17/10): πρώτα οι μέρες χωρίς υπηρεσία (διορθωμένες με όσες αναλογούν), μετά το σύνολο, μετά οι αργίες· ΣΚ/αργία: οι αργίες
    (h ? a.hol - b.hol || a.lastHolBefore.localeCompare(b.lastHolBefore) : dayNum(a.lastBefore) + (a.adj || 0) - dayNum(b.lastBefore) - (b.adj || 0) || a.total - b.total || a.hol - b.hol) ||
    (a.byKind[kind] || 0) - (b.byKind[kind] || 0) || sr(a.pid) - sr(b.pid);
}
// rooms (Michael, 13/11): μόνο για αυτή τη συμπλήρωση, παίρνει μόνο όσους είναι σε αυτούς τους θαλάμους (κενό = όλοι).
// Η σειρά δικαιοσύνης μετριέται όπως πάντα σε όλη τη δύναμη· οι μόνιμοι Λ/Υ-Δ/Υ μπαίνουν όπως πάντα.
export function fillDay(s: AppState, date: ISODate, rooms?: readonly number[] | null, only?: ReadonlySet<string> | null): { guards: Guards; n: number; empty: string[]; warn: string[]; cadreList?: Cadre[] } {
  autoFill++; try { return fillDay0(s, date, rooms, only); } finally { autoFill--; limitGate = null; limitOff = false; }
}
function fillDay0(s: AppState, date: ISODate, rooms?: readonly number[] | null, only?: ReadonlySet<string> | null): { guards: Guards; n: number; empty: string[]; warn: string[]; cadreList?: Cadre[] } {
  const g: Record<string, number> = { ...(s.guards[date] || {}) };
  // ένα δικό της αντίγραφο του ημερολογίου, όπου αλλάζει μόνο η μέρα (όχι νέο αντίγραφο όλου του έτους σε κάθε θέση)
  const wg: Guards = { ...s.guards, [date]: { ...g } };
  let work: AppState = { ...s, guards: wg };
  const setDay = () => { wg[date] = { ...g }; work = { ...work, guards: wg }; };
  // ΕΠΟΠ/ΟΒΑ: μόνο με το χέρι (εκτός αν είναι ο μόνιμος Λ/Υ ή Δ/Υ)
  const pool = dutyPool(s); const all = activePeople(s);
  const fair = fairMap(s, pool, date, planFor(s, date));   // ματιά μπροστά στον μήνα (Michael, 3/12)
  const people0 = rooms?.length ? pool.filter(p => p.room != null && rooms.includes(p.room)) : pool;
  // όριο υπηρεσιών (Michael, 24/11): όσοι το έφτασαν δεν μπαίνουν όσο υπάρχει άλλος (ruleBlock: limitBlock)· χωρίς όριο, τίποτα δεν αλλάζει
  const over = new Map<number, { n: number; max: number }>();
  if (limitsOn(s)) {
    const cnt = new Map<number, number>();
    for (const p of pool) { const l = dutyLimitOf(s.rules, p); if (!l) continue; const n = dutyCount(s, date, p.id, l.per); cnt.set(p.id, n); if (n >= l.max) over.set(p.id, { n, max: l.max }); }
    limitGate = cnt.size ? { date, n: cnt } : null;
  }
  const people = over.size ? people0.filter(p => !over.has(p.id)) : people0;
  // το ευρετήριο της βάσης κοινό (όχι αντίγραφο κάθε συνόλου)· αντίγραφο μόνο για όσους μπαίνουν σήμερα
  const idx = new Map(dutyIndexOf(s)); const own = new Set<number>();
  const mark = (id: number) => { if (!own.has(id)) { own.add(id); idx.set(id, new Set(idx.get(id) || [])); } idx.get(id)!.add(date); };
  const unmark = (id: number) => { if (own.has(id)) idx.get(id)!.delete(date); };
  let n = 0; const skNone = new Set<string>();
  // θέσεις μόνο για στελέχη: οι στρατιώτες δεν τις αγγίζουν (γεμίζουν παρακάτω από το πρόγραμμα στελεχών)
  const dayPosts = postsOn(s.settings, date); const co0 = cadreOnlyOf(s.settings);
  // υπηρεσία μόνο για στελέχη εκτός ημερομηνιών (BlockDef.from/to): δεν γεμίζει εκείνη τη μέρα
  const co = dayPosts === postsOf(s.settings) ? co0 : new Map([...co0].filter(([k]) => dayPosts.some(x => x.k === k))); const posts0 = co.size ? dayPosts.filter(x => !co.has(x.k)) : dayPosts;
  // only («Επόμενη ομάδα», Michael, 3/12): γεμίζουν μόνο αυτές οι θέσεις, οι άλλες μένουν όπως είναι
  const posts = only ? posts0.filter(x => only.has(x.k)) : posts0;
  // 1. οι μόνιμοι Λ/Υ και Δ/Υ μπαίνουν πάντα στην κενή θέση (Michael, 18/10), και παρά τους κανόνες (ανάπαυση, ΣΚ, μέρες
  // χωρίς υπηρεσία, «Τι κάνει»), με προειδοποίηση. Όχι μόνο όταν τον κρατά κατάσταση (άδεια, ΕΥ…) ή είναι ήδη σε άλλη θέση:
  // τότε η θέση γεμίζει με τη σειρά, όπως όλες, και η προειδοποίηση λέει γιατί.
  const fixedWarn: string[] = []; const pm0 = personMap(s.people);
  for (const x of posts) {
    const f = s.settings.fixed?.[x.k];
    if (g[x.k] || !f || !all.some(p => p.id === f)) continue;
    const who = 'Μόνιμος ' + x.label + ' ' + shortName(pm0.get(f)!);
    // «Ήδη σε άλλη θέση» κρίνεται χωριστά: άλλος λόγος (μέρα χωρίς υπηρεσία, εξαίρεση, όριο) δεν το κρύβει, ώστε να μη μπει δύο φορές
    const st = dutyBlock(live(work), date, f, x, s.settings.lists) || monthBlock(work, date, f, idx) || leavingBlock(work, date, f) || alreadyOn(work, date, f, x.k);
    if (st) { fixedWarn.push(who + ': δεν μπήκε (' + st + ')'); continue; }
    const r = guardUnavailable(work, date, f, x.k, idx);
    g[x.k] = f; n++; setDay(); mark(f);
    if (r) fixedWarn.push(who + ': μπήκε παρά τον κανόνα (' + r + ')');
    // όριο υπηρεσιών (Michael, 25/11: «όπως τώρα + ειδοποίηση»): ο μόνιμος μπαίνει κάθε μέρα, και η ενέργεια λέει ότι πέρασε το όριο
    const fl = dutyLimitOf(s.rules, pm0.get(f));
    if (fl && !limited(pm0.get(f)!, s.settings.lists)) { const c = (limitGate?.date === date ? limitGate.n.get(f) : undefined) ?? dutyCount(s, date, f, fl.per, idx); if (c >= fl.max) fixedWarn.push(who + ': μπήκε πάνω από το όριο υπηρεσιών (' + (c + 1) + ' από ' + fl.max + ')'); }
  }
  const fixed = fixedIds(s); const memo = new Map<string, number[]>(); const strict = !!s.rules.strictUnarmed;
  // «Ίδια άτομα για X μέρες»: από τη 2η μέρα της περιόδου κάθε θέση παίρνει την ομάδα της, αν μπορεί εκείνη τη μέρα· αλλιώς μένει για τη σειρά δικαιοσύνης (αντικαταστάτης μόνο για τη μέρα).
  // Ο μόνιμος της θέσης προηγείται. Δεν μπαίνουν στο mine: η επιδιόρθωση δεν τους μετακινεί.
  for (const x of posts) {
    if (g[x.k] || !x.stay || s.settings.fixed?.[x.k]) continue;
    const pid = stayTeam(work, x, date); if (!pid || fixed.has(pid) || over.has(pid) || !people.some(p => p.id === pid)) continue;
    if (guardUnavailable(work, date, pid, x.k, idx) || seatlessOn(work, date, pid) || lastResort(live(s), date, pid, x, s.settings.lists) || statusWarn(s, date, pid) || (strict && skBar(x) && isUnarmed(s, date, pid))) continue;
    g[x.k] = pid; n++; setDay(); mark(pid);
  }
  const mine = new Set<string>();   // οι θέσεις που γέμισε αυτή η συμπλήρωση (μόνο αυτές μετακινούνται στην επιδιόρθωση)
  // «Αυστηρά Άοπλοι»: πρώτα οι θέσεις όπου μπαίνουν οι άοπλοι (μαγειρεία, 2ο-3ο, 1ο-4ο νούμερο), μετά όλες οι άλλες
  const tiers = strictKeys(s.rules);
  const order0 = strict ? [...posts].sort((a, b) => strictTier(a, tiers) - strictTier(b, tiers)) : posts;
  // «Αυστηρά άοπλη» υπηρεσία (Michael, 3/12): οι θέσεις της γεμίζουν πρώτες (μετά τους μόνιμους), ώστε οι άοπλοι να μη χρησιμοποιηθούν πρώτα αλλού (μαγειρεία κ.λπ.)
  const order = order0.some(x => x.only) ? [...order0.filter(x => x.only), ...order0.filter(x => !x.only)] : order0;
  for (const x of order) {
    if (g[x.k]) continue;
    const list = candidates(work, date, x, people, fair, idx, fixed, memo);
    const cand = strict ? strictPick(work, date, x, list, people, idx, fixed, memo) : list[0];
    if (!cand) { if (strict && skBar(x) && list.length) skNone.add(x.k); continue; }
    g[x.k] = cand.id; n++; mine.add(x.k); setDay(); mark(cand.id);
  }
  n += repair(s, date, g, mine, order, people, fair, idx, fixed);
  if (s.rules.rotate !== false) balanceNums(s, date, g, mine, posts, idx);
  if (strict) strictTopUp(s, date, g, mine, order, people, fair, idx, fixed, mark, unmark);
  // αργία: θέσεις που κανείς δεν μπορούσε να πάρει επειδή όλοι είχαν κάνει αργία πρόσφατα (Michael, 1/11: «γεμίζει με ειδοποίηση»)
  const holWarn: string[] = []; let nHol = s.rules.noConsecHol && isHol(s.settings, date) ? fillAfterHoliday(s, date, g, mine, order, people, fair, idx, fixed, strict, mark) : 0;
  n += nHol;
  // όριο υπηρεσιών: θέσεις που έμειναν κενές επειδή όλοι όσοι μπορούσαν είχαν φτάσει το όριο: μπαίνει όποιος είναι λιγότερο πάνω από το όριο, με ειδοποίηση
  const limWarn: string[] = [];
  const cap = over.size ? people0.filter(p => over.has(p.id)) : [];
  if (cap.length && order.some(x => !g[x.k])) {
    let put: number[] = [];
    limitOff = true;
    try {
      put = fillOverLimit(s, date, g, mine, order, cap, over, fair, idx, fixed, strict, mark);
      // αργία και όριο μαζί (έλεγχος δικαιοσύνης 4/12): όσες θέσεις μένουν κενές επειδή όλοι είχαν και αργία πρόσφατα και το όριο,
      // παίρνουν όποιον είναι λιγότερο πάνω από το όριο, με τις δύο ειδοποιήσεις· αλλιώς έμεναν κενές χωρίς καμία ειδοποίηση
      if (s.rules.noConsecHol && isHol(s.settings, date) && order.some(x => !g[x.k])) {
        const both = fillOverLimit({ ...s, rules: { ...s.rules, noConsecHol: false } }, date, g, mine, order, cap, over, fair, idx, fixed, strict, mark);
        put = [...put, ...both]; nHol += both.length;
      }
    } finally { limitOff = false; }
    n += put.length;
    if (put.length) limWarn.push(dm(date) + ': ' + (put.length === 1 ? 'μπήκε 1' : 'μπήκαν ' + put.length) + ' πάνω από το όριο υπηρεσιών (' + put.map(pid => shortName(pm0.get(pid)!) + ' ' + (over.get(pid)!.n + 1) + ' από ' + over.get(pid)!.max).join(', ') + ')');
  }
  if (nHol) holWarn.push(dm(date) + ': ' + (nHol === 1 ? 'μπήκε 1 που είχε' : 'μπήκαν ' + nHol + ' που είχαν') + ' κάνει αργία πρόσφατα (δεν έφταναν οι υπόλοιποι)');
  // μονάδα: 2η υπηρεσία όποιου έχει ήδη σήμερα, μόνο για θέσεις που έμειναν κενές (όλοι πήραν πρώτα μία)
  const restWarn: string[] = [];
  if (twoMode(s) !== 'never') {
    let n2 = 0;
    secondOn = true; try { n2 = secondPass(s, date, g, mine, order, people, fair, idx, fixed, strict, mark); } finally { secondOn = false; }
    n += n2;
    // λίγα άτομα σήμερα (κάποιος πήρε 2η υπηρεσία): ισορροπία με μία υπηρεσία χωρίς ανάπαυση (Michael, 4/12)
    if (n2) { const rb = restBalance(s, date, g, mine, order, people, fair, idx, fixed, strict, mark, unmark); if (rb) restWarn.push(rb); }
  }
  // θέσεις μόνο για στελέχη (Michael, 24/11): ίδιοι κανόνες και ίδια δικαιοσύνη με το πρόγραμμα στελεχών· όποιος δεν είχε ακόμα αριθμό θέσης τον παίρνει εδώ
  const coWarn: string[] = []; const coEmpty: string[] = []; let cadreList: Cadre[] | undefined;
  if (co.size && !rooms?.length && !only) {
    const r = cadreFiller ? cadreFiller({ ...s, guards: { ...s.guards, [date]: g } }, date) : { put: [], empty: [...co].filter(([k]) => !g[k]).map(([k, v]) => ({ k, group: v.group })), extra: [] };
    let cl = s.cadreList || [];
    for (const x of r.put.filter(y => co.has(y.k))) {
      let c = cl.find(y => y.id === x.cid); if (!c) continue;
      if (c.pid == null) { const np = nextCadrePid(cl); const c0 = c; c = { ...c0, pid: np }; cl = cl.map(y => (y === c0 ? c! : y)); cadreList = cl; }
      g[x.k] = c.pid!; n++;
    }
    const nm = (cid: string) => { const c = cl.find(y => y.id === cid); return c ? [c.last, c.first].filter(Boolean).join(' ') : '?'; };
    for (const x of r.extra.filter(y => co.has(y.k))) coWarn.push(dm(date) + ': ' + co.get(x.k)!.label + ': ' + nm(x.cid) + ' μπήκε πάνω από το όριο (μέσα στο έξτρα «αν χρειαστεί»)');
    for (const x of r.empty.filter(y => co.has(y.k))) { coEmpty.push(x.k); coWarn.push(dm(date) + ': ' + co.get(x.k)!.label + ': κανένα στέλεχος ' + (x.group ? 'της ομάδας δεν μπορεί' : 'δεν έχει οριστεί ομάδα')); }
  }
  // κενές θέσεις και «χωρίς άλλη επιλογή» όπως έμειναν μετά την επιδιόρθωση
  const fin: AppState = { ...s, guards: { ...s.guards, [date]: g } };
  const pm = pm0; const empty: string[] = []; const warn: string[] = [...fixedWarn, ...holWarn, ...limWarn, ...restWarn, ...coWarn];
  for (const x of order) {
    const pid = g[x.k];
    if (!pid) { empty.push(x.k); if (skNone.has(x.k)) warn.push(x.label + ': ' + STRICT_SK); else { const w = emptyWhy(fin, date, x, idx); if (w) warn.push(w); } continue; }
    if (!mine.has(x.k)) continue;
    if (strictOnly(s, date, pid, x)) warn.push(x.label + ': μπήκε ένοπλος, κανένας άοπλος ελεύθερος');
    const lr = lastResort(live(s), date, pid, x, s.settings.lists) || statusWarn(s, date, pid) || secondDuty(fin, date, pid, x.k); if (lr) warn.push(shortName(pm.get(pid)!) + ' (' + x.label + '): ' + lr);
    // και όταν η 2η υπηρεσία είναι η ίδια θέση ομάδας που συνεχίζει αύριο (έλεγχος δικαιοσύνης 4/12: 30 περιπτώσεις χωρίς ειδοποίηση)
    const so = stayOnward(fin, date, g, pid, x.k) || (x.stay && (stayPos(x.stay, date)?.n ?? 0) < (stayPos(x.stay, date)?.days ?? 0) && Object.keys(g).some(k => k !== x.k && g[k] === pid) ? x : null); if (so) warn.push(shortName(pm.get(pid)!) + ' (' + x.label + '): είναι στην ομάδα «Ίδια άτομα» ' + (so.code || so.label) + ' και αύριο (δεν υπήρχε άλλος)');
    // «Ίδια άτομα»: μπήκε κάποιος που δεν μένει όλη την περίοδο (δεν υπήρχε άλλος ελεύθερος): ⚠ και αντικαταστάτης μόνο τις μέρες που λείπει
    if (x.stay && stayPos(x.stay, date)?.n === 1) {
      const f = stayFree(fin, x, date, pid);
      if (f.n < f.days.length) warn.push(dow(date) + ' ' + dm(date) + ' · ' + (x.code || x.label) + ': ' + shortName(pm.get(pid)!) + ' μένει ' + (f.until ? 'μόνο ως ' + f.until : 'μόνο ' + f.n + ' από ' + f.days.length + ' μέρες') + ' (κανείς άλλος ελεύθερος και τις ' + f.days.length + ' μέρες)');
      if (f.hol) warn.push(dow(date) + ' ' + dm(date) + ' · ' + (x.code || x.label) + ': ' + shortName(pm.get(pid)!) + ' ' + f.hol + ' (κανείς άλλος ελεύθερος)');
    }
  }
  empty.push(...coEmpty);
  return { guards: { ...s.guards, [date]: g }, n, empty, warn, ...(cadreList ? { cadreList } : {}) };
}
// Επιδιόρθωση μετά την πρώτη σειρά (που κρατά τη σειρά δικαιοσύνης και τα «Αυστηρά Άοπλοι»). Η πρώτη σειρά διαλέγει μία
// θέση τη φορά και μπορεί να αφήσει θέση κενή, ή να βάλει κάποιον «μόνο αν δεν υπάρχει άλλος», ενώ υπάρχει πλήρης έγκυρη
// ανάθεση (π.χ. ο Ι1 στη σκοπιά και η ΤΑΕ κενή, ενώ ο Ι3 ΜΕ ΟΠΛΟ που δεν κάνει ΤΑΕ μπορούσε να πάει σκοπιά). Για κάθε
// τέτοια θέση ψάχνει μια μικρή αλυσίδα (ως 3 άτομα) ανάμεσα σε όσους έβαλε αυτή η συμπλήρωση: κάποιος πάει στη θέση, τη
// δική του την παίρνει άλλος, και στο τέλος μπαίνει κάποιος χωρίς θέση σήμερα, πάντα με τη σειρά δικαιοσύνης. Κανόνας δεν
// παραβαίνεται· οι θέσεις που έβαλες με το χέρι και οι μόνιμοι Λ/Υ-Δ/Υ δεν μετακινούνται. Πόσες θέσεις γέμισαν επιπλέον.
function repair(s: AppState, date: ISODate, g: Record<string, number>, mine: Set<string>, posts: Post[], people: Person[], fair: Map<number, Fair & { pid: number }>, idx: Map<number, Set<ISODate>>, fixed: Set<number>): number {
  const lists = s.settings.lists; const strict = !!s.rules.strictUnarmed; const h = isHol(s.settings, date);
  const lr = (pid: number, x: Post) => !!(lastResort(live(s), date, pid, x, lists) || statusWarn(s, date, pid) || strictOnly(s, date, pid, x));
  const okMemo = new Map<string, boolean>(); const pm = personMap(s.people);
  // μπαίνει στη θέση (χωρίς να μετράμε πού είναι σήμερα: αυτό το ξέρει η αλυσίδα)
  const ok = (pid: number, x: Post) => {
    const key = pid + '|' + x.k; let v = okMemo.get(key);
    if (v == null) { v = !fixed.has(pid) && !(x.kind === 'ly' && pm.get(pid)?.post) && !dutyBlock(live(s), date, pid, x, lists) && !capBlock(s, date, pid, x) && !seatlessOn(s, date, pid) && !ruleBlock(s, date, pid, idx, x.k) && !(strict && skBar(x) && isUnarmed(s, date, pid)); okMemo.set(key, v); }
    return v;
  };
  const byFair = (x: Post) => { const cmp = fairCompare(h, fairKey(s, x), date); return (a: number, b: number) => cmp(fair.get(a)!, fair.get(b)!); };
  let free = new Map<string, number[]>();   // ανά θέση: όσοι δεν έχουν θέση σήμερα και μπαίνουν, με τη σειρά δικαιοσύνης
  const freeFor = (x: Post) => {
    let l = free.get(x.k);
    if (!l) { const busy = new Set(Object.values(g)); l = people.filter(p => !busy.has(p.id) && ok(p.id, x)).map(p => p.id).sort(byFair(x)); free.set(x.k, l); }
    return l;
  };
  let added = 0;
  const tryFill = (x: Post, better: boolean): boolean => {
    const cur = better ? g[x.k] : undefined;
    // στο τέλος της αλυσίδας: κάποιος χωρίς θέση σήμερα (ή αυτός που φεύγει από τη x, όταν τη θέλουμε για άλλον)
    const refill = (y: Post, not: number[]) => {
      const l = [...freeFor(y), ...(cur != null && ok(cur, y) ? [cur] : [])].filter(p => !not.includes(p) && (!better || !lr(p, y)));
      return l.sort(byFair(y))[0];
    };
    const moves = (pid: number, y: Post) => ok(pid, y) && !lr(pid, y);
    const done = (a: [string, number][]) => { if (!better) added++; for (const [k, p] of a) g[k] = p; mine.add(x.k); free = new Map(); return true; };
    if (better) { const u = refill(x, cur != null ? [cur] : []); if (u != null) return done([[x.k, u]]); }
    const mov = posts.filter(y => y.k !== x.k && mine.has(y.k) && g[y.k] != null);
    const first = mov.filter(y => moves(g[y.k], x)).sort((a, b) => byFair(x)(g[a.k], g[b.k]));
    for (const y1 of first) {
      const p1 = g[y1.k];
      const u = refill(y1, [p1]); if (u != null) return done([[x.k, p1], [y1.k, u]]);
      for (const y2 of mov) {
        if (y2.k === y1.k) continue; const p2 = g[y2.k]; if (!moves(p2, y1)) continue;
        const u2 = refill(y2, [p1, p2]); if (u2 != null) return done([[x.k, p1], [y1.k, p2], [y2.k, u2]]);
      }
    }
    return false;
  };
  for (const x of posts) if (!g[x.k]) tryFill(x, false);
  for (const x of posts) if (mine.has(x.k) && g[x.k] && lr(g[x.k], x)) tryFill(x, true);
  return added;
}
// Όριο υπηρεσιών (Michael, 24/11): κενές θέσεις που δεν γέμισε κανείς κάτω από το όριο. Παίρνουν όσοι το έφτασαν, με τους ίδιους κανόνες
// (το όριο δεν ισχύει εδώ), πρώτος όποιος είναι λιγότερο πάνω από το όριο· ισοπαλία: η σειρά δικαιοσύνης. Πόσα άτομα μπήκαν (pid).
function fillOverLimit(s: AppState, date: ISODate, g: Record<string, number>, mine: Set<string>, posts: Post[], cap: Person[], over: Map<number, { n: number; max: number }>, fair: Map<number, Fair & { pid: number }>, idx: Map<number, Set<ISODate>>, fixed: Set<number>, strict: boolean, mark: (id: number) => void): number[] {
  const put: number[] = []; const memo = new Map<string, number[]>();
  const by = (p: Person) => over.get(p.id)!.n - over.get(p.id)!.max;
  for (const x of posts) {
    if (g[x.k]) continue;
    const w: AppState = { ...s, guards: { ...s.guards, [date]: { ...g } } };
    const list = candidates(w, date, x, cap, fair, idx, fixed, memo).map((p, i) => ({ p, i })).sort((a, b) => by(a.p) - by(b.p) || a.i - b.i).map(c => c.p);
    const c = strict ? strictPick(w, date, x, list, cap, idx, fixed, memo) : list[0];
    if (!c) continue;
    g[x.k] = c.id; mine.add(x.k); mark(c.id); put.push(c.id);
  }
  return put;
}
// Δεύτερη υπηρεσία (μονάδα): κάθε κενή θέση παίρνει όποιον έχει ήδη υπηρεσία σήμερα, είναι πρώτος στη σειρά δικαιοσύνης (όποιος έχει λιγότερες
// σήμερα πρώτος) και περνά όλους τους κανόνες (ώρες χωρίς επικάλυψη και με κενό, ανάπαυση, καταστάσεις, χωρίς «μόνο αν δεν υπάρχει άλλος»).
// Μετρά κανονικά στη δικαιοσύνη (dutyStats μετρά κάθε θέση). Πόσες θέσεις γέμισαν.
// «Ίδια άτομα» (έλεγχος δικαιοσύνης 4/12): η θέση ομάδας που κρατά ο pid τη μέρα (εκτός από την k) και συνεχίζει την επόμενη μέρα· null = καμία
function stayOnward(s: AppState, date: ISODate, g: Record<string, number>, pid: number, k: string): Post | null {
  for (const kk in g) {
    if (kk === k || g[kk] !== pid) continue;
    const p = postBy(s, kk); const ps = p?.stay ? stayPos(p.stay, date) : null;
    if (p && ps && ps.n < ps.days) return p;
  }
  return null;
}
function secondPass(s: AppState, date: ISODate, g: Record<string, number>, mine: Set<string>, posts: Post[], people: Person[], fair: Map<number, Fair & { pid: number }>, idx: Map<number, Set<ISODate>>, fixed: Set<number>, strict: boolean, mark: (id: number) => void): number {
  let added = 0;
  // όποιος είναι σε ομάδα «Ίδια άτομα» που συνεχίζει αύριο παίρνει 2η υπηρεσία μόνο αν δεν υπάρχει άλλος (αλλιώς δεν έχει ανάπαυση πριν από τη 2η μέρα)
  const onward = (pid: number, k: string) => (stayOnward(s, date, g, pid, k) ? 1 : 0);
  for (const x of posts) {
    if (g[x.k]) continue;
    const today = new Map<number, number>(); for (const k in g) today.set(g[k], (today.get(g[k]) || 0) + 1);
    const w: AppState = { ...s, guards: { ...s.guards, [date]: { ...g } } };
    const cmp = fairCompare(isHol(s.settings, date), fairKey(s, x), date);
    const c = people.filter(p => today.has(p.id) && !fixed.has(p.id) && !(x.kind === 'ly' && p.post) && !(strict && skBar(x) && isUnarmed(s, date, p.id)))
      .filter(p => !guardUnavailable(w, date, p.id, x.k, idx) && !lastResort(live(s), date, p.id, x, s.settings.lists) && !statusWarn(s, date, p.id) && !strictOnly(s, date, p.id, x))
      .sort((a, b) => onward(a.id, x.k) - onward(b.id, x.k) || today.get(a.id)! - today.get(b.id)! || cmp(fair.get(a.id)!, fair.get(b.id)!))[0];
    if (!c) continue;
    g[x.k] = c.id; mine.add(x.k); mark(c.id); added++;
    swapTwo(s, date, g, mine, x, c.id, people, fair, idx, fixed, strict, cmp);
  }
  return added;
}
// Οι μέρες με 2 υπηρεσίες σε όποιον έχει τις λιγότερες (έλεγχος δικαιοσύνης 4/12, πρόβλημα 3). Συνήθως μόνο μία θέση ταιριάζει στις ώρες
// της κενής (π.χ. ΚΕΠΙΚ 07-15 με ΠΥΛΗ 1ος 14-02), άρα την 2η υπηρεσία την έπαιρνε πάντα όποιος είχε εκείνη τη θέση: οι ίδιοι 1-2 στρατιώτες.
// Εδώ: ο pid πήρε τη x πάνω από τη θέση b· αν κάποιος y πιο μπροστά στη σειρά δικαιοσύνης έχει σήμερα μία θέση a και περνά τους κανόνες για
// b + x, ενώ ο pid περνά για την a, ανταλλάσσουν (ο y παίρνει b και x, ο pid την a). Μόνο θέσεις αυτής της συμπλήρωσης, χωρίς μόνιμους,
// «ίδια άτομα» ή «μόνο αν δεν υπάρχει άλλος».
function swapTwo(s: AppState, date: ISODate, g: Record<string, number>, mine: Set<string>, x: Post, pid: number, people: Person[], fair: Map<number, Fair & { pid: number }>, idx: Map<number, Set<ISODate>>, fixed: Set<number>, strict: boolean, cmp: (a: Fair & { pid: number }, b: Fair & { pid: number }) => number): void {
  const seats = (id: number) => Object.keys(g).filter(k => g[k] === id);
  const mineB = seats(pid).filter(k => k !== x.k); if (mineB.length !== 1) return;
  const b = mineB[0]; const B = postBy(s, b); if (!B || B.stay || x.stay || !mine.has(b)) return;
  const free = (pp: number, k: string, gg: Record<string, number>) => {
    const P = postBy(s, k); if (!P || (P.kind === 'ly' && people.find(q => q.id === pp)?.post)) return false;
    const w: AppState = { ...s, guards: { ...s.guards, [date]: gg } };
    return !guardUnavailable(w, date, pp, k, idx) && !lastResort(live(s), date, pp, P, s.settings.lists) && !statusWarn(s, date, pp) && !strictOnly(s, date, pp, P) && !(strict && skBar(P) && isUnarmed(s, date, pp));
  };
  const me = fair.get(pid)!;
  // το σύνολο μετρά εδώ (όχι η σειρά της καθημερινής, που κοιτά πρώτα πότε έκανε την τελευταία): ίδιο σύνολο, η σειρά δικαιοσύνης
  // ΣΚ/αργία: ο y δεν έχει περισσότερες αργίες από τον pid (αλλιώς η διαφορά στις αργίες μεγαλώνει)
  const hd = isHol(s.settings, date);
  const ys = people.filter(p => p.id !== pid && !fixed.has(p.id) && fair.has(p.id) && fair.get(p.id)!.total < me.total && (!hd || fair.get(p.id)!.hol <= me.hol)).sort((p, q) => fair.get(p.id)!.total - fair.get(q.id)!.total || cmp(fair.get(p.id)!, fair.get(q.id)!));
  for (const y of ys) {
    const as = seats(y.id); if (as.length !== 1) continue;
    const a = as[0]; const A = postBy(s, a); if (!A || A.stay || !mine.has(a) || a === b) continue;
    const g2: Record<string, number> = { ...g, [a]: pid, [b]: y.id, [x.k]: y.id };
    const without = (k: string) => { const h = { ...g2 }; delete h[k]; return h; };
    if (!free(pid, a, without(a)) || !free(y.id, b, without(b)) || !free(y.id, x.k, without(x.k))) continue;
    g[a] = pid; g[b] = y.id; g[x.k] = y.id; return;
  }
}
// Μονάδα με λίγα άτομα (Michael, 4/12: έλεγχος δικαιοσύνης, πρόβλημα 3, «Μία υπηρεσία χωρίς ανάπαυση»). Με ανάπαυση και πολύ λίγους
// οι στρατιώτες μένουν σε δύο σταθερές ομάδες (μονές και ζυγές μέρες) και η μία παίρνει περισσότερες θέσεις: η διαφορά μεγαλώνει κάθε μήνα.
// Εδώ: αν κάποιος ελεύθερος σήμερα έχει 3+ υπηρεσίες λιγότερες (σε σχέση με το μερίδιό του, share) από όποιον κρατά μια θέση αυτής της
// συμπλήρωσης, και τον κρατά έξω ΜΟΝΟ η ανάπαυση, παίρνει τη θέση με μία μέρα ανάπαυσης λιγότερη, με ειδοποίηση. Έτσι αλλάζει ομάδα.
// Μία φορά τη μέρα· χωρίς μόνιμους, «Ίδια άτομα» ή «μόνο αν δεν υπάρχει άλλος»· σε ΣΚ/αργία μόνο αν δεν έχει περισσότερες αργίες.
function restBalance(s: AppState, date: ISODate, g: Record<string, number>, mine: Set<string>, posts: Post[], people: Person[], fair: Map<number, Fair & { pid: number }>, idx: Map<number, Set<ISODate>>, fixed: Set<number>, strict: boolean, mark: (id: number) => void, unmark: (id: number) => void): string | null {
  // «Ίδια άτομα»: μια ομάδα παίρνει πολλές υπηρεσίες μαζί, άρα διαφορά 3 είναι κανονική εκεί
  if (!(s.rules.restDays > 0) || posts.some(x => x.stay)) return null;
  const dev = (id: number) => { const f = fair.get(id)!; return f.total - (f.share ?? f.total); };
  const today = new Set(Object.values(g)); const hd = isHol(s.settings, date);
  // μόνο όσοι ήταν στη μονάδα και διαθέσιμοι όλες τις 28 τελευταίες μέρες (μετά από άδεια ή μετάθεση η δικαιοσύνη τους φέρνει μόνη της)
  const from = addDays(date, -28); const full = daysBetween(from, date) - 1; const pm0 = personMap(s.people);
  const steady = (id: number) => !((pm0.get(id)?.inOn || '') > from) && availDays(s, id, from, date) === full;
  // ως μία φορά τις 14 μέρες για τον καθένα (δύο μέρες στη σειρά)
  const twice = (id: number) => { const ds = idx.get(id); if (!ds) return false; for (let i = 1; i <= 14; i++) { const d = addDays(date, -i); if (ds.has(d) && ds.has(addDays(d, -1))) return true; } return false; };
  const less: AppState = { ...s, rules: { ...s.rules, restDays: s.rules.restDays - 1 } };
  const ls = people.filter(p => !today.has(p.id) && !fixed.has(p.id) && fair.has(p.id) && steady(p.id) && !twice(p.id)).sort((a, b) => dev(a.id) - dev(b.id));
  const xs = posts.filter(x => mine.has(x.k) && g[x.k] && !x.stay && !fixed.has(g[x.k]) && fair.has(g[x.k]) && steady(g[x.k])).sort((a, b) => dev(g[b.k]) - dev(g[a.k]));
  for (const x of xs) {
    const h = g[x.k];
    for (const p of ls) {
      if (dev(h) - dev(p.id) < 3) break;
      if ((hd && fair.get(p.id)!.hol > fair.get(h)!.hol) || (x.kind === 'ly' && p.post) || (strict && skBar(x) && isUnarmed(s, date, p.id))) continue;
      if ((strict || x.only) && isUnarmed(s, date, p.id) !== isUnarmed(s, date, h)) continue;   // άοπλοι και ένοπλοι δεν έχουν ίδιο μερίδιο εκεί
      const gg = { ...g }; delete gg[x.k];
      const w: AppState = { ...s, guards: { ...s.guards, [date]: gg } };
      const why = guardUnavailable(w, date, p.id, x.k, idx); if (!why?.endsWith('(ανάπαυση)')) continue;
      if (guardUnavailable({ ...less, guards: w.guards }, date, p.id, x.k, idx) || lastResort(live(s), date, p.id, x, s.settings.lists) || statusWarn(s, date, p.id) || strictOnly(s, date, p.id, x)) continue;
      if (!Object.values(gg).includes(h)) unmark(h);
      g[x.k] = p.id; mark(p.id);
      // ο h έμεινε ελεύθερος: μπαίνει σε κενή θέση που περνά όλους τους κανόνες (αλλιώς θέση κενή ενώ υπάρχει ελεύθερος)
      const hp = people.find(q => q.id === h);
      for (const y of posts) {
        if (g[y.k] || !hp || Object.values(g).includes(h) || (y.kind === 'ly' && hp.post) || (strict && skBar(y) && isUnarmed(s, date, h))) continue;
        const wy: AppState = { ...s, guards: { ...s.guards, [date]: { ...g } } };
        if (guardUnavailable(wy, date, h, y.k, idx) || lastResort(live(s), date, h, y, s.settings.lists) || statusWarn(s, date, h) || strictOnly(s, date, h, y)) continue;
        g[y.k] = h; mine.add(y.k); mark(h);
      }
      const pm = personMap(s.people);
      return shortName(pm.get(p.id)!) + ' (' + x.label + '): χωρίς ανάπαυση (' + why.replace(' (ανάπαυση)', '').replace('Υπηρεσία', 'υπηρεσία και') + '), γιατί είχε ' + Math.floor(dev(h) - dev(p.id)) + ' λιγότερες υπηρεσίες από ' + shortName(pm.get(h)!) + ' (λίγα άτομα)';
    }
  }
  return null;
}
// Αργία χωρίς αρκετούς: οι θέσεις που έμειναν κενές επειδή όσοι θα έμπαιναν είχαν κάνει αργία πρόσφατα (noConsecHol) γεμίζουν με
// αυτούς, παλιότερη αργία πρώτα (σειρά δικαιοσύνης αργίας). Μόνο αυτός ο κανόνας χαλαρώνει: όλοι οι άλλοι (ανάπαυση, νούμερα, μέρες
// χωρίς υπηρεσία, καταστάσεις, ένοπλοι/άοπλοι) ισχύουν όπως πάντα. Πόσες θέσεις γέμισαν.
function fillAfterHoliday(s: AppState, date: ISODate, g: Record<string, number>, mine: Set<string>, posts: Post[], people: Person[], fair: Map<number, Fair & { pid: number }>, idx: Map<number, Set<ISODate>>, fixed: Set<number>, strict: boolean, mark: (id: number) => void): number {
  const free: AppState = { ...s, rules: { ...s.rules, noConsecHol: false } };
  let added = 0;
  for (const x of posts) {
    if (g[x.k]) continue;
    const busy = new Set(Object.values(g));
    const w: AppState = { ...s, guards: { ...s.guards, [date]: { ...g } } }, wf: AppState = { ...free, guards: w.guards };
    const cmp = fairCompare(true, fairKey(s, x), date);
    const c = people.filter(p => !busy.has(p.id) && !fixed.has(p.id) && !(x.kind === 'ly' && p.post) && !(strict && skBar(x) && isUnarmed(s, date, p.id)))
      .filter(p => !guardUnavailable(wf, date, p.id, x.k, idx) && guardUnavailable(w, date, p.id, x.k, idx)?.startsWith('Έκανε αργία'))
      .map(p => fair.get(p.id)!).sort(x.only ? (a, b) => +!!strictOnly(s, date, a.pid, x) - +!!strictOnly(s, date, b.pid, x) || cmp(a, b) : cmp)[0];
    if (!c) continue;
    g[x.k] = c.pid; mine.add(x.k); mark(c.pid); added++;
  }
  return added;
}
// «Αυστηρά Άοπλοι» στο τέλος (Michael, 3/11): άοπλος που έμεινε χωρίς θέση ενώ μια θέση της σειράς του (μαγειρεία, 2ο-3ο, 1ο-4ο)
// την πήρε ένοπλος από αυτή τη συμπλήρωση (π.χ. δεν χωρούσε στο 4ο νούμερο που έμενε, και τα «Ίσα νούμερα» έβαλαν τον ένοπλο στο 2ο):
// μπαίνει αυτός και ο ένοπλος μένει για αύριο. Μόνο αν περνά όλους τους κανόνες της θέσης, όχι «μόνο αν δεν υπάρχει άλλος».
function strictTopUp(s: AppState, date: ISODate, g: Record<string, number>, mine: Set<string>, posts: Post[], people: Person[], fair: Map<number, Fair & { pid: number }>, idx: Map<number, Set<ISODate>>, fixed: Set<number>, mark: (id: number) => void, unmark: (id: number) => void) {
  const ks = strictKeys(s.rules); const lists = s.settings.lists;
  const busy = new Set(Object.values(g));
  let free = people.filter(p => !busy.has(p.id) && !fixed.has(p.id) && !p.post && isUnarmed(s, date, p.id));
  if (!free.length) return;
  const cmp = fairCompare(isHol(s.settings, date), '', date);
  free = free.sort((a, b) => cmp(fair.get(a.id)!, fair.get(b.id)!));
  for (const x of posts) {
    if (!free.length) return;
    const pid = g[x.k];
    if (!pid || !mine.has(x.k) || skBar(x) || x.kind === 'ly' || strictTier(x, ks) > ks.length || isUnarmed(s, date, pid)) continue;
    const gg = { ...g }; delete gg[x.k]; const w: AppState = { ...s, guards: { ...s.guards, [date]: gg } };
    const u = free.find(p => !guardUnavailable(w, date, p.id, x.k, idx) && !lastResort(live(s), date, p.id, x, lists) && !statusWarn(s, date, p.id));
    if (!u) continue;
    unmark(pid); g[x.k] = u.id; mark(u.id); free = free.filter(p => p !== u);
  }
}
// Νούμερα (Michael, 1/11): οι θέσεις με νούμερο (rot) κάθε εντύπου που γέμισε αυτή η συμπλήρωση (2 ως 6, μόνο όσους έβαλε η ίδια)
// ανταλλάσσουν ανθρώπους ώστε να μειώνεται το άθροισμα των τετραγώνων των φορών που έκανε ο καθένας ήδη το ίδιο νούμερο (ίδιες ώρες).
// Δεν αλλάζει ποιοι έχουν υπηρεσία σήμερα· όποιος αλλάζει θέση περνά όλους τους κανόνες της νέας (ώρες επιστροφής, 3ο/4ο, «μόνο αν
// δεν υπάρχει άλλος», σκοπιά μόνο ένοπλοι). Όσους έβαλες με το χέρι δεν τους αγγίζει.
function balanceNums(s: AppState, date: ISODate, g: Record<string, number>, mine: Set<string>, posts: Post[], idx: Map<number, Set<ISODate>>) {
  const blocks = new Map<string, Post[]>();
  for (const x of posts) if (x.rot != null && mine.has(x.k) && g[x.k]) { const l = blocks.get(x.block); if (l) l.push(x); else blocks.set(x.block, [x]); }
  const strict = !!s.rules.strictUnarmed; const lists = s.settings.lists;
  for (const xs of blocks.values()) {
    const n = xs.length; if (n < 2 || n > 6) continue;
    const pids = xs.map(x => g[x.k]);
    // φορές που έκανε ο καθένας ήδη το ίδιο νούμερο (ίδιες ώρες), πριν από σήμερα
    const done = pids.map(pid => { const m = new Map<string, number>(); for (const e of statOf(s, pid).log) { if (e.d >= date || !e.k) continue; const p = postBy(s, e.k); if (p && p.rot != null) m.set(p.hours, (m.get(p.hours) || 0) + 1); } return m; });
    const gg = { ...g }; for (const x of xs) delete gg[x.k];
    const w: AppState = { ...s, guards: { ...s.guards, [date]: gg } };
    // ok[i][j]: ο j μπαίνει στη θέση i (στη δική του πάντα)· cost[i][j]: τετράγωνο των φορών του j σε αυτές τις ώρες
    const ok = xs.map((x, i) => pids.map((pid, j) => i === j || (!guardUnavailable(w, date, pid, x.k, idx) && !lastResort(live(s), date, pid, x, lists) && !statusWarn(s, date, pid) && !strictOnly(s, date, pid, x) && !(strict && skBar(x) && isUnarmed(s, date, pid)))));
    const cost = xs.map((x, i) => pids.map((_, j) => { const c = done[j].get(x.hours) || 0; return c * c; }));
    let best = xs.map((_, i) => i), bestC = best.reduce((a, j, i) => a + cost[i][j], 0);
    const cur: number[] = [], used = new Array(n).fill(false);
    const go = (i: number, c: number) => {
      if (c >= bestC) return;
      if (i === n) { bestC = c; best = [...cur]; return; }
      for (let j = 0; j < n; j++) if (!used[j] && ok[i][j]) { used[j] = true; cur[i] = j; go(i + 1, c + cost[i][j]); used[j] = false; }
    };
    go(0, 0);
    xs.forEach((x, i) => (g[x.k] = pids[best[i]]));
  }
}
// --------------------------- «Αυστηρά Άοπλοι» (λοχίας, 11/10· κλείνει/ανοίγει στους Κανόνες) ---------------------------
// Άοπλος για μια μέρα: ΕΑ/ΕΟ/ΣΤΕΠ (όχι ένοπλη θέση), Σ.Ι. χωρίς οπλοφύλακα και σκοπιά (Ι3 ΑΟΠΛΟ, Ι4, ή ό,τι όρισες στον πίνακα Σ.Ι.), ή «δεν κάνει» με το χέρι σε όλα τα ένοπλα είδη
export function isUnarmed(s: AppState, date: ISODate, pid: number): boolean {
  const blocks = (blocksOf(s.settings) || s.settings.blocks).filter(b => !b.hidden && b.kind !== 'ly');
  if (statusesFrom(live(s), pid, date, dutyMin(s.settings)).some(x => statIsUnarmed(x, blocks, s.settings.lists))) return true;
  const p = personMap(s.people).get(pid); if (!p) return false;
  if (siIsUnarmed(p, blocks, s.settings.lists)) return true;
  const armed = postsOn(s.settings, date).filter(x => x.armed && x.kind !== 'ly');
  const c = s.caps[pid] || {};
  const own = new Set(allBlocks(s.settings).filter(b => b.custom).map(b => b.id));
  return armed.length > 0 && armed.every(x => !!manOf(c, rootOf(s.settings, x.block), x.kind, !!x.block && own.has(x.block)));
}
// «Αυστηρά άοπλη» υπηρεσία (BlockDef.only, Michael, 3/12): όποιος δεν είναι άοπλος μπαίνει μόνο αν δεν υπάρχει άλλος, όπως η lastResort (όχι
// σκληρός φραγμός: ο ένοπλος γεμίζει τη θέση όταν δεν υπάρχει ελεύθερος άοπλος). Χωρίς το πεδίο δεν κοστίζει τίποτα και δίνει null
export const STRICT_ONLY_TXT = 'Αυστηρά άοπλη: ένοπλος μόνο αν δεν υπάρχει άοπλος';
export function strictOnly(s: AppState, date: ISODate, pid: number, post?: { only?: 'unarmed' } | null): string | null {
  return post?.only === 'unarmed' && !isUnarmed(s, date, pid) ? STRICT_ONLY_TXT : null;
}
// Η σειρά των «Αυστηρά Άοπλοι» (Michael, 1/11: rules.strictOrder, προεπιλογή μαγειρεία → 2ο-3ο → 1ο-4ο νούμερο): κλειδιά
// 'mg' μαγειρεία · 'mid' θαλαμοφύλακας (και άοπλος οπλοφύλακας) 2ο-3ο νούμερο · 'edge' το ίδιο 1ο-4ο · 'b:' + id δική σου άοπλη υπηρεσία
export const strictKeys = (r: Pick<Rules, 'strictOrder'>): readonly string[] => (r.strictOrder && r.strictOrder.length ? r.strictOrder : DEFAULT_STRICT_ORDER);
// Σκοπιά που κόβει τους άοπλους με «Αυστηρά Άοπλοι»: σκοπός με όπλο (άοπλη θέση σκοπού, PR 7, δεν τους κόβει)
const skBar = (x: Post) => x.kind === 'sk' && !x.unarmed;
const tierOf = (x: Post, key: string): boolean => {
  if (key === 'mg') return x.kind === 'mg';
  if (key === 'mid' || key === 'edge') return (x.kind === 'th' || (x.kind === 'op' && !x.armed)) && x.rot != null && (key === 'mid') === (x.rot === 1 || x.rot === 2);
  return key.startsWith('b:') && !x.armed && (x.of || x.block) === key.slice(2);
};
// Η βαθμίδα μιας θέσης: η θέση της στη σειρά (1, 2, 3…), ή μία πάνω από το τέλος για όλες τις άλλες (προεπιλογή: 1 μαγειρεία · 2 · 3 · 4 οι άλλες)
export function strictTier(x: Post, order: readonly string[] = DEFAULT_STRICT_ORDER): number {
  const i = order.findIndex(k => tierOf(x, k));
  return i < 0 ? (x.unarmed ? 1 : order.length + 1) : i + 1;   // άοπλη θέση ένοπλης υπηρεσίας (PR 7) που δεν είναι στη σειρά: πρώτη, όπως οι άοπλοι
}
// Κενή θέση (έλεγχος δικαιοσύνης 4/12, Michael: «πες γιατί έμεινε κενή»): αν μόνο 1-2 μπορούσαν να μπουν εκεί (κανένας κανόνας δεν τους
// σταματά) και έχουν ήδη άλλη θέση σήμερα, το λέει με το όνομα, ώστε ο λοχίας να αποφασίσει αν θα αλλάξει με το χέρι. Αλλιώς null (λίγα άτομα γενικά)
function emptyWhy(s: AppState, date: ISODate, x: Post, idx: Map<number, Set<ISODate>>): string | null {
  const busy: { p: Person; o: Post }[] = [];
  for (const p of dutyPool(s)) {
    if (dutyBlock(live(s), date, p.id, x, s.settings.lists) || capBlock(s, date, p.id, x) || ruleBlock(s, date, p.id, idx, x.k)) continue;
    if (!alreadyOn(s, date, p.id, x.k)) return null;   // κάποιος ήταν ελεύθερος (π.χ. «μόνο αν δεν υπάρχει άλλος»): όχι αυτή η περίπτωση
    const o = personPostsOn(s, date, p.id)[0]; if (!o) return null;
    busy.push({ p, o }); if (busy.length > 2) return null;
  }
  if (!busy.length) return null;
  return x.label + ': κενή· ' + (busy.length === 1 ? 'μόνο ο ' + shortName(busy[0].p) + ' μπορούσε να μπει και είναι ήδη ' + busy[0].o.label
    : 'μόνο οι ' + busy.map(b => shortName(b.p)).join(', ') + ' μπορούσαν να μπουν και είναι ήδη ' + busy.map(b => b.o.label).join(', '));
}
export const STRICT_SK = 'Αυστηρά Άοπλοι: σκοπιά μόνο ένοπλοι';
// Πώς λέγεται ένα κλειδί της σειράς («Μαγειρεία», «2ο-3ο νούμερο», το όνομα της δικής σου υπηρεσίας)· κενό αν η υπηρεσία δεν υπάρχει πια
export function strictKeyTxt(st: Settings, key: string): string {
  if (key === 'mg') return 'μαγειρεία'; if (key === 'mid') return '2ο-3ο νούμερο'; if (key === 'edge') return '1ο-4ο νούμερο';
  return key.startsWith('b:') ? allBlocks(st).find(b => b.custom && b.id === key.slice(2))?.name || '' : '';
}
// Η σειρά με «Αυστηρά Άοπλοι»: σε θέση 1-3 πρώτα οι άοπλοι (με τη σειρά δικαιοσύνης μεταξύ τους), αλλιώς η κανονική σειρά.
// Άοπλος που χρειάζεται για να γεμίσει ένοπλη θέση της μέρας (π.χ. ΤΑΕ) δεν παίρνει προτεραιότητα, ώστε να μη μείνει κενή.
// Σε σκοπιά κανένας άοπλος, ούτε ως τελευταία λύση.
function strictOrder(s: AppState, date: ISODate, x: Post, list: Person[], people: Person[], idx: Map<number, Set<ISODate>>, fixed: Set<number>, memo?: Map<string, number[]>): Person[] {
  if (skBar(x)) return list.filter(p => !isUnarmed(s, date, p.id));
  const tiers = strictKeys(s.rules);
  if (strictTier(x, tiers) > tiers.length) return list;
  const need = armedLeft(s, date, x.k);
  const keep = need.length ? armedNeeded(s, date, need, people.filter(p => !fixed.has(p.id)), idx, memo) : null;
  // Κάθε ελεύθερος άοπλος προηγείται, όχι μόνο όταν είναι η σειρά του (Michael, 3/11: «δεν μου δούλεψε πλέον»). Από 1/11 ως
  // 3/11 η προτεραιότητα ίσχυε μόνο μέσα στους πρώτους της σειράς, όσες οι κενές θέσεις: τότε οι ένοπλοι έπαιρναν τα μαγειρεία
  // ενώ υπήρχαν ελεύθεροι άοπλοι και ο διακόπτης σχεδόν δεν άλλαζε τίποτα. Οι άοπλοι κάνουν έτσι περισσότερες υπηρεσίες (με
  // ανάπαυση)· όποιος θέλει ίσες υπηρεσίες για όλους τον κλείνει.
  const first = list.filter(p => isUnarmed(s, date, p.id) && !keep?.has(p.id));
  return [...first, ...list.filter(p => !first.includes(p))];
}
const strictPick = (s: AppState, date: ISODate, x: Post, list: Person[], people: Person[], idx: Map<number, Set<ISODate>>, fixed: Set<number>, memo?: Map<string, number[]>): Person | undefined =>
  strictOrder(s, date, x, list, people, idx, fixed, memo)[0];
// Όσοι επιτρέπονται σε μια θέση, με τη σειρά που θα τους διάλεγε η αυτόματη συμπλήρωση
function candidates(s: AppState, date: ISODate, x: Post, people: Person[], fair: Map<number, Fair & { pid: number }>, idx: Map<number, Set<ISODate>>, fixed: Set<number>, memo?: Map<string, number[]>): Person[] {
  const h = isHol(s.settings, date);
  const need = x.armed ? [] : armedLeft(s, date, x.k);
  const keep = need.length ? armedNeeded(s, date, need, people.filter(p => !fixed.has(p.id)), idx, memo) : null;
  const reserve = (p: Person) => (keep?.has(p.id) ? 1 : 0);
  const last = (p: Person) => (lastResort(live(s), date, p.id, x, s.settings.lists) || statusWarn(s, date, p.id) || strictOnly(s, date, p.id, x) ? 1 : 0);
  // ΣΚ/αργία: πρώτα οι λιγότερες αργίες, χωρίς να μετρά ΔΝ, έξοδος ή θάλαμος (Michael, 17/10: «όλοι έχουν δικαίωμα
  // εξόδου»)· η σειρά δικαιοσύνης (fairCompare) το κάνει ήδη. Πριν από ΣΚ/αργία: όσοι χρωστάνε ΣΚ μπαίνουν τελευταίοι.
  // Και όποιος έχει ήδη υπηρεσία τις επόμενες 1-2 μέρες (π.χ. τον έβαλες με το χέρι Παρασκευή ή ΣΚ): τελευταίος.
  const due = heldBack(s, date, h, people, fair, fixed, idx);
  const owes = (p: Person) => (due?.has(p.id) ? 1 : 0);
  const cmp = fairCompare(h, fairKey(s, x), date);
  // ποιοι περνούν τους κανόνες της θέσης: μία φορά ανά μέρα (memo), μετά μόνο όσοι δεν μπήκαν ήδη σήμερα
  memo = memo || new Map(); const busy = new Set(Object.values(s.guards[date] || {}));
  const ok = new Set(allowedOn(s, date, x, people, fixed, idx, memo));
  // τα κλειδιά υπολογίζονται μία φορά ανά άτομο, όχι σε κάθε σύγκριση της ταξινόμησης (ίδια σειρά με πριν)
  // «Ίδια άτομα για X μέρες», 1η μέρα της περιόδου: όσοι δεν είναι ελεύθεροι όλες τις μέρες πάνε πίσω, πρώτα όσοι μένουν περισσότερες (μετά η σειρά δικαιοσύνης)·
  // και όποιος θα έκανε αργία μέσα στην περίοδο κοντά σε αργία που έχει ήδη (stayFree hol, έλεγχος 4/12), σαν μία μέρα λιγότερη
  const sp = x.stay ? stayPos(x.stay, date) : null;
  const part = (p: Person) => { if (!sp || sp.n !== 1) return 0; const f = stayFree(s, x, date, p.id, memo); return f.days.length - f.n + (f.hol ? 1 : 0); };
  const list = people.filter(p => ok.has(p.id) && !busy.has(p.id))
    .map(p => ({ p, key: last(p) * 100000 + part(p) * 1000 + reserve(p) * 10 + owes(p), f: fair.get(p.id)! }))
    .sort((a, b) => a.key - b.key || cmp(a.f, b.f));
  return rotate(s, date, x, list, people, fair, idx, fixed, due, memo).map(c => c.p);
}
// --------------------------- Εναλλαγή υπηρεσιών (Michael, 18/10) ---------------------------
// «να μην κάνει κάποιος τον ίδιο τύπο υπηρεσίας εάν υπάρχει κάποιος διαθέσιμος άλλος που δεν έχει κάνει, ώστε να
// περνάνε όλοι οι διαθέσιμοι από όλες τις υπηρεσίες και μετά να ξανακάνουν την ίδια όταν έρθει η ώρα τους».
// Ποιοι μπαίνουν σήμερα το κρίνει η σειρά δικαιοσύνης όπως πριν (αργίες, ΣΚ που χρωστάνε, μέρες χωρίς υπηρεσία, σύνολο):
// «η σειρά τους» = οι πρώτοι στη σειρά ανάμεσα σε όσους μπορούν να μπουν κάπου σήμερα, όσες οι κενές θέσεις της μέρας.
// Από αυτούς, τη θέση την παίρνει όποιος έχει κάνει τις λιγότερες φορές αυτόν τον τύπο υπηρεσίας. Μετρά μόνο ανάμεσα σε
// όσους μπαίνουν στη θέση (Ποιος κάνει τι, Σ.Ι., καταστάσεις, κανόνες): όποιος δεν την κάνει δεν τη «χρωστά». Πρώτοι
// μένουν όσοι είναι η σειρά τους και δεν χωρούν σε καμία άλλη κενή θέση, για να μη μείνουν σήμερα χωρίς υπηρεσία.
// Οι προτεραιότητες της λίστας (τελευταία λύση, κράτηση ενόπλων, ΣΚ που χρωστάνε) δεν αλλάζουν.
type Cand = { p: Person; key: number; f: Fair & { pid: number } };
function allowedOn(s: AppState, date: ISODate, y: Post, people: Person[], fixed: Set<number>, idx: Map<number, Set<ISODate>>, memo: Map<string, number[]>): number[] {
  let l = memo.get(y.k);
  if (!l) { l = people.filter(p => !fixed.has(p.id) && !(y.kind === 'ly' && p.post) && !guardUnavailable(s, date, p.id, y.k, idx)).map(p => p.id); memo.set(y.k, l); }
  return l;
}
// Όλοι με τη σειρά δικαιοσύνης χωρίς το είδος της θέσης (όσοι χρωστάνε ΣΚ τελευταίοι): μία φορά ανά συμπλήρωση
const turnCache = new WeakMap<object, number[]>();
function turnOrder(s: AppState, date: ISODate, fair: Map<number, Fair & { pid: number }>, due: Set<number> | null): number[] {
  let o = turnCache.get(fair);
  if (!o) {
    const cmp = fairCompare(isHol(s.settings, date), '', date); const owes = (pid: number) => (due?.has(pid) ? 1 : 0);
    o = [...fair.values()].sort((a, b) => owes(a.pid) - owes(b.pid) || cmp(a, b)).map(f => f.pid); turnCache.set(fair, o);
  }
  return o;
}
function rotate(s: AppState, date: ISODate, x: Post, list: Cand[], people: Person[], fair: Map<number, Fair & { pid: number }>, idx: Map<number, Set<ISODate>>, fixed: Set<number>, due: Set<number> | null, memo = new Map<string, number[]>()): Cand[] {
  if (s.rules.rotate === false || list.length < 2) return list;
  const g = s.guards[date] || {}; const busy = new Set(Object.values(g));
  const open = postsOn(s.settings, date).filter(y => !g[y.k] && y.k !== x.k);
  const ty = dutyType(s, x.k, x.kind);
  const byTy = new Map<string, Set<number>>();   // οι άλλοι τύποι υπηρεσίας με κενή θέση σήμερα → ποιοι μπαίνουν
  for (const y of open) {
    const t = dutyType(s, y.k, y.kind); let o = byTy.get(t); if (!o) byTy.set(t, (o = new Set()));
    for (const pid of allowedOn(s, date, y, people, fixed, idx, memo)) if (!busy.has(pid)) o.add(pid);
  }
  // όσοι μπαίνουν κάπου σήμερα, με τη σειρά δικαιοσύνης (χωρίς το είδος της θέσης)· οι πρώτοι, όσες οι κενές θέσεις
  const inList = new Set(list.map(c => c.p.id)); const turn = new Set<number>();
  for (const pid of turnOrder(s, date, fair, due)) {
    if (turn.size > open.length) break;
    if (inList.has(pid) || [...byTy.values()].some(o => o.has(pid))) turn.add(pid);
  }
  const top = list[0].key;
  const win = list.filter(c => c.key === top && turn.has(c.p.id));
  if (win.length < 2) return list;
  // Πόσο «χρωστά» κάθε τύπο: φορές / μέσος όρος όσων τον κάνουν (οι υπηρεσίες με πολλές θέσεις γίνονται πιο συχνά). Στη
  // θέση πάει πρώτα όποιος χρωστά αυτόν τον τύπο περισσότερο από κάθε άλλο που μπορεί να κάνει σήμερα (αλλιώς όποιος έχει
  // λίγες φορές και από τα δύο θα έπαιρνε πάντα την υπηρεσία που γεμίζει πρώτη), μετά οι λιγότερες φορές σε αυτόν.
  const mean = (t: string, ids: Iterable<number>) => { let n = 0, sum = 0; for (const pid of ids) { const f = fair.get(pid); if (f) { n++; sum += f.byType[t] || 0; } } return n ? sum / n : 0; };
  const rel = (f: Fair, t: string, m: number) => ((f.byType[t] || 0) + 1) / (m + 1);
  const mT = mean(ty, list.map(c => c.p.id)); const mU = new Map([...byTy].map(([t, o]) => [t, mean(t, o)]));
  const pos = new Map(list.map((c, i) => [c, i]));
  const v = new Map(win.map(c => {
    const pid = c.p.id; const r = rel(c.f, ty, mT); let best = Infinity, only = 0;
    for (const [t, o] of byTy) if (t !== ty && o.has(pid)) best = Math.min(best, rel(c.f, t, mU.get(t)!));
    for (const o of byTy.values()) if (o.has(pid)) only = 1;
    return [c, [only, Math.max(0, r - best), c.f.byType[ty] || 0, pos.get(c)!]];
  }));
  win.sort((a, b) => { const A = v.get(a)!, B = v.get(b)!; return A[0] - B[0] || A[1] - B[1] || A[2] - B[2] || A[3] - B[3]; });
  const inWin = new Set(win);
  return [...win, ...list.filter(c => !inWin.has(c))];
}
// Όσοι «χρωστάνε» το επόμενο ΣΚ/αργία (Michael, 17/10: «να κρατάει όσους δεν έχουν κάνει ΣΚ για το επόμενο και να μην
// τους βάζει Πέμπτη-Παρασκευή, ώστε να τηρείται η ανάπαυση»): τις μέρες πριν από ΣΚ/αργία (ως 2 μέρες, ή όσες η ανάπαυση
// αν είναι περισσότερες) κρατιούνται στην άκρη όσοι θα έπαιρναν τις θέσεις της αργίας με τη σειρά δικαιοσύνης, δηλαδή
// οι λιγότερες αργίες, όσοι χωρούν στις θέσεις όλων των συνεχόμενων ημερών της. Μπαίνουν μόνο αν δεν φτάνουν οι άλλοι.
// Χωρίς ανάπαυση δεν χρειάζεται. Μία φορά ανά συμπλήρωση (κρατιέται με το fair της).
// Όσοι έχουν ήδη υπηρεσία μέσα στις επόμενες μέρες (όσες η ανάπαυση, τουλάχιστον 2· π.χ. Τετάρτη τον έβαλες με το χέρι
// Παρασκευή ή ΣΚ, Michael 21/10): μέσα στην ανάπαυση δεν μπαίνει καθόλου (ruleBlock), πιο πριν μπαίνει τελευταίος, όπως
// όσοι χρωστάνε ΣΚ. Χωρίς ανάπαυση δεν χρειάζεται. Η πρώτη τέτοια μέρα, ή null.
export const aheadDays = (r: Rules) => (r.restDays > 0 ? Math.max(2, r.restDays) : 0);
export function dutyAhead(s: AppState, date: ISODate, pid: number, idx?: Map<number, Set<ISODate>>): ISODate | null {
  const n = aheadDays(s.rules); const ds = n ? (idx || dutyIndexOf(s)).get(pid) : undefined;
  if (ds) for (let i = 1; i <= n; i++) { const d = addDays(date, i); if (ds.has(d)) return d; }
  return null;
}
// Όσοι μπαίνουν τελευταίοι μια μέρα: όσοι χρωστάνε το ΣΚ που έρχεται και όσοι έχουν ήδη υπηρεσία τις επόμενες μέρες
const heldCache = new WeakMap<object, Set<number> | null>();
function heldBack(s: AppState, date: ISODate, h: boolean, people: Person[], fair: Map<number, Fair & { pid: number }>, fixed: Set<number>, idx: Map<number, Set<ISODate>>): Set<number> | null {
  if (heldCache.has(fair)) return heldCache.get(fair)!;
  const due = h ? null : weekendDue(s, date, people, fair, fixed, idx);
  const soon = people.filter(p => !fixed.has(p.id) && dutyAhead(s, date, p.id, idx)).map(p => p.id);
  const out = soon.length ? new Set([...(due || []), ...soon]) : due;
  heldCache.set(fair, out);
  return out;
}
const dueCache = new WeakMap<object, Set<number> | null>();
function weekendDue(s: AppState, date: ISODate, people: Person[], fair: Map<number, Fair & { pid: number }>, fixed: Set<number>, idx: Map<number, Set<ISODate>>): Set<number> | null {
  if (dueCache.has(fair)) return dueCache.get(fair)!;
  let out: Set<number> | null = null;
  const rest = s.rules.restDays || 0;
  const ahead = rest > 0 ? [1, 2, 3, 4, 5, 6, 7].slice(0, Math.max(2, rest)).map(i => addDays(date, i)).find(d => isHol(s.settings, d)) : undefined;
  if (ahead) {
    const days: ISODate[] = []; for (let d = ahead; isHol(s.settings, d) && days.length < 5; d = addDays(d, 1)) days.push(d);
    // μόνο οι κενές θέσεις: όσους έβαλες ήδη στο ΣΚ (με το χέρι) δεν τους «χρωστά» κανείς άλλος
    const seats = days.reduce((a, d) => a + postsOn(s.settings, d).filter(x => x.kind !== 'ly' && !(s.guards[d] || {})[x.k]).length, 0);
    const cmp = fairCompare(true, '', ahead);
    const placed = (pid: number) => days.some(d => idx.get(pid)?.has(d));
    // όσοι μπορούν να μπουν την αργία (καταστάσεις, μέρες χωρίς υπηρεσία, κανόνες), χωρίς τη σημερινή μέρα που κρίνεται τώρα
    const can = people.filter(p => !fixed.has(p.id) && !p.post && !placed(p.id) && days.some(d => !dutyBlock(live(s), d, p.id, null, s.settings.lists) && !offDayBlock(s, d, p.id) && !ruleBlock(s, d, p.id, idx)));
    out = new Set(can.map(p => fair.get(p.id)!).filter(Boolean).sort(cmp).slice(0, seats).map(f => f.pid));
  }
  dueCache.set(fair, out);
  return out;
}
// Οι κενές ένοπλες θέσεις της μέρας (εκτός από την except)
const armedLeft = (s: AppState, date: ISODate, except: string) => { const g = s.guards[date] || {}; return postsOn(s.settings, date).filter(y => y.armed && y.k !== except && !g[y.k]); };
// Ποιοι χρειάζονται για τις ένοπλες θέσεις: όσοι, αν πάνε αλλού, γεμίζουν λιγότερες ένοπλες (μέγιστη αντιστοίχιση
// ατόμων σε θέσεις· για καθέναν από την αντιστοίχιση δοκιμάζεται αν τη θέση του την παίρνει άλλος)
// memo: ποιοι περνούν τους κανόνες κάθε θέσης, μία φορά ανά μέρα (αλλάζει μόνο για όποιον μπήκε ήδη σε θέση εκείνη τη μέρα)
function armedNeeded(s: AppState, date: ISODate, seats: Post[], people: Person[], idx: Map<number, Set<ISODate>>, memo?: Map<string, number[]>): Set<number> {
  const busy = new Set(Object.values(s.guards[date] || {}));
  const ok = (y: Post) => {
    let l = memo?.get(y.k);
    if (!l) { l = people.filter(p => !guardUnavailable(s, date, p.id, y.k, idx)).map(p => p.id); memo?.set(y.k, l); }
    return l.filter(pid => !busy.has(pid));
  };
  const adj = seats.map(ok);
  const bySeat: (number | undefined)[] = []; const byPid = new Map<number, number>();
  const aug = (si: number, seen: Set<number>, ban: number, bs: (number | undefined)[], bp: Map<number, number>): boolean => {
    for (const pid of adj[si]) {
      if (pid === ban || seen.has(pid)) continue;
      seen.add(pid);
      const o = bp.get(pid);
      if (o === undefined || aug(o, seen, ban, bs, bp)) { bp.set(pid, si); bs[si] = pid; return true; }
    }
    return false;
  };
  seats.forEach((_, si) => aug(si, new Set(), -1, bySeat, byPid));
  const out = new Set<number>();
  for (const [pid, si] of byPid) {
    const bs = [...bySeat]; const bp = new Map(byPid); bs[si] = undefined; bp.delete(pid);
    if (!aug(si, new Set(), pid, bs, bp)) out.add(pid);
  }
  return out;
}
// «Επόμενος στη σειρά» για μια θέση: ο πρώτος που επιτρέπεται, εκτός από όσους ήδη προτάθηκαν (skip)
export function nextFor(s: AppState, date: ISODate, k: string, skip: number[]): number | null {
  const x = postsOn(s.settings, date).find(p => p.k === k) || postBy(s, k); if (!x) return null;
  const g = { ...(s.guards[date] || {}) }; delete g[k];
  const work: AppState = { ...s, guards: { ...s.guards, [date]: g } };
  const people = dutyPool(s);
  const fair = fairMap(s, people, date, planFor(s, date));   // ίδια σειρά με την αυτόματη συμπλήρωση (ματιά μπροστά)
  const idx = new Map<number, Set<ISODate>>(); dutyIndexOf(work).forEach((v, id) => idx.set(id, v));
  const list = candidates(work, date, x, people, fair, idx, fixedIds(s));
  return (s.rules.strictUnarmed ? strictOrder(work, date, x, list, people, idx, fixedIds(s)) : list).find(p => !skip.includes(p.id))?.id ?? null;
}
// «Επόμενη ομάδα» (Michael, 3/12): για μια θέση «ίδια άτομα» την 1η μέρα μιας περιόδου: όσοι μπαίνουν με τη σειρά που θα τους έβαζε η αυτόματη συμπλήρωση
// (πρώτα οι ελεύθεροι όλες τις μέρες) και, χωριστά, όσοι δεν μπαίνουν με τον λόγο. Μόνο για το παράθυρο επιλογής, όχι για τη συμπλήρωση.
export function stayPick(s: AppState, date: ISODate, k: string): { ord: { pid: number; f: StayFree }[]; out: { pid: number; why: string }[] } {
  const x = postsOn(s.settings, date).find(p => p.k === k) || postBy(s, k); if (!x?.stay) return { ord: [], out: [] };
  const g = { ...(s.guards[date] || {}) }; delete g[k];
  const work: AppState = { ...s, guards: { ...s.guards, [date]: g } };
  const people = dutyPool(s); const fair = fairMap(s, people, date, planFor(s, date));   // ίδια σειρά με την αυτόματη συμπλήρωση (ματιά μπροστά)
  const idx = new Map<number, Set<ISODate>>(); dutyIndexOf(work).forEach((v, id) => idx.set(id, v));
  const memo = new Map<string, number[]>();
  const list = candidates(work, date, x, people, fair, idx, fixedIds(s), memo);
  const ord = list.map(p => ({ pid: p.id, f: stayFree(work, x, date, p.id, memo) }));
  const inL = new Set(list.map(p => p.id)); const out: { pid: number; why: string }[] = [];
  for (const p of people) if (!inL.has(p.id)) out.push({ pid: p.id, why: guardUnavailable(work, date, p.id, k, idx) || 'Δεν μπαίνει εδώ' });
  return { ord, out };
}
// Ανταλλαγή δύο ατόμων που έχουν ήδη υπηρεσία την ίδια μέρα: τι εμποδίζει τον καθένα στη θέση του άλλου
export function swapCheck(s: AppState, date: ISODate, a: string, b: string): { hard: string | null; soft: string | null } {
  const g = s.guards[date] || {}; const pa = g[a], pb = g[b]; const A = postBy(s, a), B = postBy(s, b);
  if (!pa || !pb || !A || !B) return { hard: 'Η ανταλλαγή θέλει δύο κατειλημμένες θέσεις', soft: null };
  const work: AppState = { ...s, guards: { ...s.guards, [date]: { ...g, [a]: pb, [b]: pa } } };
  const pm = seatMap(s); const nm = (id: number) => (pm.get(id) ? shortName(pm.get(id)!) : '?');
  // καμία κατάσταση δεν απαγορεύει πλήρως (Michael, 17/10): ΕΥ, άδεια κ.λπ. περνούν με αιτιολογία, όπως ο κανόνας
  const st = (dutyBlock(live(s), date, pb, A, s.settings.lists) && nm(pb) + ': ' + dutyBlock(live(s), date, pb, A, s.settings.lists)) || (dutyBlock(live(s), date, pa, B, s.settings.lists) && nm(pa) + ': ' + dutyBlock(live(s), date, pa, B, s.settings.lists)) || null;
  const sa = capBlock(s, date, pb, A) || ruleBlock(work, date, pb, undefined, a), sb = capBlock(s, date, pa, B) || ruleBlock(work, date, pa, undefined, b);
  return { hard: null, soft: st || (sa && nm(pb) + ': ' + sa) || (sb && nm(pa) + ': ' + sb) || null };
}
// «Γιατί αυτός;»: μία γραμμή αιτιολόγησης για όποιον είναι σε μια θέση (έρευνα §3.1)
// Μέσοι όροι αργιών και υπηρεσιών όλων για μια μέρα: μία φορά για όλες τις θέσεις της μέρας, όχι μία ανά θέση
export function fairAvg(s: AppState, date: ISODate, fair?: Map<number, Fair>): { hol: number; total: number } {
  const v = fair ? [...fair.values()] : dutyPool(s).map(p => fairOf(s, p.id, date)); const n = v.length || 1;
  return { hol: v.reduce((a, x) => a + x.hol, 0) / n, total: v.reduce((a, x) => a + x.total, 0) / n };
}
// «Γιατί αυτός;» για κάθε κατειλημμένη θέση μιας μέρας
export function whyAll(s: AppState, date: ISODate): Record<string, string> {
  const g = s.guards[date] || {}; const keys = Object.keys(g); if (!keys.length) return {};
  const fair = fairMap(s, dutyPool(s), date); const a = { ...fairAvg(s, date, fair), fair, skipped: skippedForLimit(s, date) }; const out: Record<string, string> = {};
  for (const k of keys) out[k] = whyText(s, date, k, a);
  return out;
}
// Τον διάλεξε η κράτηση των ενόπλων (candidates: armedNeeded); Ναι, αν δεν κάνει καμία ένοπλη θέση και κάποιος πριν από
// αυτόν στη σειρά, που μπορούσε να πάει εδώ, είναι σε ένοπλη θέση που δεν την έπαιρνε κανείς από όσους δεν έχουν θέση σήμερα
function reservedFor(s: AppState, date: ISODate, post: Post, pid: number, fair: Map<number, Fair>): boolean {
  const g = s.guards[date] || {}; const lists = s.settings.lists; const all = postsOn(s.settings, date).filter(y => y.armed && y.kind !== 'ly');
  const no = (q: number, y: Post) => !!(dutyBlock(live(s), date, q, y, lists) || capBlock(s, date, q, y));
  if (!all.length || !all.every(y => no(pid, y))) return false;
  const can = (q: number, y: Post) => !no(q, y) && !ruleBlock(s, date, q, undefined, y.k);
  const cmp = fairCompare(isHol(s.settings, date), fairKey(s, post), date); const me = { ...(fair.get(pid) || fairOf(s, pid, date)), pid };
  const busy = new Set(Object.values(g)); const fixed = fixedIds(s);
  const free = dutyPool(s).filter(p => !busy.has(p.id) && !fixed.has(p.id) && !seatlessOn(s, date, p.id));
  return all.some(y => { const q = g[y.k]; return q != null && !fixed.has(q) && cmp({ ...(fair.get(q) || fairOf(s, q, date)), pid: q }, me) < 0 && can(q, post) && !free.some(f => can(f.id, y)); });
}
const TYPE_NAME: Partial<Record<DutyKind, string>> = { th: 'θαλαμοφύλακας', op: 'οπλοφύλακας', sk: 'σκοπιά', mg: 'μαγειρεία', tae: 'ΤΑΕ', other: 'άλλη υπηρεσία' };
const typeName = (s: AppState, post: Post) => { const t = dutyType(s, post.k, post.kind); return t.startsWith('b:') ? allBlocks(s.settings).find(b => 'b:' + b.id === t)?.name || post.label : TYPE_NAME[post.kind] || post.kind; };
// Όσοι έφτασαν το όριο υπηρεσιών τη μέρα και δεν έχουν θέση σήμερα (για το «Γιατί αυτός;»)
function skippedForLimit(s: AppState, date: ISODate): number {
  if (!limitsOn(s)) return 0;
  const busy = new Set(Object.values(s.guards[date] || {})); let k = 0;
  for (const p of dutyPool(s)) { if (busy.has(p.id)) continue; const l = dutyLimitOf(s.rules, p); if (l && dutyCount(s, date, p.id, l.per) >= l.max) k++; }
  return k;
}
export function whyText(s: AppState, date: ISODate, k: string, avgs?: { hol: number; total: number; fair?: Map<number, Fair>; skipped?: number }): string {
  const pid = (s.guards[date] || {})[k]; const post = postBy(s, k);
  if (!pid || !post) return '';
  const p = seatMap(s).get(pid);
  if (p && limited(p, s.settings.lists)) return (p.cid && !isEpop(p, s.settings.lists) ? 'Στέλεχος' : 'ΕΠΟΠ/ΟΒΑ') + ', μόνο με το χέρι · ' + (monthDuties(s, date, pid) + 1) + 'η υπηρεσία του μήνα' + (p.monthMax ? ' (όριο ' + p.monthMax + ')' : '');
  const fair = avgs?.fair || fairMap(s, dutyPool(s), date);
  const f: Fair = fair.get(pid) || fairOf(s, pid, date);
  const av = avgs || fairAvg(s, date, fair); const avg = (fn: (x: { hol: number; total: number }) => number) => fn(av);
  const r1 = (x: number) => (Math.round(x * 10) / 10).toString().replace('.', ',');
  const parts: string[] = [];
  const nn = (x: number) => (f.avg ? r1(x) : String(x));   // νέος από τον μέσο όρο (newAvg): δεκαδικός
  if (isHol(s.settings, date)) {
    parts.push(nn(f.hol) + (f.hol === 1 ? ' αργία' : ' αργίες') + ' (μ.ό. ' + r1(avg(x => x.hol)) + ')');
    parts.push(f.lastHolBefore ? 'τελευταία αργία ' + dm(f.lastHolBefore) : 'καμία αργία ως τώρα');
  } else {
    const off = f.lastBefore ? daysBetween(f.lastBefore, date) - 2 : 0;
    parts.push(f.lastBefore ? off + (off === 1 ? ' μέρα' : ' μέρες') + ' χωρίς υπηρεσία' : 'καμία υπηρεσία ως τώρα');
    // «18 υπηρεσίες, αναλογούν 17,4»: πόσες του αναλογούν ως σήμερα (μέρες που μπορούσε), ώστε όποιος έλειπε να μην μένει πίσω
    parts.push(nn(f.total) + (f.total === 1 ? ' υπηρεσία' : ' υπηρεσίες') + (f.share != null ? ', αναλογούν ' + r1(f.share) : ' (μ.ό. ' + r1(avg(x => x.total)) + ')'));
  }
  if (f.avg) parts.push('νέος: από μ.ό.');
  // όριο υπηρεσιών (Michael, 24/11): ή μπήκε πάνω από το όριο (δεν υπήρχε άλλος), ή άλλοι παραλείφθηκαν επειδή το έφτασαν
  const lim = dutyLimitOf(s.rules, p);
  if (lim) { const n = dutyCount(s, date, pid, lim.per); if (n >= lim.max) parts.push('⚠ πάνω από το όριο υπηρεσιών: ' + (n + 1) + 'ή, όριο ' + lim.max + ' (δεν υπήρχε άλλος κάτω από το όριο)'); else parts.push((n + 1) + 'ή υπηρεσία, όριο ' + lim.max); }
  const skp = avgs?.skipped ?? skippedForLimit(s, date); if (skp) parts.push(skp + (skp === 1 ? ' παραλείφθηκε' : ' παραλείφθηκαν') + ' επειδή έφτασαν το όριο υπηρεσιών');
  const so = strictOnly(s, date, pid, post); if (so) parts.push('⚠ ' + so);
  const two = secondDuty(s, date, pid, k); if (two) parts.push('⚠ ' + two);
  const ah = isFixed(s, pid, k) ? null : dutyAhead(s, date, pid); if (ah) parts.push('έχει ήδη υπηρεσία ' + dm(ah));
  if (s.rules.rotate !== false) { const n = f.byType[dutyType(s, k, post.kind)] || 0; const nm = typeName(s, post); parts.push(n ? nm + ' ' + n + (n === 1 ? ' φορά' : ' φορές') + ' πριν' : 'πρώτη φορά ' + nm); }
  if (post.armed) parts.push('ένοπλος');
  else if (!s.rules.strictUnarmed && reservedFor(s, date, post, pid, fair)) parts.push('προτιμήθηκε γιατί δεν κάνει ένοπλη και οι ένοπλες θέσεις δεν έφταναν');
  if (s.rules.strictUnarmed && isUnarmed(s, date, pid)) { const ks = strictKeys(s.rules), t = strictTier(post, ks); if (t <= ks.length) parts.push('Αυστηρά Άοπλοι: άοπλος, προτεραιότητα σε ' + (strictKeyTxt(s.settings, ks[t - 1]) || post.label)); }
  return parts.join(' · ');
}

// --------------------------- «Τι θα αλλάξει» για μια δήλωση (dry-run) ---------------------------
// unlockPast: ο χρήστης ξεκλείδωσε τις περασμένες μέρες· υπηρεσίες που έγιναν και δεν επιτρέπονται πια φεύγουν κι αυτές
// force: ο χρήστης είδε ότι κάποιος δεν βγαίνει έξοδο (ποινή, υπηρεσία…) και το δήλωσε παρ' όλα αυτά (Michael, 17/10)
export interface StatusCmd { type: TypeKey; pids: number[]; from: ISODate; to: ISODate; kind?: string; note?: string; by?: string; reason?: string; on?: ISODate; fromTime?: string; toTime?: string; unlockPast?: boolean; force?: boolean; open?: boolean; minus?: boolean; hkCol?: string; noOut?: boolean; dest?: string; leaveFrom?: ISODate; top?: boolean }   // top: η νέα άδεια φαίνεται στα πλέγματα πάνω από όσες επικαλύπτει (Michael, 28/11)· leaveFrom: επίσημη πρώτη μέρα άδειας με προαναχώρηση (το from/fromTime είναι η προαναχώρηση, hours.ts preOf)
// «Χωρίς λήξη» στη δήλωση (Michael, 19/10: «στα ΣΤΕΠ και καταστάσεις»): ιατρικά, ΣΤΕΠ και νοσοκομείο, όχι άδειες, ποινές,
// εξοδούχοι. Ισχύει μέχρι «Σταμάτησε» (endStatus)· στο Excel το «έως» μένει κενό, όπως στις εγγραφές X4 από το Excel.
export const canOpen = (type: TypeKey) => TYPES[type].cat === 'med' || TYPES[type].cat === 'other';
const OPEN_END: ISODate = '9999-12-31';   // για τον σχεδιασμό: όλες οι μέρες από το «από» και μετά
export const planTo = <T extends Pick<StatusCmd, 'type' | 'to' | 'toTime' | 'open'>>(cmd: T): T => (cmd.open && canOpen(cmd.type) ? { ...cmd, to: OPEN_END, toTime: undefined } : cmd);
export interface PlanFile { fn: string; desc: string; warn?: boolean }
export interface StatusPlan {
  files: PlanFile[];
  overlaps: { pid: number; status: Status }[];
  conflicts: { pid: number; date: ISODate; k: string }[];
  past: { pid: number; date: ISODate; k: string }[];   // υπηρεσίες πριν από σήμερα: έγιναν, μένουν
  blocked: { pid: number; date: ISODate; reason: string }[];
  cancels: Status[];
  alongside: { pid: number; status: Status }[];   // άλλο ιατρικό στις ίδιες μέρες: ισχύουν και τα δύο
}
const overlapsRange = (s: Status, from: ISODate, to: ISODate) => !(to < s.from || (!s.open && from > s.to));
// Ιατρικά (Michael, 13/10): ένας στρατιώτης μπορεί να έχει μαζί π.χ. ΕΑ και ΕΥ. Ίδιο ιατρικό = ίδιο όνομα
// (ΕΑ με ΕΑ, «ΕΛ ΠΟΔ» με «ΕΛ ΠΟΔ»)· διαφορετικά ιατρικά ισχύουν μαζί και μετρά ο πιο αυστηρός περιορισμός.
export const sameMed = (a: Pick<Status, 'type' | 'kind'>, b: Pick<Status, 'type' | 'kind'>, lists?: UserLists) =>
  TYPES[a.type].cat === 'med' && TYPES[b.type].cat === 'med' && a.type === b.type && statusLbl(a, lists) === statusLbl(b, lists);
// Έξοδος/ΔΝ πολλών ημερών που ακυρώνεται μόνο για from–to: μένουν οι μέρες πριν και μετά.
// Το πρώτο κομμάτι κρατά το id (ίδια γραμμή στο Excel), το δεύτερο παίρνει νέο.
export function splitOut(st: Status, from: ISODate, to: ISODate, newId: () => string): Status[] {
  const out: Status[] = [];
  if (st.from < from) out.push({ ...st, to: addDays(from, -1) });
  if (st.to > to) out.push({ ...st, id: out.length ? newId() : st.id, from: addDays(to, 1) });
  return out;
}
// Ως πότε ακυρώνει τις εξόδους μια δήλωση: χωρίς την τελευταία μέρα, αν τελειώνει με ώρα πριν από την ώρα εξόδου
export const outCutTo = (s: AppState, cmd: Pick<StatusCmd, 'type' | 'to' | 'toTime'>) => (backBy(cmd, cmd.to, outMinOn(s, cmd.to)) ? addDays(cmd.to, -1) : cmd.to);
// μία γραμμή ανά μέρα: ποιοι βγαίνουν από ποιες θέσεις
function conflictFiles(s: AppState, conflicts: StatusPlan['conflicts']): PlanFile[] {
  const pm = personMap(s.people), posts = allPosts(s.settings);
  return [...new Set(conflicts.map(x => x.date))].sort().map(date => {
    const cs = conflicts.filter(x => x.date === date);
    return { fn: 'Υπηρεσίες ' + dm(date), warn: true, desc: cs.map(x => shortName(pm.get(x.pid)!) + ' βγαίνει από ' + postTxt(posts.find(p => p.k === x.k)!)).join(' · ') + '. ' + (cs.length > 1 ? 'Οι θέσεις μένουν' : 'Η θέση μένει') + ' ΚΕΝΗ.' };
  });
}
const rangeTxt = (from: ISODate, to: ISODate) => (from === to ? dm(from) : dm(from) + '–' + dm(to));
// today: οι υπηρεσίες πριν από σήμερα δεν σβήνονται (έγιναν), μόνο αναφέρονται
export function planStatusChange(s: AppState, cmd0: StatusCmd, today?: ISODate): StatusPlan {
  const cmd = planTo(cmd0); const t = TYPES[cmd.type];
  const n = cmd.pids.length;
  const pm = personMap(s.people);
  const files: PlanFile[] = [];
  const overlaps: StatusPlan['overlaps'] = [], conflicts: StatusPlan['conflicts'] = [], past: StatusPlan['past'] = [], blocked: StatusPlan['blocked'] = [], cancels: Status[] = [], alongside: StatusPlan['alongside'] = [], warned: StatusPlan['conflicts'] = [];
  const lists = s.settings.lists;
  const isNote = medNote(cmd, lists);   // «μόνο σημείωση» (Michael, 4/11): δεν μπλοκάρει ούτε μπλοκάρεται από τα πραγματικά ιατρικά, μόνο το ίδιο είδος δύο φορές
  const clash = (x: Status) => t.cat !== 'kol' && ((t.cat === 'med' && TYPES[x.type].cat === 'med' ? sameMed(x, cmd, lists) : TYPES[x.type].cat === t.cat) || (isAway(x, lists) && isAway(cmd, lists)));   // κωλυόμενοι: μπορεί περισσότεροι μαζί (άλλη υπηρεσία, άλλες ώρες)
  // με ώρα αναχώρησης μετρά και η υπηρεσία της προηγούμενης μέρας (τελειώνει το μεσημέρι της πρώτης μέρας της άδειας)
  const first = cmd.fromTime && hasTimes(cmd.type) ? addDays(cmd.from, -1) : cmd.from;
  const dates = Object.keys(s.guards).filter(d => d >= first && d <= cmd.to).sort();
  const posts = allPosts(s.settings);
  // έξοδος/ΔΝ και άδεια που τελειώνει με ώρα επιστροφής πριν από την έξοδο: δεν πέφτουν μαζί (Michael, 18/10)
  const meets = (x: Status) => {
    if (!overlapsRange(x, cmd.from, cmd.to)) return false;
    const xo = TYPES[x.type].cat === 'out';
    if (t.cat === 'out' && !xo && backBy(x, x.to, outMinOn(s, x.to))) return overlapsRange({ ...x, to: addDays(x.to, -1) }, cmd.from, cmd.to) && x.from < x.to;
    if (xo && t.cat !== 'out' && backBy({ ...cmd, open: false }, cmd.to, outMinOn(s, cmd.to))) return overlapsRange(x, cmd.from, addDays(cmd.to, -1)) && cmd.from < cmd.to;
    return true;
  };
  for (const pid of cmd.pids) {
    const mine = (isNote ? statusesOf(s.statuses, pid).filter(x => medNote(x, lists)) : statusesOf(live(s), pid)).filter(meets);
    const ov = mine.find(clash);
    if (ov) overlaps.push({ pid, status: ov });
    else if (t.cat === 'med' && !isNote) mine.filter(x => TYPES[x.type].cat === 'med').forEach(x => alongside.push({ pid, status: x }));
    if (isNote) continue;
    if (t.cat === 'out') {
      for (let d = cmd.from; d <= cmd.to; d = addDays(d, 1)) { const r = outBlock(s, d, pid); if (r) { blocked.push({ pid, date: d, reason: r }); break; } }
    } else if (cmd.type !== 'PUN') {
      // οι ίδιοι κανόνες με τις υπηρεσίες (dutyBlock): καμία υπηρεσία, όχι ένοπλη, ΕΟ/ΕΑ όχι μαγειρεία· με το είδος, ώστε
      // το δικό σου ιατρικό να έχει τους δικούς του κανόνες ανά υπηρεσία
      const hyp: Status = { id: '', pid, type: cmd.type, from: cmd.from, to: cmd.to, ...(cmd.kind ? { kind: cmd.kind } : {}), ...(cmd.fromTime ? { fromTime: cmd.fromTime } : {}), ...(cmd.toTime ? { toTime: cmd.toTime } : {}) };
      dates.forEach(date => posts.forEach(x => {
        if (s.guards[date][x.k] === pid && dutyBlock([hyp], date, pid, x, lists)) (today && date < today && !cmd.unlockPast ? past : conflicts).push({ pid, date, k: x.k });
      }));
    }
    // ιατρικό «μόνο προειδοποίηση»: οι υπηρεσίες μένουν, με προειδοποίηση
    if (medWarns(cmd, lists) && !(today && cmd.to < today)) dates.forEach(date => posts.forEach(x => { if ((!today || date >= today) && s.guards[date][x.k] === pid) warned.push({ pid, date, k: x.k }); }));
    // και η ποινή που ακόμα αιτείται κρατά τον στρατιώτη μέσα (outBlock)
    if (statNoOut(cmd, lists) && !isAway(cmd, lists))
      live(s).forEach(x => { if (x.pid === pid && TYPES[x.type].cat === 'out' && meets(x)) cancels.push(x); });
  }
  const rows = (k: number) => '+' + k + (k > 1 ? ' γραμμές' : ' γραμμή');
  if (cmd.type === 'PUN') files.push({ fn: HK(), desc: 'Αιτείται στις Αποφάσεις Διοικητή (4. Ποινές)· ισχύει όταν εγκριθεί' });
  else if (isNote && !medNoteXl(cmd, lists)) { /* σημείωση: τίποτα στα αρχεία */ }
  else if (t.cat === 'med' || t.cat === 'other') files.push({ fn: 'Ιατρικά', desc: rows(n) + ' · αφαιρείται μόνο του όταν λήξει' });
  else if (cmd.type === 'LEAVE' && leaveMode(cmd, lists) !== 'away') { if (leaveMode(cmd, lists) === 'kol') files.push({ fn: HK(), desc: 'Κωλυόμενοι: ' + kolColName(leaveCol(cmd.kind, lists)) + ' +' + n }); }   // «Πουθενά»: δεν μπαίνει στην ΗΚΑΙ
  else if (cmd.type === 'LEAVE' && leaveCol(cmd.kind, lists) === LEAVE_AWAY_NO_COL) files.push({ fn: HK(), desc: 'Απών στην εφαρμογή, σε καμία στήλη της ' + HK() + ' (εκεί μετρά στους παρόντες)' });   // (Michael, 3/11)
  else if (t.cat === 'abs') files.push({ fn: HK(), desc: 'Απόντες: ' + t.long + ' ' + rows(n) });
  else if (cmd.type === 'KOL') files.push({ fn: HK(), desc: cmd.minus ? (kolHk(cmd) ? 'Κωλυόμενοι: ' + kolColName(kolColOf(cmd)) + ' +' + n : 'Κωλυόμενος στη Δύναμη, όχι στην ΗΚΑΙ') : 'Μένει στους παρόντες: δεν μπαίνει στους κωλυόμενους' });
  // άγνοια/λιποταξία/αδικαιολόγητη απουσία: στήλη των απόντων, όχι των κωλυομένων
  const tHk = typeHkOf(cmd.type, lists);   // η στήλη της κατάστασης (Ρυθμίσεις › Στήλη ΗΚΑΙ ανά κατάσταση)
  if (tHk && cmd.type !== 'PUN' && t.cat !== 'abs' && !isNote) files.push({ fn: HK(), desc: (isAbsCol(tHk, lists) && ADIK_APS_TYPES.includes(cmd.type) ? 'Απόντες: ' : 'Κωλυόμενοι: ') + t.long + ' ' + rows(n) });
  const keep = (x: Status) => splitOut(x, cmd.from, outCutTo(s, cmd), () => '').map(y => rangeTxt(y.from, y.to)).join(', ');
  if (cancels.length) files.push({ fn: 'Εξοδούχοι', warn: true, desc: 'Ακυρώνεται η έξοδος: ' + cancels.map(x => shortName(pm.get(x.pid)!) + ' (' + rangeTxt(x.from, x.to) + (keep(x) ? ', μένει ' + keep(x) : '') + ')').join(', ') + '. ' + (cmd.type === 'PUN' ? 'Ο τιμωρημένος' : t.label) + ' δεν βγαίνει έξοδο.' });
  files.push(...conflictFiles(s, conflicts));
  [...new Set(warned.map(x => x.date))].forEach(date => {
    files.push({ fn: 'Υπηρεσίες ' + dm(date), warn: true, desc: warned.filter(x => x.date === date).map(x => shortName(pm.get(x.pid)!) + ' (' + postTxt(posts.find(p => p.k === x.k)!) + ')').join(' · ') + ': έχει υπηρεσία. Μένει· έλεγξε αν μπορεί να την κάνει.' });
  });
  [...new Set(past.map(x => x.date))].forEach(date => {
    files.push({ fn: 'Υπηρεσίες ' + dm(date), desc: past.filter(x => x.date === date).map(x => shortName(pm.get(x.pid)!) + ' (' + postTxt(posts.find(p => p.k === x.k)!) + ')').join(' · ') + ': υπηρεσία που έγινε, μένει.' });
  });
  return { files, overlaps, conflicts, past, blocked, cancels, alongside };
}

// Πολλά ιατρικά μαζί (declareMany): ένα σχέδιο για όλα. Ίδιες γραμμές μία φορά· οι «+N γραμμές» στο ίδιο αρχείο αθροίζονται
export function planStatusChanges(s: AppState, cmds: StatusCmd[], today?: ISODate): StatusPlan {
  const ps = cmds.map(c => planStatusChange(s, c, today));
  if (ps.length === 1) return ps[0];
  const uniq = <T>(xs: T[], key: (x: T) => string) => { const seen = new Set<string>(); return xs.filter(x => !seen.has(key(x)) && !!seen.add(key(x))); };
  const ROWS = /^\+(\d+) γραμμ(?:ή|ές)/;
  const at = (x: { pid: number; date: ISODate; k: string }) => x.pid + '|' + x.date + '|' + x.k;
  const conflicts = uniq(ps.flatMap(p => p.conflicts), at), out = new Set(ps.flatMap(p => conflictFiles(s, p.conflicts)).map(f => f.fn + '|' + f.desc));
  const files: PlanFile[] = [];
  for (const f of ps.flatMap(p => p.files)) {
    if (out.has(f.fn + '|' + f.desc)) continue;   // οι γραμμές «βγαίνει από» ξαναφτιάχνονται από όλες μαζί

    const m = ROWS.exec(f.desc), rest = f.desc.replace(ROWS, '');
    const i = m ? files.findIndex(x => x.fn === f.fn && ROWS.test(x.desc) && x.desc.replace(ROWS, '') === rest) : -1;
    if (i >= 0) { const k = Number(ROWS.exec(files[i].desc)![1]) + Number(m![1]); files[i] = { ...files[i], desc: '+' + k + (k > 1 ? ' γραμμές' : ' γραμμή') + rest }; }
    else if (!files.some(x => x.fn === f.fn && x.desc === f.desc)) files.push(f);
  }
  files.push(...conflictFiles(s, conflicts));
  return {
    files,
    overlaps: ps.flatMap(p => p.overlaps), blocked: uniq(ps.flatMap(p => p.blocked), x => x.pid + '|' + x.date),
    conflicts, past: uniq(ps.flatMap(p => p.past), at),
    cancels: uniq(ps.flatMap(p => p.cancels), x => x.id), alongside: uniq(ps.flatMap(p => p.alongside), x => x.pid + '|' + x.status.id)
  };
}

// Αίτηση άδειας → η δήλωση που γίνεται με το «Εγκρίθηκε»
export const leaveCmdOf = (r: PersonRequest): StatusCmd | null => (r.leave ? { type: r.leave.type, pids: [r.pid], from: r.leave.from, to: r.leave.to, ...(r.leave.kind ? { kind: r.leave.kind } : {}), ...(r.leave.fromTime ? { fromTime: r.leave.fromTime } : {}), ...(r.leave.toTime ? { toTime: r.leave.toTime } : {}), ...(r.leave.dest ? { dest: r.leave.dest } : {}), ...(r.leave.leaveFrom ? { leaveFrom: r.leave.leaveFrom } : {}) } : null);
// Η ίδια άδεια υπάρχει ήδη, δηλωμένη απευθείας (Λ3: ίδιο άτομο, τύπος, είδος, από, έως): το «Εγκρίθηκε» τη δένει με την αίτηση αντί να δηλώσει δεύτερη
export function sameLeave(s: Pick<AppState, 'statuses'>, r: PersonRequest): Status | undefined {
  const lv = r.leave; if (!lv) return undefined;
  return s.statuses.find(x => !x.req && x.pid === r.pid && x.type === lv.type && x.from === lv.from && (x.leaveFrom || '') === (lv.leaveFrom || '') && x.to === lv.to && !x.open && (lv.type !== 'LEAVE' || leaveNameKey(x.kind) === leaveNameKey(lv.kind)));
}
// Έλεγχος πριν το «Εγκρίθηκε» (Λ1, Λ2): τα ίδια μηνύματα με τη Δήλωση (επικαλύψεις με άλλη άδεια, υπηρεσίες που αδειάζουν, μέρες στο παρελθόν).
// null = αίτηση χωρίς άδεια ή η άδεια υπάρχει ήδη (δεν αλλάζει τίποτα)
export function approvalPlan(s: AppState, r: PersonRequest, today?: ISODate): StatusPlan | null {
  const cmd = leaveCmdOf(r); if (!cmd || sameLeave(s, r)) return null;
  return planStatusChange(s, cmd, today);
}
export const planNeedsOk = (p: StatusPlan) => p.overlaps.length > 0 || p.conflicts.length > 0 || p.past.length > 0;

// --------------------------- ΗΚΑΙ (Κ-17) ---------------------------
// Κάθε άτομο μετριέται σε ΜΙΑ στήλη: πρώτα απουσία, μετά υπηρεσία, ΕΥ, ποινή. Τα πόστα δεν μετρούν στην ΗΚΑΙ
// (Michael, 13/10)· η στήλη Ο/Σ γράφεται με το χέρι.
export { HK_K, HK_A, HK_OFFICERS, HK_NCO } from './ranks';
// Βαθμός (και προέλευση) προσώπου → γραμμή της ΗΚΑΙ: πρώτα ό,τι όρισες στις Λίστες για δικό σου βαθμό, αλλιώς από το
// όνομα· ΕΠΟΠ/ΟΒΑ στρατιώτης στη δική του γραμμή, ο ΕΠΟΠ ΛΧΙΑΣ στους Λοχίες
export function hkRankOf(rank: string, lists?: UserLists, origin?: string): string {
  const claim = hkClaimOf(lists, rank, origin, 'nco'); if (claim) return claim;
  const own = hkOfRank(lists, 'soldierRanks', rank); if (own && hkRowsOf(lists).nco.includes(own)) return own;
  const r = rank.toUpperCase().replace(/\./g, '');
  if (/ΑΡΧΙΛΧ|ΑΡΧΙΛΟΧ/.test(r)) return 'Αρχιλοχίες';
  if (/ΕΠΙΛΧ|ΕΠΙΛΟΧ/.test(r)) return 'Επιλοχίες';
  if (/ΛΧΙΑΣ|ΛΟΧΙΑΣ/.test(r)) return 'Λοχίες';
  if (/ΔΝΕΑΣ|ΔΕΚΑΝ/.test(r)) return 'Δεκανείς';
  if (/ΕΠΟΠ/.test(r)) return 'ΕΠΟΠ Στρατιώτης';
  if (/ΟΒΑ/.test(r)) return 'ΟΒΑ Στρατιώτης';
  return originRow(origin) || 'Στρατιώτες';
}
// Η κατάσταση ενός στελέχους μια μέρα (η πρώτη, αν κατά λάθος επικαλύπτονται)
// Υπηρεσίες στελεχών του προγράμματος (shared/cadreDuty.ts): οι εγγραφές μιας μέρας, από ευρετήριο ανά πίνακα (όχι σάρωση σε κάθε στέλεχος της ΗΚΑΙ)
const rosterIdx = new WeakMap<CadreDuty[], Map<ISODate, CadreDuty[]>>();
const NO_ROSTER: CadreDuty[] = [];
export function rosterOn(s: Pick<AppState, 'cadreDuties'>, d: ISODate): CadreDuty[] {
  const all = s.cadreDuties; if (!all || !all.length) return NO_ROSTER;
  let m = rosterIdx.get(all); if (!m) { m = new Map(); for (const x of all) { const l = m.get(x.date); if (l) l.push(x); else m.set(x.date, [x]); } rosterIdx.set(all, m); }
  return m.get(d) || NO_ROSTER;
}
// η στήλη της ΗΚΑΙ που μετρά το στέλεχος τη μέρα d από την υπηρεσία του προγράμματος ('' = δεν έχει υπηρεσία ή η υπηρεσία δεν μετρά σε στήλη)
export function rosterCol(s: Pick<AppState, 'cadreDuties' | 'settings'>, cid: string, d: ISODate): string {
  const l = rosterOn(s, d); if (!l.length) return '';
  const groups = s.settings.cadreDuty?.groups || [];
  for (const x of l) if (x.cid === cid) for (const g of groups) { const v = g.services?.find(y => y.id === x.svc); if (v?.hkCol) return v.hkCol; }
  return '';
}
// η στήλη της ΗΚΑΙ που μετρά το στέλεχος από υπηρεσία του προγράμματος τη μέρα d, όπως ακριβώς την κατατάσσει η hkaiClassify ('' = καμία)
export const cadreRosterCol = (s: Pick<AppState, 'cadreDuties' | 'settings'>, cid: string, d: ISODate): string => { const col = rosterCol(s, cid, d); return col ? hkColOk(col, s.settings.lists) : ''; };
export const cadreAbsOn = (s: Pick<AppState, 'cadreAbs'>, cid: string, date: ISODate): CadreAbs | undefined => (s.cadreAbs || []).find(x => x.cid === cid && x.from <= date && date <= x.to);
// Η στήλη της ΗΚΑΙ ενός στρατιώτη (ss: οι καταστάσεις του εκείνη τη στιγμή): πρώτα απουσία, μετά ο κωλυόμενος που αφαιρείται από τους
// παρόντες (στη στήλη που διάλεξες, αν διάλεξες· Michael 29/10: προαιρετική), μετά ο ΣΤΕΠ (STEP_COL, αν έχει στήλη· Michael 29/10), υπηρεσία, ΕΥ, ποινή· null = καμία. Μία στήλη ανά άτομο.
// Η υπηρεσία της μέρας ενός ατόμου και η στήλη της ΗΚΑΙ της (BlockDef.hkCol, Michael 17/11): col = η στήλη που διάλεξε η υπηρεσία (όπως πάντα: 'mag' στα μαγειρεία,
// αλλιώς 'yp'), def = η προεπιλογή του είδους. Σε στήλη απόντων η υπηρεσία είναι εκτός στρατοπέδου (απόντες στην ΗΚΑΙ, στη Δύναμη και στο Σήμερα)
export interface DutyCol { col: string; def: string }
// Όπως πάντα, ο τελευταίος γράφει (δύο υπηρεσίες την ίδια μέρα)· μόνο η υπηρεσία εκτός στρατοπέδου δεν χάνεται από άλλη
export function dutyColsOn(s: AppState, date: ISODate): Map<number, DutyCol> {
  const g = s.guards[date] || {}; const m = new Map<number, DutyCol>(); const lists = s.settings.lists;   // lists: οι δικές σου στήλες (hkCols)
  for (const k in g) {
    const p = postBy(s, k); if (!p) continue;
    const def = svcDefault(p.kind), col = svcColOf(p.kind, p.hkCol, lists), prev = m.get(g[k]);
    if (prev && svcAbsent(prev.col, lists) && !svcAbsent(col, lists)) continue;
    m.set(g[k], { col, def });
  }
  return m;
}
const absIdx = new WeakMap<Settings, boolean>();
// Έχει η μονάδα έστω μία υπηρεσία εκτός στρατοπέδου; (αλλιώς η Δύναμη/Σήμερα δεν χρειάζεται να ψάξει)
export function hasSvcAway(st: Settings): boolean {
  let r = absIdx.get(st); if (r === undefined) { r = allBlocks(st).some(b => svcAbsent(svcColOf(b.kind, b.hkCol, st.lists), st.lists)); absIdx.set(st, r); }
  return r;
}
// Η στήλη απόντων αν το άτομο μετρά απών λόγω υπηρεσίας εκτός στρατοπέδου εκείνη τη στιγμή (ss: οι καταστάσεις του εκείνη τη στιγμή), αλλιώς null
export function svcAwayOf(s: AppState, ss: Status[], dc: DutyCol | undefined, date: ISODate, at: number): string | null {
  if (!dc || !svcAbsent(dc.col, s.settings.lists)) return null;
  return soldierCol(s, ss, dc, date, at) === dc.col ? dc.col : null;
}
function soldierCol(s: AppState, ss: Status[], dc: DutyCol | undefined, date: ISODate, at: number, noCol?: Status[]): string | null {
  const lists = s.settings.lists;
  const abs = ss.find(x => isAway(x, lists) && TYPES[x.type].hkai);
  if (abs) { const lc = abs.type === 'LEAVE' ? leaveCol(abs.kind, lists) : apsMove(abs, lists) || typeHkOf(abs.type, lists)!; if (lc === LEAVE_AWAY_NO_COL) noCol?.push(abs);   // απών στην εφαρμογή, σε καμία στήλη (Michael, 3/11)· η κίνηση δύναμης με λόγο που μένει σε δύναμη παίρνει τη στήλη του λόγου (apsMove, Michael, 1/12)
    return lc === LEAVE_NO_COL || lc === LEAVE_AWAY_NO_COL ? null : lc; }
  const kol = kolMinus(ss, date, at, lists), kc = kol && (kol.type === 'LEAVE' ? leaveCol(kol.kind, lists) : kolHk(kol, lists));   // άδεια δικού σου είδους με στήλη κωλυομένων: σαν δήλωση κωλυόμενου με αφαίρεση (Michael, 3/11)   // hkCol '-' (Michael, 29/10): σαν να μην υπήρχε η δήλωση ως προς τη στήλη
  // υπηρεσία εκτός στρατοπέδου: μετρά απούσα μόνο αν δεν υπερισχύει κάτι άλλο (απουσία: επάνω, κωλυόμενος, ΣΤΕΠ)· αλλιώς όπως πάντα. Η έξοδος/ΔΝ δεν μετρά στην ΗΚΑΙ
  const duty = dc ? (svcAbsent(dc.col, lists) && (kol || stepOn(ss, date, at)) ? dc.def : dc.col) : undefined;
  const sc = stepColOf(lists, STEP_COL);
  return kc ? kc : sc && stepOn(ss, date, at) ? sc : duty ? duty : ss.find(x => x.type === 'EY') ? typeHkOf('EY', lists)! : ss.find(x => x.type === 'PUN') ? typeHkOf('PUN', lists)! : null;
}
// Ε1 (Michael, 1/11: «παρών ως να φύγει»): άδεια, αναρρωτική ή τιμητική που ξεκινά τη μέρα με ώρα αναχώρησης μετά τη στιγμή m δεν μετρά ακόμα.
// Στη μέτρηση της ΗΚΑΙ και στη Δύναμη/Σήμερα με την ώρα (statusesAt): οι υπηρεσίες, η έξοδος και το 3. ΑΔΕΙΕΣ μένουν όπως ήταν. Χωρίς ώρα αναχώρησης: απών όλη τη μέρα.
const leftAfter = (x: Status, date: ISODate, m: number) => TYPES[x.type].cat === 'abs' && x.from === date && !!x.fromTime && mins(x.fromTime) > m;
const notLeftYet = (ss: Status[], date: ISODate, m: number): Status[] => (ss.some(x => leftAfter(x, date, m)) ? ss.filter(x => !leftAfter(x, date, m)) : ss);
export interface HkaiRow { n: number; attached: number; c: Record<string, number> }   // c.ab = μισθοτροφοδοτηθέντες (μόνο με το χέρι)
// Στήλες της ΗΚΑΙ που δεν βγαίνουν από την εφαρμογή και γράφονται με το χέρι
export const HK_MANUAL: [string, string][] = [['os', 'Ο/Σ'], ['sid', 'Σιδ.'], ['kin', 'Κίν.'], ['eid', 'Ειδ.άδ.'], ['prat', 'Πρατ.'], ['adik', 'Αδικ.'], ['fp', 'Φ.Πορ.'], ['fyl', 'Φυλ.'], ['apal', 'Απαλ.'], ['ekp', 'Εκπ.'], ['allh', 'Άλλη Μ.'], ['ab', 'Μισθοτρ.']];
// cadre: τα στελέχη ανά στήλη (καρτέλα Στελέχη), για να φαίνονται με ονόματα όπως οι στρατιώτες
export interface Hkai { cols: Record<string, Person[]>; cadre: Record<string, Cadre[]>; rank: Record<string, HkaiRow>; noCol: { p: Person; kind: string }[]; kol: number; apo: number; total: number; avail: number; guardsN: number; soldiers: number; cadreN: number }
// Who is in which row and which column of the ΗΚΑΙ at 08:00: ONE classification, shared by hkaiCounts (the numbers of the bundled form)
// and the adaptive rule engine (src/shared/hkRules.ts). col = the key of the column the person counts in (null = nowhere).
export interface HkWho { kind: 'soldier' | 'cadre'; p?: Person; c?: Cadre; row: string; col: string | null; attached: boolean; origin: string; rank: string }
export interface HkClass { who: HkWho[]; rows: string[]; absKeys: string[]; fixed: Record<string, number>; manual: Record<string, Record<string, number>>; noCol: { p: Person; kind: string }[] }
// μια στήλη στελέχους (υπηρεσία ή απουσία): αν ήταν δική σου στήλη που σβήστηκε, μετρά στην προεπιλογή ώστε να μη χαθεί από την ΗΚΑΙ (Κωλυόμενοι: 'yp', Απόντες: 'ka')
export const hkColOk = (col: string, lists?: UserLists): string => (HK_COL_KEY.test(col) && !hkColsOf(lists).some(x => x.key === col) ? 'yp' : col);
export function hkaiClassify(s: AppState, date: ISODate): HkClass {
  const onDuty = dutyColsOn(s, date);
  // στελέχη: από τη λίστα με ονόματα αν υπάρχει, αλλιώς οι αριθμοί των Ρυθμίσεων
  const cl = (s.cadreList || []).filter(c => c.active);
  const lists = s.settings.lists;
  const rows = hkRowList(lists); const known = new Set(rows);
  const fixed: Record<string, number> = {}; for (const r of rows) fixed[r] = cl.length ? 0 : s.settings.cadre[r] || 0;
  const who: HkWho[] = [];
  // κατάσταση στελέχους = στήλη της ΗΚΑΙ: στους κωλυόμενους (υπηρεσία, ΕΥ…) ή στους απόντες (άδειες…)
  for (const c of cl) {
    const hk = known.has(c.hk) ? c.hk : guessHk(c.rank, lists, c.origin); const r = known.has(hk) ? hk : 'Λοχίες';
    const a = cadreAbsOn(s, c.id, date);
    // ΕΠΟΠ/ΟΒΑ με υπηρεσίες: η κατάσταση που έγραψες, αλλιώς η θέση της μέρας στις Υπηρεσίες (η απαλλαγή μόνο με το χέρι)
    const dk = c.pid != null ? onDuty.get(c.pid) : undefined;
    const col = (a && cadreAbsOf(a.kind, s.settings.lists)?.[2]) || rosterCol(s, c.id, date) || dk?.col;
    who.push({ kind: 'cadre', c, row: r, col: col ? hkColOk(col, lists) : null, attached: false, origin: c.origin || '', rank: c.rank });
  }
  const at = hkMin(s.rules); const noCol: { p: Person; kind: string }[] = [], nc: Status[] = [];
  for (const p of strengthOn(s, date)) {
    const r = hkRankOf(p.rank, s.settings.lists, p.origin);
    // γύρισε ως την ώρα της ΗΚΑΙ: παρών εκείνη τη μέρα (Michael, 18/10)· φεύγει για άδεια μετά την ώρα της: παρών ως να φύγει (Michael, 1/11)
    nc.length = 0;
    const col = soldierCol(s, notLeftYet(statusesFrom(live(s), p.id, date, at), date, at), onDuty.get(p.id), date, at, nc);
    if (nc.length) noCol.push({ p, kind: upper(nc[0].kind || '') });
    who.push({ kind: 'soldier', p, row: r, col, attached: !!p.attached, origin: p.origin || '', rank: p.rank });
  }
  return { who, rows, absKeys: absKeysOf(lists), fixed, manual: s.hkaiManual?.[date]?.cells || {}, noCol };
}
export function hkaiCounts(s: AppState, date: ISODate): Hkai {
  const g = s.guards[date] || {};
  const cls = hkaiClassify(s, date);
  const cols: Record<string, Person[]> = {};
  const lists = s.settings.lists, kolK = kolKeysOf(lists), absK = absKeysOf(lists);
  [...kolK, ...absK].forEach(k => (cols[k] = []));
  const rank: Record<string, HkaiRow> = {};
  const cl = (s.cadreList || []).filter(c => c.active);
  cls.rows.forEach(r => (rank[r] = { n: cls.fixed[r], attached: 0, c: {} }));
  let cadreKol = 0, cadreAway = 0; const cadreCols: Record<string, Cadre[]> = {};
  let soldiers = 0;
  for (const w of cls.who) {
    rank[w.row].n++;
    if (w.kind === 'cadre') {
      const col = w.col;
      if (col) { rank[w.row].c[col] = (rank[w.row].c[col] || 0) + 1; (cadreCols[col] ||= []).push(w.c!); if (isKolCol(col, lists)) cadreKol++; else cadreAway++; }
    } else {
      soldiers++; if (w.attached) rank[w.row].attached++;
      if (w.col) { cols[w.col].push(w.p!); rank[w.row].c[w.col] = (rank[w.row].c[w.col] || 0) + 1; }
    }
  }
  const noCol = cls.noCol;
  let kol = kolK.reduce((a, k) => a + cols[k].length, 0) + cadreKol, apo = absK.reduce((a, k) => a + cols[k].length, 0) + cadreAway;
  // ό,τι γράφει ο χρήστης με το χέρι (σιδηρουργείο, πρατήριο, φυλάκια, αποσπασμένοι…, μισθοτροφοδοτηθέντες «ab»)
  const man = cls.manual;
  for (const r of Object.keys(man)) {
    if (!rank[r]) continue;
    for (const [k, v] of Object.entries(man[r])) {
      if (!v) continue;
      rank[r].c[k] = (rank[r].c[k] || 0) + v;
      if (isKolCol(k, lists)) kol += v; else if (isAbsCol(k, lists)) apo += v;
    }
  }
  const cadre = cl.length || hkRowList(lists).reduce((a, r) => a + (s.settings.cadre[r] || 0), 0);
  return { cols, cadre: cadreCols, rank, noCol, kol, apo, total: soldiers + cadre, avail: soldiers + cadre - apo, guardsN: Object.keys(g).length, soldiers, cadreN: cadre };
}

// --------------------------- Κωλυόμενοι (Michael, 24/10) ---------------------------
// Δήλωση στρατιώτη με υπηρεσία που δεν είναι δική μας (π.χ. «Υπηρεσία ΣΤΕΠ»): από–έως μέρες, προαιρετικά με ώρες (hours.ts: το τέλος
// το κόβει το statusesFrom, η ώρα έναρξης την πρώτη μέρα εδώ). Δεν μπαίνει στις δικές μας υπηρεσίες (dutyBlock: αυτόματη, «Επόμενος»,
// εναλλαγή τον προσπερνούν, με το χέρι μπαίνει με αιτία)· η σειρά δικαιοσύνης δεν αλλάζει. minus: αφαιρείται από τους παρόντες και μπαίνει
// στην ΗΚΑΙ στη στήλη hkCol (ή σε καμία, '-')· χωρίς minus μένει παρών και εκτός ΗΚΑΙ. noOut: κόβει την έξοδο (outBlock).
const kolStarted = (x: Status, date: ISODate, at: number) => !(x.from === date && x.fromTime && mins(x.fromTime) > at);
const kolMinus = (ss: Status[], date: ISODate, at: number, lists?: UserLists) => ss.find(x => ((x.type === 'KOL' && x.minus) || (x.type === 'LEAVE' && leaveMode(x, lists) === 'kol')) && kolStarted(x, date, at));
// Εισαγωγή ΣΤΕΠ (Michael, 29/10): κωλυόμενος αυτόματα που αφαιρείται από τους παρόντες (col: STEP_COL, κενό αν δεν μετρά σε στήλη της ΗΚΑΙ)· με ώρα εισαγωγής μετρά από εκείνη την ώρα
// (όπως ο κωλυόμενος). Δηλωμένος κωλυόμενος με αφαίρεση την ίδια στιγμή υπερισχύει: ένας άνθρωπος, μία φορά.
const stepOn = (ss: Status[], date: ISODate, at: number) => ss.find(x => TYPES[x.type].kolAuto && kolStarted(x, date, at));
export interface KolRow { p: Person; st: Status; col: string; minus: boolean }
// cols: όλοι οι κωλυόμενοι παρόντες στρατιώτες ανά στήλη της ΗΚΑΙ (υπηρεσία, ΕΥ, ποινή, δηλωμένος κωλυόμενος, ΣΤΕΠ…), ίδιο άθροισμα με την ΗΚΑΙ
// στην ίδια στιγμή· n = πόσοι (όποιος έχει hkCol '-' δεν μπαίνει σε στήλη εδώ ούτε στην ΗΚΑΙ, αλλά μένει στο man/minus). man: οι δηλωμένοι κωλυόμενοι και οι ΣΤΕΠ εκείνη τη στιγμή (minus: μπαίνουν στη στήλη τους, keep: μένουν απλώς παρόντες).
export interface KolView { cols: Record<string, Person[]>; n: number; man: KolRow[]; minus: KolRow[]; keep: KolRow[] }
export function kolView(s: AppState, date: ISODate, at = hkMin(s.rules)): KolView {
  const onDuty = dutyColsOn(s, date);
  const cols: Record<string, Person[]> = {}; kolColsOf(s.settings.lists).forEach(([k]) => (cols[k] = []));
  const man: KolRow[] = []; let n = 0;
  for (const p of strengthOn(s, date)) {
    const ss = statusesAt(s, p.id, date, at);
    if (ss.some(x => isAway(x, s.settings.lists))) continue;   // απών: μετρά στους απόντες
    const col = soldierCol(s, ss, onDuty.get(p.id), date, at);
    if (col && cols[col]) { cols[col].push(p); n++; }
    const km = kolMinus(ss, date, at, s.settings.lists), sp = km ? undefined : stepOn(ss, date, at);
    const k = km || sp || ss.find(x => x.type === 'KOL' && kolStarted(x, date, at));
    if (k) man.push({ p, st: k, col: sp ? stepColOf(s.settings.lists, STEP_COL) || '' : k.type === 'LEAVE' ? leaveCol(k.kind, s.settings.lists) : kolColOf(k, s.settings.lists), minus: !!(k.minus || sp || k.type === 'LEAVE') });
  }
  return { cols, n, man, minus: man.filter(x => x.minus), keep: man.filter(x => !x.minus) };
}
