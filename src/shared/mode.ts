// Λειτουργία κέντρου ή μονάδας (Michael, 13/11): το κέντρο εκπαίδευσης έχει μία ΕΣΣΟ τη φορά, η μονάδα συνεχή ροή με
// στρατιώτες από πολλές ΕΣΣΟ. Λείπει = κέντρο: όποιος δεν το πειράξει δεν βλέπει καμία αλλαγή.
import { addDays, daysBetween, MONTHS, type ISODate } from './dates';
import type { AppState, Move, Person, Settings } from './domain';
import { itemKey, listOf, type UserLists } from './ranks';
import { ESSO_SERIES, essoPersonTxt, nextEsso, parseEsso, type Esso } from './esso';

export const isUnit = (st?: Pick<Settings, 'mode'> | null): boolean => st?.mode === 'unit';

// Μήνας κατάταξης κάθε σειράς από το 2026: Α΄ Φεβρουάριος, Β΄ Μάιος, Γ΄ Αύγουστος, Δ΄ Νοέμβριος
export const ESSO_MONTH: Record<Esso['s'], number> = { Α: 2, Β: 5, Γ: 8, Δ: 11 };
// Πότε απολύεται περίπου: ο μήνας κατάταξης + 12 μήνες (months: 9 για Θράκη/νησιά κ.λπ.). y/m: μήνας 1–12
// Λ4: ο μήνας κατάταξης κάθε σειράς όπως τον όρισες στις Ρυθμίσεις (settings.essoMonth)· άκυρος ή λείπει = ESSO_MONTH
export type EssoMonths = Record<Esso['s'], number>;
export function essoMonthsOf(st?: Pick<Settings, 'essoMonth'> | null): EssoMonths {
  const o = st?.essoMonth; if (!o) return ESSO_MONTH;
  const r = { ...ESSO_MONTH }; for (const s of ESSO_SERIES) { const v = o[s]; if (Number.isInteger(v) && v! >= 1 && v! <= 12) r[s] = v!; }
  return r;
}
export function essoDischarge(e: Esso, months = 12, em: EssoMonths = ESSO_MONTH): { y: number; m: number } {
  const t = e.y * 12 + (em[e.s] - 1) + months;
  return { y: Math.floor(t / 12), m: (t % 12) + 1 };
}
export const dischargeLabel = (d: { y: number; m: number }) => MONTHS[d.m - 1] + ' ' + d.y;
// η τελευταία μέρα του μήνα (για το «σε N μέρες»)
export const monthEnd = (d: { y: number; m: number }): ISODate => { const n = d.m === 12 ? 1 : d.m + 1, y = d.m === 12 ? d.y + 1 : d.y; return addDays(y + '-' + String(n).padStart(2, '0') + '-01', -1); };
// Πόσες μέρες ως το τέλος του μήνα απόλυσης (αρνητικό = πέρασε)
export const daysToDischarge = (d: { y: number; m: number }, today: ISODate): number => daysBetween(today, monthEnd(d)) - 1;

