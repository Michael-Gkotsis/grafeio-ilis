// ΗΚΑΙ, πίσω σελίδα: οι «Αποφάσεις Διοικητή» (3. ΑΔΕΙΕΣ, 4. ΠΟΙΝΕΣ, 5. ΑΙΤΗΣΕΙΣ) ως αριθμημένες προτάσεις, μία ανά γραμμή,
// «1. …» (Michael, 17/10). Ίδιες γραμμές για την προεπισκόπηση στην οθόνη και για το Excel (main/exports.ts).
import { addDays, hkDate, hkDay, type ISODate } from './dates';
import { ADIK_APS_TYPES, ADIK_WORD, OUT_NOTE, hkLvOn, lyOff, type AppState, type Person, type PersonRequest, type Status } from './domain';
import { dutyBlock, personMap, postBy } from './rules';
import { hkWho, punGroupKey, punText } from './punish';
import { collator, upper } from './text';
import { genitive } from './greek';
import { HK } from './unit';
import { lvStart, preOf } from './hours';
import { isUnit } from './mode';
import { live, apsMove, apsMoveCol, cadreAbsOf, cadreLeaveKey, hkColOwn, leaveName, leavePhrase, leaveTextOf, rankTxt, type UserLists } from './ranks';
import { cadreStatusOf, orderedCadre } from './cadre';

// Κομμάτι κειμένου· u = υπογραμμισμένο (η διάρκεια της ποινής)
export interface Run { t: string; u?: boolean }
export type Line = Run[];

export const byName = (a: Person, b: Person) => collator.compare(a.last, b.last) || collator.compare(a.first, b.first);
// «1. », «2. » μπροστά από κάθε πρόταση
const numbered = (ls: Line[]): Line[] => ls.map((l, i) => [{ ...l[0], t: (i + 1) + '. ' + l[0].t }, ...l.slice(1)]);

// 4. ΠΟΙΝΕΣ: όσες επιβλήθηκαν αυτή τη μέρα (ημερομηνία τιμωρίας, αλλιώς η έναρξη). Ισχύουν αμέσως, χωρίς έγκριση.
// Ίδια ποινή σε πολλούς: μία πρόταση με όλους. «1. Ο ΣΤΡ (ΠΖ) … ΤΙΜΩΡΗΘΗΚΕ ΤΗΝ 12 ΟΚΤ 26 ΑΠΟ ΤΟΝ … ΜΕ <u>ΔΥΟ (02) ΗΜΕΡΕΣ ΚΡΑΤΗΣΗ</u>, ΔΙΟΤΙ ….»
export function hkaiPunLines(s: AppState, d: ISODate): Line[] {
  const pm = personMap(s.people); const groups = new Map<string, { st: Status; ps: Person[] }>();
  for (const x of s.statuses) {
    if (x.type !== 'PUN' || (x.on || x.from) !== d || !pm.has(x.pid)) continue;
    const k = punGroupKey(x, s.settings.lists); const g = groups.get(k);
    if (g) g.ps.push(pm.get(x.pid)!); else groups.set(k, { st: x, ps: [pm.get(x.pid)!] });
  }
  const list = [...groups.values()].map(g => ({ ...g, ps: g.ps.sort(byName) })).sort((a, b) => byName(a.ps[0], b.ps[0]));
  return numbered(list.map(({ st, ps }) => { const t = punText(ps, st, s.settings.lists); return [{ t: t.before }, { t: t.dur, u: true }, { t: t.after }]; }));
}

