// Ημερολόγιο κωλυομένων-απόντων (Michael, 3/11): ένα κελί ανά στρατιώτη και μέρα εκπαίδευσης, με τον κωδικό της κατάστασής του.
// Το γεμίζει μόνη της η εφαρμογή (άδειες, ιατρικά, υπηρεσίες, πόστα) και ό,τι γράφεις με το χέρι (AppState.imer) μένει πάνω από
// το αυτόματο, μόνο στο ημερολόγιο. Τα σύνολα Π (παρόντες) και Α (απόντες) βγαίνουν από το «Μετρά ως» κάθε κωδικού.
import { addDays, parseD, type ISODate } from './dates';
import { ADIK_APS_TYPES, KIND_CODE, TYPES, platoonsOf, platoonShort, unitOf, type AppState, type DutyKind, type Move, type Person, type Settings } from './domain';
import { dayStatus, codeOfStatus } from './dayCode';
import { postOf } from './rules';
import { isAway, moveCode } from './ranks';
import { PRE_CODE } from './hours';
import { dayTimes } from './returns';
import { collator, normGreek, upper } from './text';

export interface ImerReq { from: ISODate; to: ISODate; all?: boolean }
export type Count = 'P' | 'A';
export type ImerTitle = 'imer' | 'ekp';
export type ImerSheets = 'unit' | 'all' | 'both';
export interface ImerCodeSet { code?: string; count?: Count }
export interface ImerSettings { title?: ImerTitle; sheets?: ImerSheets; codes?: Record<string, ImerCodeSet> }
export const IMER_TITLES: Record<ImerTitle, string> = { imer: 'ΗΜΕΡΟΛΟΓΙΟ ΚΩΛΥΟΜΕΝΩΝ-ΑΠΟΝΤΩΝ', ekp: 'ΔΥΝΑΜΟΛΟΓΙΟ ΕΚΠΑΙΔΕΥΣΗΣ' };
export const AA = 'Α/Α', EE = 'Ε/Ε', DASH = '-';
// Οι κωδικοί του πίνακα «Κωδικοί…»: key = ο προεπιλεγμένος κωδικός (ή DUTY/POST για τις υπηρεσίες και τα πόστα)
// edit: ο κωδικός αλλάζει από τον χρήστη (οι υπηρεσίες και τα πόστα βγαίνουν από τις Ρυθμίσεις)
// extra: Άγνοια / Λιποταξία (Λ5): ο κωδικός αλλάζει στις Ρυθμίσεις, αλλά στο υπόμνημα, στις προτάσεις του κελιού και στο γραμμένο με το χέρι μετρούν μόνο όταν τον έχεις αλλάξει (αλλιώς όλα όπως πριν)
export interface ImerRow { key: string; label: string; def: string; count: Count; from: string; edit: boolean; extra?: boolean }
export const IMER_ROWS: ImerRow[] = [
  { key: 'Κ.Α', label: 'Κανονική άδεια', def: 'Κ.Α', count: 'A', from: 'Άδειες', edit: true },
  { key: 'ΑΝ.ΑΔ', label: 'Αναρρωτική άδεια', def: 'ΑΝ.ΑΔ', count: 'A', from: 'Άδειες', edit: true },
  { key: PRE_CODE, label: 'Προαναχώρηση', def: PRE_CODE, count: 'A', from: 'Άδειες', edit: true },
  { key: 'ΝΟΣ', label: 'Νοσοκομείο', def: 'ΝΟΣ', count: 'A', from: 'Ιατρικά', edit: true },
  { key: 'Ε.Υ', label: 'Ελεύθερος υπηρεσίας', def: 'Ε.Υ', count: 'P', from: 'Ιατρικά', edit: true },
  { key: 'Ε.Α', label: 'Ελεύθερος ασκήσεων', def: 'Ε.Α', count: 'P', from: 'Ιατρικά', edit: true },
  { key: 'DUTY', label: 'Σκοπός · Θαλαμοφύλακας · Οπλοφύλακας · …', def: 'ΣΚ · Θ · ΟΠ · ΠΕΡ', count: 'P', from: 'Υπηρεσίες της μέρας', edit: false },
  { key: 'POST', label: 'Γραφέας · Εστιάτορας (πόστο)', def: 'ΓΡ · ΕΣΤ', count: 'P', from: 'Πόστα', edit: false },
  { key: AA, label: 'Αδικαιολόγητα απών', def: AA, count: 'A', from: 'Νέο: δηλώνεται στην καρτέλα', edit: true },
  { key: 'ΑΓ', label: 'Σε άγνοια', def: 'ΑΓ', count: 'A', from: 'Νέο: δηλώνεται στην καρτέλα', edit: true, extra: true },
  { key: 'ΛΙΠ', label: 'Σε λιποταξία', def: 'ΛΙΠ', count: 'A', from: 'Νέο: δηλώνεται στην καρτέλα', edit: true, extra: true },
  { key: EE, label: 'Εργασίες επιλαρχίας', def: EE, count: 'P', from: 'Νέο: δηλώνεται στην καρτέλα', edit: true },
  { key: DASH, label: 'Πριν την κατάταξη / μετά τη διαγραφή', def: DASH, count: 'A', from: 'Εγγραφή / διαγραφή', edit: true }
];
const ROW = new Map(IMER_ROWS.map(r => [r.key, r]));
// κωδικός υπηρεσίας ανά είδος: τα γράμματα του ημερολογίου (όχι του ελέγχου υπηρεσιών: Σ, Υ)
export const DUTY_CODES: Record<DutyKind, string> = { ...KIND_CODE, sk: 'ΣΚ', other: 'ΠΕΡ' };
const cfg = (st: Pick<Settings, 'imer'>): ImerSettings => st.imer || {};
export const imerCode = (st: Pick<Settings, 'imer'>, key: string): string => { const r = ROW.get(key); return (r?.edit && cfg(st).codes?.[key]?.code?.trim()) || r?.def || key; };
// η γραμμή μετρά στο υπόμνημα, στις προτάσεις και στο χέρι: οι κανονικές πάντα, οι «extra» μόνο αν άλλαξες κάτι
export const imerRowOn = (st: Pick<Settings, 'imer'>, r: ImerRow): boolean => r.edit && (!r.extra || !!cfg(st).codes?.[r.key]?.code?.trim() || !!cfg(st).codes?.[r.key]?.count);
export const imerCount = (st: Pick<Settings, 'imer'>, key: string, dflt: Count = 'P'): Count => cfg(st).codes?.[key]?.count || ROW.get(key)?.count || dflt;
export const imerTitle = (st: Pick<Settings, 'imer'>) => IMER_TITLES[cfg(st).title === 'ekp' ? 'ekp' : 'imer'];
export const imerSheets = (st: Pick<Settings, 'imer'>): ImerSheets => { const v = cfg(st).sheets; return v === 'all' || v === 'both' ? v : 'unit'; };