// η ΕΣΣΟ του ατόμου όπως γράφεται στο Δυναμολόγιο («2026 Γ΄»), ό,τι κι αν έχει γραφτεί στην καρτέλα (2026 Γ', Γ΄ ΕΣΣΟ 2026)
export const essoKeyOf = (p: Pick<Person, 'essos'>): string => { const e = parseEsso(p.essos); return e ? essoPersonTxt(e) : (p.essos || '').trim(); };
const eKey = (e: Esso) => e.y * 4 + ESSO_SERIES.indexOf(e.s);
// Η σειρά που ξεκίνησε τελευταία ως σήμερα (Φεβ Α΄, Μάι Β΄, Αύγ Γ΄, Νοε Δ΄)· πριν τον Φεβρουάριο η Δ΄ της προηγούμενης χρονιάς
export function seasonEsso(today: ISODate, em: EssoMonths = ESSO_MONTH): Esso {
  const y = +today.slice(0, 4), m = +today.slice(5, 7);
  const by = [...ESSO_SERIES].sort((a, b) => em[b] - em[a] || ESSO_SERIES.indexOf(b) - ESSO_SERIES.indexOf(a));   // από τον μεγαλύτερο μήνα
  for (const s of by) if (em[s] <= m) return { s, y };
  return { s: by[0], y: y - 1 };
}
// Οι ΕΣΣΟ που υπάρχουν στα άτομα, με πόσοι είναι σε δύναμη και πόσοι εκτός, από την παλιότερη
export interface EssoRow { esso: Esso; txt: string; active: number; inactive: number }
export function essoRows(people: Person[]): EssoRow[] {
  const m = new Map<string, EssoRow>();
  for (const p of people) {
    const e = parseEsso(p.essos); if (!e) continue;
    const txt = essoPersonTxt(e); const r = m.get(txt) || { esso: e, txt, active: 0, inactive: 0 };
    if (p.active) r.active++; else r.inactive++;
    m.set(txt, r);
  }
  return [...m.values()].sort((a, b) => eKey(a.esso) - eKey(b.esso));
}
// Λίστα επιλογής ΕΣΣΟ στον νέο στρατιώτη: όσες υπάρχουν στα άτομα συν η τωρινή και οι επόμενες 2, η πιο νέα πρώτη
export function essoChoices(people: Person[], today: ISODate, em: EssoMonths = ESSO_MONTH): string[] {
  const set = new Map<number, Esso>();
  essoRows(people).forEach(r => set.set(eKey(r.esso), r.esso));
  let e = seasonEsso(today, em); set.set(eKey(e), e);   // η τωρινή σειρά του ημερολογίου
  for (let i = 0; i < 2; i++) { e = nextEsso(e, today); set.set(eKey(e), e); }
  return [...set.values()].sort((a, b) => eKey(b) - eKey(a)).map(essoPersonTxt);
}
// Η προεπιλογή για νέο: η πιο νέα ΕΣΣΟ που υπάρχει ήδη στα άτομα, αλλιώς η τωρινή του ημερολογίου
export function defaultEsso(people: Person[], today: ISODate, em: EssoMonths = ESSO_MONTH): string {
  const r = essoRows(people); return r.length ? r[r.length - 1].txt : essoPersonTxt(seasonEsso(today, em));
}

// Λόχοι / Ίλες (λίστα των Ρυθμίσεων): οι ονομασίες της λίστας με πόσοι σε δύναμη ανήκουν σε καθεμία (και όσες χρησιμοποιούνται χωρίς να είναι στη λίστα)
export interface SubRow { name: string; n: number }
export function subRows(people: Person[], lists?: UserLists): SubRow[] {
  const m = new Map<string, SubRow>();
  for (const name of listOf(lists, 'subUnits')) m.set(itemKey(name), { name, n: 0 });
  for (const p of people) { if (!p.active || !p.sub) continue; const k = itemKey(p.sub); const r = m.get(k) || { name: p.sub, n: 0 }; r.n++; m.set(k, r); }
  return [...m.values()];
}
// πάνω από αυτό το πλήθος το φίλτρο γίνεται dropdown αντί για κουμπιά
export const SUB_CHIPS_MAX = 6;
export const subKeyOf = (p: Pick<Person, 'sub'>): string => itemKey(p.sub || '');