// 6. ΛΟΙΠΑ: Άγνοια, Λιποταξία, Αδικαιολόγητη απουσία (Michael, 17/11) και Απόσπαση (18/11). Την ημέρα έναρξης «ΣΤΡ (ΠΖ) ΕΠΩΝΥΜΟ ΟΝΟΜΑ: ΣΕ ΑΓΝΟΙΑ ΤΗΝ 15 ΟΚΤ 26.»
// (η ελεύθερη σημείωση της κατάστασης στο τέλος), και την ημέρα επιστροφής (η επόμενη της τελευταίας ημέρας «έως») «…: ΕΠΕΣΤΡΕΨΕ ΤΗΝ 18 ΟΚΤ 26 ΑΠΟ ΑΓΝΟΙΑ.».
// Πρώτα οι εκκινήσεις, μετά οι επιστροφές, κάθε ομάδα αλφαβητικά· αριθμημένες. Χωρίς λήξη: δεν υπάρχει επιστροφή. Κενό όταν δεν υπάρχει τέτοια κατάσταση.
export function hkaiAdikLines(s: AppState, d: ISODate): Line[] {
  const pm = personMap(s.people); const prev = addDays(d, -1);
  const rows: { st: Status; p: Person; back: boolean }[] = [];
  for (const x of s.statuses) {
    if (!ADIK_APS_TYPES.includes(x.type) || x.pending) continue; const p = pm.get(x.pid); if (!p?.active) continue;
    if (apsMove(x, s.settings.lists) && !apsMoveCol(x, s.settings.lists)) continue;   // λόγος κίνησης «πουθενά» ή «Παρών»: καμία γραμμή (Michael, 1/12)
    if (x.from === d) rows.push({ st: x, p, back: false });
    else if (!x.open && x.to === prev && x.to >= x.from) rows.push({ st: x, p, back: true });
  }
  rows.sort((a, b) => Number(a.back) - Number(b.back) || byName(a.p, b.p) || a.st.id.localeCompare(b.st.id));
  // λόγος κίνησης που μένει σε δύναμη: «ΣΕ ΣΧΟΛΕΙΟ ΤΗΝ 15 ΟΚΤ 26 (ΠΟΥ).» (το «πού» είναι η σημείωση της κατάστασης)
  const mv = (x: Status) => !!apsMove(x, s.settings.lists);
  const note = (x: Status) => { const n = (x.note || '').trim().replace(/[.\s]+$/, ''); return n ? (mv(x) ? ' (' + n + ')' : ' ' + n) : ''; };
  const word = (x: Status) => (mv(x) ? x.kind!.trim() : ADIK_WORD[x.type]);
  return numbered(rows.map(({ st, p, back }): Line => [{ t: upper(hkWho(p) + ': ' + (back ? 'ΕΠΕΣΤΡΕΨΕ ΤΗΝ ' + hkDate(d) + ' ΑΠΟ ' + word(st) : 'ΣΕ ' + word(st) + ' ΤΗΝ ' + hkDate(d) + note(st)) + '.') }]));
}

// Τι αιτείται: «ΚΑΝΟΝΙΚΗ ΑΔΕΙΑ ΓΙΑ ΤΗΝ ΠΑΡ 16 ΟΚΤ 26 <αιτιολόγηση>» ή το κείμενο της αίτησης. Με lists: το «Κείμενο στην ΗΚΑΙ» του είδους
// και η κατεύθυνση (leaveHk, leaveDest)
export const reqWhat = (x: PersonRequest, lists?: UserLists) => (x.leave ? leaveHk(x.leave, lists) + ' ' + hkRange(x.leave) + leaveDest(x.leave, lists) + (x.text ? ' ' + x.text : '') : x.text);
// 5. ΑΙΤΗΣΕΙΣ: «1. ΣΤΡ (ΔΒ-ΗΠ) ΔΕΜΕΛΗΣ ΑΝΑΣΤΑΣΙΟΣ: ΑΙΤΕΙΤΑΙ …», και στο τέλος ό,τι γράφτηκε ελεύθερα στην οθόνη της ΗΚΑΙ
export function hkaiReqLines(s: AppState, d: ISODate): Line[] {
  const pm = personMap(s.people);
  const out: Line[] = numbered(s.requests.filter(x => x.date === d && pm.has(x.pid))
    .map(x => ({ x, p: pm.get(x.pid)! })).sort((a, b) => byName(a.p, b.p) || a.x.id.localeCompare(b.x.id))
    .map(({ x, p }) => [{ t: upper(hkWho(p) + ': αιτείται ' + reqWhat(x, s.settings.lists) + '.') }]));
  const free = s.hkaiManual?.[d]?.text?.ait?.trim();
  if (free) out.push([{ t: free }]);
  return out;
}