export interface ImerCell { code: string; key: string; count: Count; hand?: boolean; auto?: string }
// ο πόστος που φαίνεται ως κωδικός: ΓΡ (γραφέας), ΕΣΤ (εστιάτορας)
export function postCode(p: Pick<Person, 'post' | 'role'>): string {
  const t = normGreek((p.post || '') + ' ' + (p.role || ''));
  return /ΓΡΑΦΕΑΣ|ΓΡΑΦΕΙΟ/.test(t) ? 'ΓΡ' : /ΕΣΤΙΑΤΟΡ/.test(t) ? 'ΕΣΤ' : '';
}
// ο κωδικός που βγαίνει μόνος του, με σειρά προτεραιότητας (ο πρώτος κερδίζει): πριν την κατάταξη / μετά τη διαγραφή «-»,
// άδεια/νοσοκομείο, ΣΤΕΠ, ιατρικό (dayCode.ts), υπηρεσία της μέρας, πόστο· αλλιώς κενό (= στην εκπαίδευση)
// Η κίνηση δύναμης «Εκτός δύναμης» που κρατά τον στρατιώτη έξω τη μέρα d, και αφού γυρίσει (Michael, 1/12): από την ημέρα της ως την επιστροφή
// (η κίνηση in με of, αλλιώς η πρώτη επόμενη). Όσες κινήσεις κράτησαν τον στρατιώτη σε δύναμη (m.st) δεν μετρούν: τις δείχνει η κατάστασή τους
export function outMoveAt(p: Pick<Person, 'moves'>, d: ISODate): Move | undefined {
  const mv = p.moves; if (!mv?.length) return undefined;
  for (const m of mv) {
    if (m.dir !== 'out' || !m.done || m.st || m.on > d) continue;
    const back = mv.find(x => x.dir === 'in' && x.done && x.of === m.id) || mv.filter(x => x.dir === 'in' && x.done && x.on > m.on).sort((a, b) => a.on.localeCompare(b.on))[0];
    if (!back || d < back.on) return m;
  }
  return undefined;
}
// Έξω από τη δύναμη τη μέρα d: πριν την κατάταξη, μετά τη διαγραφή ή ανάμεσα σε διαγραφή και επιστροφή· ο κωδικός του λόγου (αν έχει), αλλιώς «-»
export function outCell(s: Pick<AppState, 'settings'>, p: Person, d: ISODate): { code: string; key: string; count: Count } | null {
  const st = s.settings; const mv = outMoveAt(p, d);
  const was = !!p.moves?.some(m => m.dir === 'out' && m.done && !m.st);   // γύρισε από κίνηση: το inOn είναι η επιστροφή, όχι η κατάταξη
  if (!mv && !(p.inOn && d < p.inOn && !was) && !(!p.active && p.outOn && d >= p.outOn)) return null;
  const c = mv ? moveCode(mv.why, st.lists) : '';
  return c ? { code: c, key: c, count: cfg(st).codes?.[c]?.count || 'A' } : { code: imerCode(st, DASH), key: DASH, count: imerCount(st, DASH) };
}
export function autoCell(s: AppState, p: Person, d: ISODate): ImerCell | null {
  const st = s.settings;
  const oc = outCell(s, p, d); if (oc) return oc;
  const x = dayStatus(s, p, d);
  if (x) {
    const def = codeOfStatus(x, st.lists, d); const known = ROW.has(def) ? def : '';
    const away = TYPES[x.type].cat === 'abs' || x.type === 'NOS' || (ADIK_APS_TYPES.includes(x.type) && isAway(x, st.lists));
    return { code: known ? imerCode(st, def) : def, key: known || def, count: known ? imerCount(st, def) : cfg(st).codes?.[def]?.count || (away ? 'A' : 'P') };
  }
  const post = postOf(s, d, p.id);
  const kind: DutyKind | null = post ? post.kind : s.dutyLog?.[d]?.find(e => e.pid === p.id)?.kind || null;
  if (kind) return { code: DUTY_CODES[kind], key: 'DUTY', count: imerCount(st, 'DUTY') };
  const pc = postCode(p);
  return pc ? { code: pc, key: 'POST', count: imerCount(st, 'POST') } : null;
}
// ό,τι γράφτηκε με το χέρι: ο κωδικός μετριέται όπως ο ίδιος κωδικός του πίνακα· ελεύθερο κείμενο = Π
export function handCount(st: Pick<Settings, 'imer'>, text: string): { key: string; count: Count } {
  const t = normGreek(text);
  for (const r of IMER_ROWS) if (imerRowOn(st, r) && normGreek(imerCode(st, r.key)) === t) return { key: r.key, count: imerCount(st, r.key) };
  return { key: text, count: 'P' };
}
export const handOf = (s: Pick<AppState, 'imer'>, d: ISODate, pid: number): string => s.imer?.[d]?.[pid] || '';
export function cellOf(s: AppState, p: Person, d: ISODate): ImerCell {
  const h = handOf(s, d, p.id);
  if (h) { const c = handCount(s.settings, h); const a = autoCell(s, p, d); return { code: h, key: c.key, count: c.count, hand: true, ...(a ? { auto: a.code } : {}) }; }
  return autoCell(s, p, d) || { code: '', key: '', count: 'P' };
}