// Απόλυση περίπου του ατόμου: 12 μήνες από την κατάταξη της ΕΣΣΟ του, ή 9 αν το έχει στην καρτέλα (serve)
export function personDischarge(p: Pick<Person, 'essos' | 'serve'>, em: EssoMonths = ESSO_MONTH): { y: number; m: number } | null {
  const e = parseEsso(p.essos); return e ? essoDischarge(e, p.serve === 9 ? 9 : 12, em) : null;
}
// Κινήσεις δύναμης που περιμένουν (δεν έχουν εφαρμοστεί), από την παλιότερη· to: ως αυτή τη μέρα (αλλιώς όλες)
export interface PendingMove { p: Person; m: Move }
export function pendingMoves(people: Person[], to?: ISODate): PendingMove[] {
  const out: PendingMove[] = [];
  for (const p of people) for (const m of p.moves || []) if (!m.done && (!to || m.on <= to)) out.push({ p, m });
  return out.sort((a, b) => a.m.on.localeCompare(b.m.on) || a.p.last.localeCompare(b.p.last, 'el'));
}
// Προγραμματισμένη αναχώρηση που ισχύει τη μέρα (μονάδα): η κίνηση «φεύγει» εφαρμόζεται το πρωί της μέρας της και σβήνει τον στρατιώτη από όλες
// τις θέσεις από τότε, άρα ο κανόνας τον μπλοκάρει από εκείνη τη μέρα (εκτός αν προηγείται δική του «ξαναμπαίνει»). Ευρετήριο ανά πίνακα ατόμων (WeakMap),
// μόνο όσοι έχουν κινήσεις που περιμένουν: καλείται χιλιάδες φορές στη συμπλήρωση. Κέντρο: μόνο η ημερομηνία εισαγωγής (παρακάτω)
const leaveIdx = new WeakMap<readonly Person[], Map<number, Move[]>>();
// Ημερομηνία εισαγωγής στο μέλλον (έλεγχος δικαιοσύνης 4/12): πριν από αυτή τη μέρα ο στρατιώτης δεν είναι ακόμα στη μονάδα, σε μονάδα και κέντρο.
// Όποιος γύρισε από κίνηση έχει inOn την επιστροφή (όπως imer.ts outCell): γι' αυτόν δεν ισχύει. Ευρετήριο ανά πίνακα ατόμων, όπως το leaveIdx
const arriveIdx = new WeakMap<readonly Person[], Map<number, ISODate>>();
// η μέρα που έρχεται ο στρατιώτης (αν είναι στο μέλλον ως προς τη μέρα d, δες notYet)· κοινός κανόνας για το ευρετήριο και το notYet
const arrivalOf = (p: Person): ISODate | undefined => (p.inOn && !p.moves?.some(m => m.dir === 'out' && m.done && !m.st) ? p.inOn : undefined);
// Δεν έχει έρθει ακόμα τη μέρα d (Michael, 4/12): μετρά στη δύναμη από την ημερομηνία εισαγωγής, όχι από τη μέρα που γράφτηκε
export const notYet = (p: Person, d: ISODate): boolean => { const a = arrivalOf(p); return !!a && d < a; };
function arriving(people: readonly Person[], pid: number): ISODate | undefined {
  let ix = arriveIdx.get(people);
  if (!ix) {
    ix = new Map();
    for (const p of people) { const a = arrivalOf(p); if (a) ix.set(p.id, a); }
    arriveIdx.set(people, ix);
  }
  return ix.get(pid);
}
export function leavingBlock(s: Pick<AppState, 'people' | 'settings'>, date: ISODate, pid: number): string | null {
  const arr = pid > 0 ? arriving(s.people, pid) : undefined;
  if (arr && date < arr) return 'Δεν έχει έρθει ακόμα (έρχεται ' + arr.slice(8) + '/' + arr.slice(5, 7) + ')';
  if (pid <= 0 || !isUnit(s.settings)) return null;
  let ix = leaveIdx.get(s.people);
  if (!ix) {
    ix = new Map();
    for (const p of s.people) { const v = (p.moves || []).filter(m => !m.done); if (v.length) ix.set(p.id, v.sort((a, b) => a.on.localeCompare(b.on))); }
    leaveIdx.set(s.people, ix);
  }
  const v = ix.get(pid); if (!v) return null;
  let out: Move | null = null;
  for (const m of v) { if (m.on > date) break; if (m.dir === 'out') out = m; else out = null; }
  if (!out) return null;
  const why = [out.why, out.where].filter(Boolean).join(': ');
  return 'Φεύγει από τη δύναμη ' + out.on.slice(8) + '/' + out.on.slice(5, 7) + (why ? ' (' + why + ')' : '');
}
// Για τη λίστα: οι απολύσεις της ίδιας ΕΣΣΟ την ίδια μέρα γίνονται μία γραμμή «ΕΣΣΟ 2025 Γ΄ απολύεται (24)»
export interface MoveRow { key: string; on: ISODate; text: string; ids: { pid: number; id: string }[]; pid?: number }
export function moveRows(list: PendingMove[], name: (p: Person) => string): MoveRow[] {
  const rows: MoveRow[] = []; const groups = new Map<string, MoveRow>();
  for (const { p, m } of list) {
    const e = essoKeyOf(p);
    if (m.dir === 'out' && m.why === 'ΑΠΟΛΥΣΗ' && e) {
      const k = 'd|' + m.on + '|' + e; let g = groups.get(k);
      if (!g) { g = { key: k, on: m.on, text: '', ids: [] }; groups.set(k, g); rows.push(g); }
      g.ids.push({ pid: p.id, id: m.id }); g.text = 'ΕΣΣΟ ' + e + ' απολύεται (' + g.ids.length + ')';
    } else rows.push({ key: p.id + '|' + m.id, on: m.on, pid: p.id, ids: [{ pid: p.id, id: m.id }],
      text: name(p) + (m.dir === 'out' ? ' φεύγει: ' + [m.why, m.where].filter(Boolean).join(' · ') : ' ξαναμπαίνει σε δύναμη') });
  }
  return rows;
}