export { leavePhrase, leaveName };
// Πώς γράφεται το είδος στην ΗΚΑΙ (3. ΑΔΕΙΕΣ, 5. ΑΙΤΗΣΕΙΣ): το «Κείμενο στην ΗΚΑΙ» που όρισες στις Λίστες, αλλιώς το όνομα του είδους.
// Οι Εξοδούχοι, τα Έντυπα και η Φρουρά λένε πάντα το είδος (leavePhrase).
export const leaveHk = (st: Pick<Status, 'type' | 'kind'>, lists?: UserLists): string => upper(leaveTextOf(st, lists)?.t?.trim() || leavePhrase(st));
// « ΜΕ ΚΑΤΕΥΘΥΝΣΗ ΚΟΡΙΝΘΟ»: μόνο όταν το είδος έχει τη ρύθμιση και η άδεια έχει κατεύθυνση (αλλιώς κενό)
export const leaveDest = (st: Pick<Status, 'type' | 'kind' | 'dest'>, lists?: UserLists): string => {
  const d = st.dest?.trim(); return d && leaveTextOf(st, lists)?.dest ? upper(' ΜΕ ΚΑΤΕΥΘΥΝΣΗ ' + d) : '';
};
// Βοήθεια κάτω από το πεδίο «Κατεύθυνση» (Δήλωση, Αίτηση, Ώρες και κατεύθυνση): γράφεται ή όχι στην ΗΚΑΙ, ανάλογα με το είδος
export function destNote(st: Pick<Status, 'type' | 'kind'>, dest: string, lists?: UserLists): string {
  if (!dest.trim()) return 'Προαιρετικό · κενό = δεν γράφεται πουθενά.';
  if (leaveTextOf(st, lists)?.dest) return 'Γράφεται στην ' + HK() + '.';
  return 'Φαίνεται στις Άδειες και στο Excel. Δεν γράφεται στην ' + HK() + ' για «' + (st.type === 'HON' ? 'Τιμητική' : st.type === 'SICK' ? 'Αναρρωτική' : st.kind?.trim() || 'Κανονική') + '»: άνοιξέ το στις Λίστες › Είδη άδειας.';
}
// Στέλεχος: το «Κείμενο στην ΗΚΑΙ» της κατάστασής του (Σ:κωδικός), αλλιώς «Κανονική άδεια»…
export const cadreLeaveHk = (kind: string, label: string, lists?: UserLists): string => {
  const code = cadreAbsOf(kind, lists)?.[0]; const t = code ? lists?.leaveText?.[cadreLeaveKey(code)]?.t?.trim() : '';
  return t ? upper(t) : leaveName({ type: 'LEAVE', kind: label });
};
// «ΓΙΑ ΤΗΝ ΠΑΡ 16 ΟΚΤ 26» ή «ΑΠΟ ΠΑΡ 16 ΟΚΤ 26 ΕΩΣ ΚΥΡ 18 ΟΚΤ 26», με τις ώρες αν γράφτηκαν
export function hkRange(x: Pick<Status, 'from' | 'to' | 'fromTime' | 'toTime' | 'open' | 'leaveFrom'>): string {
  // προαναχώρηση: η άδεια γράφεται από την επίσημη πρώτη μέρα (χωρίς ώρα) και στο τέλος η προαναχώρηση: «… ΜΕ ΠΡΟΑΝΑΧΩΡΗΣΗ ΔΕΥ 30 ΝΟΕ 26 14:00»
  const pre = preOf(x);
  if (pre && !x.open) {
    const back0 = x.toTime ? ' ' + x.toTime : '';
    return 'ΑΠΟ ' + hkDay(lvStart(x)) + ' ΕΩΣ ' + hkDay(x.to) + back0 + ' ΜΕ ΠΡΟΑΝΑΧΩΡΗΣΗ ' + hkDay(pre.date) + (pre.time ? ' ' + pre.time : '');
  }
  const a = hkDay(x.from) + (x.fromTime ? ' ' + x.fromTime : ''), back = x.toTime && !x.open ? ' ' + x.toTime : '';
  if (x.open) return 'ΑΠΟ ' + a + ' (ΧΩΡΙΣ ΛΗΞΗ)';
  if (x.from === x.to && !x.fromTime && !back) return 'ΓΙΑ ΤΗΝ ' + a;
  // μία μέρα με μόνο τη μία ώρα: «ΓΙΑ ΤΗΝ ΠΑΡ 16 ΟΚΤ 26 ΑΠΟ 14:00» / «… ΕΩΣ 22:00»
  if (x.from === x.to && !(x.fromTime && back)) return 'ΓΙΑ ΤΗΝ ' + hkDay(x.from) + (x.fromTime ? ' ΑΠΟ ' + x.fromTime : ' ΕΩΣ' + back);
  return 'ΑΠΟ ' + a + ' ΕΩΣ ' + (x.from === x.to ? back.trim() : hkDay(x.to) + back);
}
// 3. ΑΔΕΙΕΣ: άδειες και αναρρωτικές που ξεκινούν τη μέρα. Όσες ζητήθηκαν με αίτηση δεν ξαναγράφονται: στην πίσω σελίδα
// μένει μόνο η αίτηση, μία φορά, και απλά εγκρίνεται (Michael, 18/10). «1. ΣΤΡ (ΔΒ-ΗΠ) ΔΕΜΕΛΗΣ ΑΝΑΣΤΑΣΙΟΣ: ΚΑΝΟΝΙΚΗ ΑΔΕΙΑ ΑΠΟ … ΕΩΣ ….»
// Γράφονται μόνο αν είναι ανοιχτό το «Άδειες στο 3. Άδειες» της μέρας (hkLvOn: της μέρας, αλλιώς η προεπιλογή· Michael 24/10).
// Πρώτα τα στελέχη σε δύναμη (σειρά ιεραρχίας) με άδεια στις στήλες Κ.Άδ., Ειδ. ή Αναρρωτική της ΗΚΑΙ, μετά οι στρατιώτες σε δύναμη,
// με μία αρίθμηση· στο τέλος το ελεύθερο κείμενο της οθόνης, χωρίς αριθμό.
const CADRE_LEAVE_COLS = ['ka', 'eid', 'an'];
// και η δική σου στήλη της ομάδας «Απόντες» (Ρυθμίσεις › Δικές μου στήλες ΗΚΑΙ): μετρά ως άδεια όπως η Κ.Άδ.
const isLeaveCol = (col: string, lists?: UserLists) => CADRE_LEAVE_COLS.includes(col) || hkColOwn(col, lists)?.grp === 'abs';
// οι γραμμές χωρίς αρίθμηση, χωριστά για στελέχη και στρατιώτες (η Ημερήσια Διαταγή τις θέλει σε δύο πίνακες)
function leaveParts(s: AppState, d: ISODate, force = false): { cadre: Line[]; soldiers: Line[] } {
  if (!force && !hkLvOn(s, d)) return { cadre: [], soldiers: [] };
  const pm = personMap(s.people);
  const leave = (x: Status) => x.type === 'LEAVE' || x.type === 'HON' || x.type === 'SICK';
  const cadre = orderedCadre(s.cadreList || []).filter(c => c.active).flatMap(c => (s.cadreAbs || []).filter(a => a.cid === c.id && a.from === d)
    .map(a => ({ c, st: cadreStatusOf(a, s.settings.lists) })).filter(x => isLeaveCol(x.st.col, s.settings.lists))
    .sort((a, b) => a.st.abs.id.localeCompare(b.st.abs.id)));
  return {
    cadre: cadre.map(({ c, st }): Line => [{ t: upper([rankTxt(c), c.spec ? '(' + c.spec + ')' : '', c.last, c.first].filter(Boolean).join(' ') + ': ' + cadreLeaveHk(st.abs.kind, st.label, s.settings.lists) + ' ' + hkRange(st.abs) + '.') }]),
    soldiers: s.statuses.filter(x => leave(x) && pm.get(x.pid)?.active && !x.req && x.from === d)
      .map(x => ({ x, p: pm.get(x.pid)! })).sort((a, b) => byName(a.p, b.p) || a.x.id.localeCompare(b.x.id))
      .map(({ x, p }): Line => [{ t: upper(hkWho(p) + ': ' + leaveHk(x, s.settings.lists) + ' ' + hkRange(x) + leaveDest(x, s.settings.lists) + '.') }])
  };
}
export function hkaiLeaveLines(s: AppState, d: ISODate): Line[] {
  if (!hkLvOn(s, d)) return [];
  const { cadre, soldiers } = leaveParts(s, d);
  const out = numbered([...cadre, ...soldiers]);
  const free = s.hkaiManual?.[d]?.text?.lv?.trim();
  if (free) out.push([{ t: free }]);
  return out;
}
// Ημερήσια Διαταγή: οι άδειες των στελεχών, και των στρατιωτών (με το ελεύθερο κείμενο της ΗΚΑΙ), καθεμία με δική της αρίθμηση.
// Γράφονται πάντα, όποια κι αν είναι η επιλογή «Άδειες στο 3. Άδειες» της ΗΚΑΙ: η ΗΔ ανακοινώνει τις άδειες της μέρας
export const hkaiCadreLeaveLines = (s: AppState, d: ISODate): Line[] => numbered(leaveParts(s, d, true).cadre);
export function hkaiSoldierLeaveLines(s: AppState, d: ISODate): Line[] {
  const out = numbered(leaveParts(s, d, true).soldiers); const free = s.hkaiManual?.[d]?.text?.lv?.trim();
  if (free) out.push([{ t: free }]);
  return out;
}