// οι μέρες εκπαίδευσης (Κανόνες: ημέρες εβδομάδας με εκπαίδευση, χωρίς αργίες) ή όλες οι μέρες
export function imerDays(s: Pick<AppState, 'rules' | 'settings' | 'dayPlan'>, from: ISODate, to: ISODate, all = false): ISODate[] {
  const out: ISODate[] = [];
  for (let d = from; d <= to && out.length < 62; d = addDays(d, 1)) if (all || dayTimes(s, d).train) out.push(d);
  return out;
}
// Δευτέρα της εβδομάδας του d
export const mondayOf = (d: ISODate): ISODate => addDays(d, -((parseD(d).getDay() + 6) % 7));
// η προεπιλογή: 2 εβδομάδες, από τη Δευτέρα της προηγούμενης ως την Κυριακή της τρέχουσας
export const imerRange = (today: ISODate, from?: ISODate): { from: ISODate; to: ISODate } => { const f = from || addDays(mondayOf(today), -7); return { from: f, to: addDays(f, 13) }; };

export interface ImerGroup { name: string; unit: string; rooms: string; rows: Person[] }
// άτομα ανά ουλαμό (με τη σειρά των Ρυθμίσεων), αλφαβητικά· ανενεργοί μόνο αν βγήκαν μέσα ή μετά την αρχή της περιόδου
export function imerGroups(s: AppState, from: ISODate): ImerGroup[] {
  const people = s.people.filter(p => !p.cid && (p.active || (p.outOn && p.outOn >= from))); const out: ImerGroup[] = [];
  const sort = (a: Person, b: Person) => collator.compare(a.last, b.last) || collator.compare(a.first, b.first);
  const pls = platoonsOf(s.settings);
  for (const u of pls) {
    const r = u.rooms; const rooms = !r.length ? '' : r.length === 1 ? r[0] + 'ος ΘΑΛ' : r[0] + 'ος-' + r[r.length - 1] + 'ος ΘΑΛ';
    out.push({ name: u.name, unit: platoonShort(u.name), rooms, rows: people.filter(p => unitOf(p, s.settings) === platoonShort(u.name)).sort(sort) });
  }
  const rest = people.filter(p => !pls.some(u => unitOf(p, s.settings) === platoonShort(u.name))).sort(sort);
  if (rest.length) out.push({ name: 'Χωρίς ουλαμό', unit: 'Χωρίς ουλαμό', rooms: '', rows: rest });
  return out.filter(g => g.rows.length);
}
export interface ImerTotals { p: number; a: number; show: boolean }
// τα σύνολα μιας μέρας: κενό = Π· οι μέρες μετά το σήμερα δεν έχουν σύνολα (φαίνεται μόνο ό,τι έχει ήδη δηλωθεί)
export const imerTotals = (cells: ImerCell[], d: ISODate, today: ISODate): ImerTotals => {
  const a = cells.filter(c => c.count === 'A').length;
  return { p: cells.length - a, a, show: d <= today };
};
export interface ImerPart { g: ImerGroup; cells: ImerCell[][]; tot: ImerTotals[] }
export interface ImerGrid { days: ISODate[]; groups: ImerPart[] }
export function imerGrid(s: AppState, from: ISODate, to: ISODate, all: boolean, today: ISODate, only = 'all'): ImerGrid {
  const days = imerDays(s, from, to, all);
  const groups = imerGroups(s, from).filter(g => only === 'all' || g.unit === only).map(g => {
    const cells = g.rows.map(p => days.map(d => cellOf(s, p, d)));
    return { g, cells, tot: days.map((d, i) => imerTotals(cells.map(r => r[i]), d, today)) };
  });
  return { days, groups };
}
// όλη η Ίλη: άθροισμα των ουλαμών
export const sumTotals = (parts: ImerTotals[][]): ImerTotals[] => (parts[0] || []).map((_, i) => ({ p: parts.reduce((a, t) => a + t[i].p, 0), a: parts.reduce((a, t) => a + t[i].a, 0), show: parts[0][i].show }));
// οι κωδικοί που προτείνονται όταν πατάς κελί
export function handChoices(st: Pick<Settings, 'imer'>): string[] {
  const rows = IMER_ROWS.filter(r => imerRowOn(st, r) && r.key !== DASH).map(r => imerCode(st, r.key));
  return [...new Set([AA, EE, ...rows, 'ΓΡ', 'ΕΣΤ', DUTY_CODES.th, DUTY_CODES.op, DUTY_CODES.sk, DUTY_CODES.other].map(x => upper(x)))];
}