// Σε ΕΚΕ, εκπαίδευση ειδικότητας (Michael, 24/11): ο στρατιώτης έρχεται στη μονάδα για ένα διάστημα (από–έως, το έως προαιρετικό).
// Η ειδικότητα που εκπαιδεύεται είναι το eid. Μόνο ενημερωτικό: σήμα στη λίστα, φίλτρο και στήλες στα Έντυπα· δεν αγγίζει υπηρεσίες, έξοδο, ΗΚΑΙ.
export type EkeState = 'now' | 'soon' | 'none';
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
// now: ισχύει τη μέρα· soon: αρχίζει αργότερα· none: δεν έχει ή έληξε. Χωρίς «από» (μόνο «έως») = από την αρχή, ισχύει ως το «έως»
export function ekeState(p: Pick<Person, 'eke'>, day: ISODate): EkeState {
  const e = p.eke; if (!e || (!e.from && !e.to)) return 'none';
  if (e.from && e.from > day) return 'soon';
  return !e.to || day <= e.to ? 'now' : 'none';
}
// Γιατί δεν γίνονται δεκτές αυτές οι μέρες (κενό = εντάξει): λάθος μορφή ή μέρα που δεν υπάρχει, «έως» πριν το «από»
export function ekeWhy(from?: string | null, to?: string | null): string {
  const bad = (v: string) => { const t = new Date(v + 'T12:00:00Z'); return !ISO_DAY.test(v) || isNaN(+t) || t.toISOString().slice(0, 10) !== v; };
  for (const v of [from, to]) if (v && bad(v)) return 'Λάθος ημερομηνία στην ΕΚΕ';
  return from && to && from > to ? 'Το «Έως» της ΕΚΕ δεν μπορεί να είναι πριν από το «Από»' : '';
}
// Η ΕΚΕ όπως αποθηκεύεται: μόνο ό,τι έχει τιμή· τίποτα = χωρίς ΕΚΕ
export const cleanEke = (from?: string | null, to?: string | null): Person['eke'] =>
  from || to ? { ...(from ? { from: from as ISODate } : {}), ...(to ? { to: to as ISODate } : {}) } : undefined;
// Το σήμα δίπλα στο όνομα: «ΕΚΕ έως 12/12» (τώρα), «ΕΚΕ από 07/12» (αρχίζει αργότερα), «ΕΚΕ» (τώρα, χωρίς έως)· τίποτα όταν έληξε ή δεν έχει
export function ekeBadge(p: Pick<Person, 'eke'>, day: ISODate): { text: string; now: boolean } | null {
  const st = ekeState(p, day); if (st === 'none') return null;
  const e = p.eke!; const dm = (d: ISODate) => d.slice(8) + '/' + d.slice(5, 7);
  return st === 'soon' ? { text: 'ΕΚΕ από ' + dm(e.from!), now: false } : { text: e.to ? 'ΕΚΕ έως ' + dm(e.to) : 'ΕΚΕ', now: true };
}