// 1. ΕΓΓΡΑΦΕΣ / 2. ΔΙΑΓΡΑΦΕΣ: όσοι μπήκαν στη δύναμη ή βγήκαν εκτός δύναμης τη μέρα, με τα στοιχεία τους από το Δυναμολόγιο,
// και μετά ό,τι γράφτηκε ελεύθερα στην οθόνη της ΗΚΑΙ. «1. ΣΤΡ (ΠΖ) ΕΠΩΝΥΜΟ ΟΝΟΜΑ ΤΟΥ ΠΑΤΡΩΝΥΜΟΥ, ΑΣΜ …, ΕΣΣΟ …: <λόγος>.»
export function personLine(p: Person): string {
  return upper([rankTxt(p), p.spec ? '(' + p.spec + ')' : '', p.last, p.first, p.father ? 'του ' + genitive(p.father) : ''].filter(Boolean).join(' ')
    + (p.asm ? ', ΑΣΜ ' + p.asm : '') + (p.essos ? ', ΕΣΣΟ ' + p.essos : ''));
}
// Ο λόγος της διαγραφής: από το φύλλο «ΕΚΤΟΣ ΔΥΝΑΜΗΣ» («Εκτός δύναμης: μετάθεση») ή οι σημειώσεις του
export const outReason = (p: Person) => (p.notes.startsWith(OUT_NOTE) ? p.notes.slice(OUT_NOTE.length).replace(/^[:\s]+/, '') : p.notes).trim();
export const movesOn = (s: AppState, field: 'inOn' | 'outOn', d: ISODate) => s.people.filter(p => p[field] === d).sort(byName);
function moveLines(s: AppState, d: ISODate, field: 'inOn' | 'outOn', free: 'egr' | 'dia'): Line[] {
  const unit = isUnit(s.settings);   // μονάδα: «ΗΡΘΕ ΑΠΟ <από πού>» στις ΕΓΓΡΑΦΕΣ
  const out = numbered(movesOn(s, field, d).map(p => { const why = field === 'outOn' ? outReason(p) : unit && p.came ? 'ΗΡΘΕ ΑΠΟ ' + p.came : '';  return [{ t: personLine(p) + (why ? ': ' + upper(why.replace(/[.\s]+$/, '')) : '') + '.' }]; }));
  const t = s.hkaiManual?.[d]?.text?.[free]?.trim();
  if (t) out.push([{ t }]);
  return out;
}
export const hkaiEgrLines = (s: AppState, d: ISODate) => moveLines(s, d, 'inOn', 'egr');
export const hkaiDiaLines = (s: AppState, d: ISODate) => moveLines(s, d, 'outOn', 'dia');

