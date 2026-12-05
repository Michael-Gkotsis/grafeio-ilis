// Εξοδούχοι και παραμένοντες μιας μέρας (δείγμα 10, Excel «Εξοδούχοι / Παραμένοντες»): στη Δύναμη των εντύπων (shared/values.ts) μετρούν οι ίδιοι.
// Ώρα εξόδου: όποιος γύρισε ως τότε μετρά σαν να ήταν μέσα.
import type { ISODate } from './dates';
import { ADIK_IN, TYPES, coversDay, type AppState, type Person, type Status } from './domain';
import { strengthOn, outMinOn, postOf, statusesFrom } from './rules';
import { byName } from './hkaiText';
import { live, isAway, leavePhrase, statusLbl, type UserLists } from './ranks';
import { norm } from './text';
import { dutyAt, isWk, leaveStart, leaveText, outLbl, outNoteOf, withNote } from './weekend';
import { stillOut, retFor, retNote } from './returns';
import { DOW_FULL, addDays, dm, dow, parseD } from './dates';
import { hasTimes } from './hours';

export const byRoom = (a: Person, b: Person) => (a.room ?? 99) - (b.room ?? 99) || byName(a, b);
// Τι κρατά μέσα έναν παραμένοντα (υπηρεσία, ΣΤΕΠ, ποινή, ιατρικά, πόστο) και η παρατήρηση της μέρας: οι Παραμένοντες και το Γ της «Όλη η δύναμη»
// ss: οι καταστάσεις του από την ώρα εξόδου· hours: η υπηρεσία με τις ώρες της («Λ/Υ 14:00 → 14:00»)
export function stayNote(s: AppState, d: ISODate, p: Person, ss: Status[], hours = false): string {
  const post = postOf(s, d, p.id);
  // και η ποινή που ακόμα αιτείται κρατά μέσα (γραφέας, 10/10)
  const pend = s.statuses.filter(x => x.pid === p.id && x.type === 'PUN' && x.pending && coversDay(x, d));
  // δύο καταστάσεις του ίδιου είδους που πέφτουν την ίδια μέρα: μία φορά («ΣΤΕΠ», όχι «ΣΤΕΠ, ΣΤΕΠ»)
  const note = [...new Set([...ss.map(x => statusLbl(x, s.settings.lists)), ...pend.map(x => statusLbl(x, s.settings.lists)), post ? post.label + (hours && post.hrs ? ' ' + post.hrs : '') : '', p.post || ''].filter(Boolean))].join(', ');
  return norm(withNote(note, outNoteOf(s, d, p.id)));
}
// Σε άδεια/νοσοκομείο στην ώρα εξόδου: ούτε εξοδούχος ούτε παραμένων. ss: οι καταστάσεις του από την ώρα εξόδου (statusesFrom)· προτιμάται το νοσοκομείο
export const awayIn = (ss: Status[], lists?: UserLists): Status | null => {
  const a = ss.filter(x => isAway(x, lists) && TYPES[x.type].cat !== 'out' && !x.pending);
  return a.find(x => x.type === 'NOS') || a[0] || null;
};
export const awayAtOut = (s: AppState, d: ISODate, pid: number): Status | null => awayIn(statusesFrom(live(s), pid, d, outMinOn(s, d)), s.settings.lists);
// Το πρώτο κουμπί των Εξοδούχων για όποιον είναι σε άδεια: στη θέση του «Μένει»
export const awayName = (st: Pick<Status, 'type'>) => (st.type === 'NOS' ? 'Νοσοκομείο' : ADIK_IN[st.type] || 'Σε άδεια');
// «Κανονική άδεια ως 05/11 · γυρνά Πέμ 06/11 πρωί»: ουδέτερη σημείωση στη γραμμή του (όχι προειδοποίηση)
export function awayNote(s: AppState, d: ISODate, pid: number, st: Status): string {
  const lbl = statusLbl(st, s.settings.lists), long = st.type === 'LEAVE' ? leavePhrase(st) : lbl === TYPES[st.type].label ? TYPES[st.type].long : lbl;   // άδεια: με το είδος της, όχι «ΚΑ»
  const r = retFor(s, pid, d);
  const until = st.open ? 'χωρίς λήξη' : st.to !== d && !(st.toTime && hasTimes(st.type)) ? 'ως ' + dm(st.to) : '';
  const back = !r || r.open || r.pending ? '' : 'γυρνά ' + dow(r.day) + ' ' + dm(r.day) + ' ' + (r.time || 'πρωί') + (r.duty ? ' για υπηρεσία' : '');
  return [long + (until ? ' ' + until : ''), back].filter(Boolean).join(' · ');
}
export function outsAndStay(s: AppState, d: ISODate): { outs: { p: Person; st: Status }[]; stay: { p: Person; note: string }[] } {
  const outs: { p: Person; st: Status }[] = []; const stay: { p: Person; note: string }[] = [];
  for (const p of strengthOn(s, d)) {
    // γύρισε ως την ώρα εξόδου: μετρά σαν να ήταν μέσα (εξοδούχος ή παραμένων)
    const ss = statusesFrom(live(s), p.id, d, outMinOn(s, d));
    const o = ss.find(x => TYPES[x.type].cat === 'out');
    if (o) { outs.push({ p, st: o }); continue; }
    // έξω ακόμα από έξοδο/ΔΝ παλαιότερης μέρας (διόρθωση «γυρνά αργότερα», «δεν γυρνά»): δεν είναι παραμένων
    const held = stillOut(s, p.id, d);
    if (held) { outs.push({ p, st: held.st }); continue; }
    if (awayIn(ss, s.settings.lists)) continue; // σε άδεια/νοσοκομείο: ούτε εξοδούχος ούτε παραμένων
    stay.push({ p, note: stayNote(s, d, p, ss) });
  }
  // ανά θάλαμο, όπως έρχονται τα χαρτιά (γραφέας, 10/10)
  outs.sort((a, b) => byRoom(a.p, b.p)); stay.sort((a, b) => byRoom(a.p, b.p));
  return { outs, stay };
}
// Παρατηρήσεις εξοδούχου: ΔΝ / ΔΝ ΣΚ, η υπηρεσία της επόμενης μέρας (γυρίζει το πρωί γι' αυτήν), η άδεια που ξεκινά
// τη μέρα της ΔΝ ή την επόμενη, και η παρατήρηση της μέρας σε παρένθεση, και στο τέλος πότε γυρνά (και η διόρθωση του γραφείου):
// «ΔΝ ΣΚ, ΥΠΗΡΕΣΙΑ ΚΥΡΙΑΚΗ Λ/Υ 14:00, ΑΔΕΙΑ ΑΠΟ ΔΕΥΤΕΡΑ 19/10 (ΙΑΤΡΟΣ ΣΤΕΠ), ΓΥΡΝΑ ΚΥΡΙΑΚΗ 18/10 06:00 (Λ/Υ ΑΠΟ 14:00)»
export function outsNote(s: AppState, d: ISODate, pid: number, st: Status, ret = true): string {
  const duty = st.type === 'DN' ? dutyAt(s, addDays(d, 1), pid) : null;
  const lv = st.type === 'DN' ? leaveStart(s, d, pid) : undefined;
  const auto = [st.type === 'DN' ? outLbl(st) : isWk(st) ? 'ΔΝ ΣΚ' : '', duty && 'ΥΠΗΡΕΣΙΑ ' + DOW_FULL[parseD(addDays(d, 1)).getDay()] + ' ' + duty.label + (duty.time ? ' ' + duty.time : ''), lv && leaveText(lv)].filter(Boolean).join(', ');
  // στο τέλος πότε γυρνά (retFor, με τις ίδιες λέξεις της οθόνης «Ποιοι γυρίζουν και πότε»· και όταν η άδειά του τελειώνει σήμερα)
  // (ret = false: στη μορφή «Όλη η δύναμη» η επιστροφή είναι στη στήλη ΓΥΡΝΑ)
  const r = ret ? retFor(s, pid, d) : null;
  return [norm(withNote(auto, outNoteOf(s, d, pid))), r && norm(retNote(r))].filter(Boolean).join(', ');
}