export const lineText = (l: Line) => l.map(r => r.t).join('');
export const linesText = (ls: Line[]) => ls.map(lineText).join('\n');
// Γραμμές που πιάνει το κελί στο χαρτί: στο κελί του προτύπου (G11:K11) χωρούν περίπου 130 χαρακτήρες ανά γραμμή
export const HK_LINE_CHARS = 130;
export const paperLines = (ls: Line[], chars = HK_LINE_CHARS) => ls.reduce((a, l) => a + Math.max(1, Math.ceil(lineText(l).length / chars)), 0);

// Όργανα υπηρεσίας › Λ/Υ και Δ/Υ: όποιος είναι στη θέση τη μέρα (με το χέρι ή από τη συμπλήρωση)· αν η θέση είναι κενή,
// ο μόνιμος Λ/Υ ή Δ/Υ, όταν είναι σε δύναμη και δεν τον κρατά κάποια κατάσταση (Michael, 17/10)
export function hkOrgans(s: AppState, d: ISODate): { ly?: number; dy?: number } {
  const g = s.guards[d] || {}; const pm = personMap(s.people); const out: { ly?: number; dy?: number } = {};
  for (const k of ['ly', 'dy'] as const) {
    // Λ/Υ ή Δ/Υ ανενεργός ή διαγραμμένος (Michael, 1/12): η γραμμή μένει κενή και ο μόνιμος δεν γράφεται· όποιος ήταν ήδη γραμμένος μια περασμένη μέρα μένει
    if (lyOff(s.settings, k)) { if (g[k] != null) out[k] = g[k]; continue; }
    const f = s.settings.fixed?.[k]; const post = postBy(s, k);
    const id = g[k] ?? (f && pm.get(f)?.active && !dutyBlock(live(s), d, f, post, s.settings.lists) ? f : undefined);
    if (id != null) out[k] = id;
  }
  return out;
}
