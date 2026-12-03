// Ρυθμίσεις › Λίστες (Michael, 13/10): βαθμοί, Ο/Σ, ιατρικά, είδη ποινής, άδειας και απουσίας στελεχών που προτείνουν οι φόρμες
// και τα dropdown του Excel. Τα βασικά κρύβονται αλλά δεν σβήνονται· τα δικά σου σβήνονται μόνο αν δεν τα έχει κανείς.
// Κάθε δικό σου στοιχείο λέει ρητά πώς μετρά (γραμμή ή στήλη της ΗΚΑΙ, κείμενο ποινής): τίποτα δεν μαντεύεται. Τι κάνει ένα
// ιατρικό ή ένα είδος ποινής (υπηρεσίες, έξοδος, ΗΚΑΙ) ορίζεται στις Υπηρεσίες και αργίες (Michael, 18/10).
import { rkShort } from '../rankName';
import { useMemo, useState } from 'react';
import { html, Alert, Badge, Button, Card, useToast } from '../ui';
import { Select } from '../select';
import { useNav, useStore } from '../store';
import { isUnit } from '../../shared/mode';
import { requestLeave } from '../pending';
import { capsOrd, collator, normGreek, upper } from '../../shared/text';
import { CADRE_ABS, TYPES, type Person, type TypeKey } from '../../shared/domain';
import { MOVE_CODE_MAX, OWN_COL_TAG, hkColsOf, leaveColOpts, moveChoice, moveCodeDefault, moveColOpts, moveEffect, LEAVE_NO_COL, LIST_BASE, LIST_NAME, MED_LIKE, cadreAbsOf, cadreLeaveKey, guessHk, hkCadreRows, hkRowsOf, siUnarmed, itemKey, itemName, leaveCol, leaveEffect, leaveKey, leaveNameKey, listRows, rankTxt, weaponBack, type LeaveText, type ListId, type ListItem, type ListRow, type UserLists } from '../../shared/ranks';
import { PLAN_CODE_MAX, planCode, planCodeSet } from '../../shared/cadrePlan';
import { cadreLeaveHk, hkRange, leaveDest, leaveHk } from '../../shared/hkaiText';
import { HK_A, HK_K, hkRankOf, personMap } from '../../shared/rules';
import { hkRowLabel, HK } from '../../shared/unit';
import { punAcc, punMax } from '../../shared/punish';

const IDS: ListId[] = ['soldierRanks', 'cadreRanks', 'origins', 'specs', 'eids', 'religions', 'medKinds', 'punKinds', 'leaveKinds', 'cadreAbs', 'weaponTypes', 'weaponOut', 'siUnarmed', 'subUnits', 'moveWhys'];
const HELP = (): Record<ListId, string> => ({
  moveWhys: 'Στο «Λόγος» της Κίνησης δύναμης (καρτέλα στρατιώτη, λειτουργία μονάδας). Οι βασικοί (Μετάθεση, Απόσπαση, Απόλυση) μένουν πάντα· ό,τι γράφεις στο «Άλλο…» μπορεί να μπει εδώ. Για κάθε δικό σου λόγο διαλέγεις «Μετρά ως / Στήλη ' + HK() + '»: «Απών, πουθενά» (προεπιλογή: μένει σε δύναμη, απών στη Δύναμη και στο Σήμερα, σε καμία στήλη της ' + HK() + '), μια στήλη απόντων της ' + HK() + ' (και γραμμή «ΣΕ <ΛΟΓΟΣ> (<ΠΟΥ>)» στο 6. ΛΟΙΠΑ), «Παρών» ή «Εκτός δύναμης» (όπως πάντα: 2. ΔΙΑΓΡΑΦΕΣ). Όσο λείπει δεν μπαίνει σε υπηρεσίες ούτε βγαίνει έξοδο. Ο «Κωδικός» γράφεται στο Ημερολόγιο κωλυομένων και στον Έλεγχο υπηρεσιών τις μέρες που λείπει. Οι κινήσεις που έχουν ήδη γίνει μένουν όπως ήταν.',
  eids: 'Στο πεδίο «Ειδικότητα» της καρτέλας στοιχείων (στρατιώτη και στελέχους), ως φίλτρο στο Προσωπικό και στα Έντυπα και ως στήλη στα Έντυπα. Είναι άλλο πράγμα από το Ο/Σ (όπλο/σώμα). Δεν επηρεάζει υπηρεσίες, έξοδο ή ΗΚΑΙ και δεν γράφεται στο Excel του Δυναμολογίου. Γράφεται με κεφαλαία· ό,τι κρύψεις δεν προτείνεται πια, αλλά μένει σε όσους το έχουν.',
  religions: 'Στο πεδίο «Θρήσκευμα» της καρτέλας στοιχείων (στρατιώτη και στελέχους), ως φίλτρο στο Προσωπικό και στα Έντυπα και ως στήλη στα Έντυπα. Δεν επηρεάζει υπηρεσίες, έξοδο ή ΗΚΑΙ. Πρόσθεσε ό,τι χρειάζεσαι, π.χ. «Ορθόδοξος Μουσουλμάνος»· ό,τι κρύψεις δεν προτείνεται πια, αλλά μένει σε όσους το έχουν.',
  subUnits: 'Μόνο στη λειτουργία μονάδας. Στο πεδίο «Λόχος / Ίλη» του στρατιώτη (νέος στρατιώτης, Γρήγορη εισαγωγή, καρτέλα) και στο Δυναμολόγιο, όπου υπάρχει στήλη και φίλτρο. Γράψε τα ονόματα όπως τα θες, π.χ. 1ος ΛΟΧΟΣ, 4η ΙΛΗ. Με τα βέλη αλλάζει η σειρά, με το «Μετονομασία» αλλάζει το όνομα και στους στρατιώτες που το έχουν. Όποιο το έχει κάποιος δεν σβήνεται, μόνο κρύβεται.',
  soldierRanks: 'Στη φόρμα στρατιώτη και στο dropdown «Βαθμός» του Δυναμολογίου. Κάθε δικός σου βαθμός λέει σε ποια γραμμή της ' + HK() + ' μετρά.',
  cadreRanks: 'Στη φόρμα «Νέο στέλεχος». Ο βαθμός διαλέγει μόνος του τη γραμμή της ' + HK() + ' (αλλάζει και στη φόρμα).',
  origins: 'Στο πεδίο «Προέλευση» του στρατιώτη και του στελέχους, και στο dropdown «Προέλευση» του Δυναμολογίου όταν έχει τέτοια στήλη. Στα έντυπα γράφεται μπροστά από τον βαθμό (π.χ. ΕΠΟΠ ΛΧΙΑΣ). ΕΠΟΠ και ΟΒΑ κάνουν υπηρεσίες μόνο με το χέρι, ως το όριο του μήνα, και ως στρατιώτες μετρούν στη δική τους γραμμή της ' + HK() + '.',
  specs: 'Στη φόρμα στρατιώτη και στο dropdown «Ο/Σ» του Δυναμολογίου.',
  weaponTypes: 'Στη στήλη «Τύπος» της καρτέλας Οπλισμός και στο Excel «Οπλισμός».',
  weaponOut: 'Στην «Έξοδο όπλων» της καρτέλας Οπλισμός. Κάθε λόγος εξόδου έχει τον λόγο εισαγωγής του (π.χ. ΕΚΠ → ΛΗΞ ΕΚΠ), που μπαίνει μόνος του όταν επιστρέφει το όπλο.',
  punKinds: 'Στη δήλωση ποινής. Κάθε ποινή κόβει την έξοδο, μετρά στη στήλη «Τιμ.» και γράφεται στην ' + HK() + ' (4. Ποινές). Το «κείμενο» μπαίνει στην πρόταση «με δύο (02) ημέρες …». Σε ποιες υπηρεσίες μπαίνει κάθε είδος ορίζεις στις Υπηρεσίες και αργίες.',
  leaveKinds: 'Στη δήλωση άδειας. Τα βασικά είδη είναι απόντες, χωρίς υπηρεσίες. Για κάθε δικό σου είδος διαλέγεις τη στήλη της ' + HK() + ' και από αυτήν βγαίνει πώς μετρά παντού (Σήμερα, Δύναμη, ' + HK() + ', ΔΥΝΑΜΗ, Εξοδούχοι, υπηρεσίες): «Απ.:» απών, «Κωλ.:» κωλυόμενος (αφαιρείται από τους παρόντες, χωρίς υπηρεσία και έξοδο), «Πουθενά» παρών, με δικά σου τικ για υπηρεσίες και έξοδο. Ο «Κωδικός» γράφεται στον Έλεγχο υπηρεσιών (κενό = το όνομα). Το «Κείμενο στην ' + HK() + '» (κενό = αυτόματο) είναι πώς γράφεται το είδος στο 3. Άδειες και στο 5. Αιτήσεις (π.χ. Τιμητική → ΑΔΕΙΑ)· το Excel «Άδειες», οι Εξοδούχοι και τα Έντυπα λένε πάντα το είδος. Με «Κατεύθυνση στο κείμενο», η κατεύθυνση της άδειας γράφεται κι αυτή (… ΜΕ ΚΑΤΕΥΘΥΝΣΗ ΚΟΡΙΝΘΟ).',
  cadreAbs: 'Στην «Κατάσταση» στελέχους (καρτέλα Στελέχη). Η στήλη λέει πού μετρά στην ' + HK() + ', στους κωλυόμενους ή στους απόντες· «μόνο στη λίστα» δεν μετρά. Οι άδειες (Κ.Άδ., Ειδ., Αναρρ.) έχουν και «Κείμενο στην ' + HK() + '» για το 3. Άδειες.',
  siUnarmed: 'Όποιος έχει τέτοιο Σ.Ι. είναι άοπλος: δεν μπαίνει οπλοφύλακας ούτε σκοπός, και μετρά ως άοπλος στα «Αυστηρά Άοπλοι». Ένα δικό σου ισχύει για κάθε Σ.Ι. που αρχίζει από αυτό (χωρίς κενά και τελείες). Η «Δυνατότητα υπηρεσιών» κάθε ατόμου ισχύει όπως πριν.',
  medKinds: 'Στη δήλωση ιατρικού και στη στήλη «είδος» του Excel ΕΑ-ΕΥ. Τι κάνει κάθε ιατρικό (σε ποιες υπηρεσίες μπαίνει, αν βγαίνει έξοδο, πού μετρά στην ' + HK() + ') το ορίζεις στις Υπηρεσίες και αργίες, όπου εμφανίζεται μόλις το προσθέσεις, αρχικά χωρίς περιορισμούς. «Μόνο προειδοποίηση» (π.χ. ΠΑΡΑΠΕΜΠΤΙΚΟ 401): όταν μπαίνει σε υπηρεσία βγαίνει προειδοποίηση και η αυτόματη συμπλήρωση τον βάζει μόνο αν δεν υπάρχει άλλος. «Μόνο σημείωση» (π.χ. ΕΛ. ΞΥΡΙΣΜΑΤΟΣ): υπάρχει μόνο σαν σημείωση πάνω στον στρατιώτη, δεν αλλάζει υπηρεσίες, έξοδο, ΗΚΑΙ και Δύναμη και δεν γράφεται στο Excel. Φαίνεται στην καρτέλα του και στα Ιατρικά › Σημειώσεις· προαιρετικά και σαν σήμα στις οθόνες ή στο Excel ΕΑ-ΕΥ. Όταν το τσεκάρεις, το «μόνο προειδοποίηση» σβήνει και το ιατρικό φεύγει από τον πίνακα Καταστάσεις στις Υπηρεσίες. Ο κωδικός μπαίνει στις μέρες απουσίας του Excel «Έλεγχος υπηρεσιών» (κενό = του βασικού). Αν κάποιο φύλλο του Excel σου μετράει με τύπο, π.χ. COUNTIF(…;"ΕΑ"), το νέο όνομα δεν μετριέται εκεί.'
});
// επιλογή που έχει κάθε δικό σου στοιχείο: [πεδίο, τίτλος, επιλογές [τιμή, όνομα]]
type Pick = { f: 'hk' | 'col'; label: string; opts: [string, string][] };
const rowsOf = (l: string[]): [string, string][] => l.map(x => [x, hkRowLabel(x)]);
// καταστάσεις στελεχών: κάθε στήλη της ΗΚΑΙ, κωλυόμενοι και απόντες
const hkColsPick = (lists?: UserLists): [string, string][] => [...HK_K.filter(([k]) => k !== 'bl').map(([k, , full]) => [k, 'Κωλ.: ' + full] as [string, string]), ...hkColsOf(lists).filter(x => x.grp === 'kol').map(x => [x.key, 'Κωλ.: ' + x.name + OWN_COL_TAG] as [string, string]),
  ...HK_A.map(([k, , full]) => [k, 'Απ.: ' + full] as [string, string]), ...hkColsOf(lists).filter(x => x.grp === 'abs').map(x => [x.key, 'Απ.: ' + x.name + OWN_COL_TAG] as [string, string])];
// οι γραμμές της ΗΚΑΙ μαζί με όσες πρόσθεσες (Ρυθμίσεις › Μονάδα και έντυπα), με το όνομά τους στην ΗΚΑΛ σε λόχο
const pickOf = (id: ListId, lists?: UserLists): Pick | undefined => (id === 'soldierRanks' ? { f: 'hk', label: 'Γραμμή στην ' + HK(), opts: rowsOf(hkRowsOf(lists).nco) }
  : id === 'cadreRanks' ? { f: 'hk', label: 'Γραμμή στην ' + HK(), opts: rowsOf(hkCadreRows(lists)) } : PICK(lists)[id]);
const PICK = (lists?: UserLists): Partial<Record<ListId, Pick>> => ({
  leaveKinds: { f: 'col', label: 'Στήλη στην ' + HK(), opts: leaveColOpts(lists) },
  moveWhys: { f: 'col', label: 'Μετρά ως / Στήλη ' + HK(), opts: moveColOpts(lists, HK()) },
  cadreAbs: { f: 'col', label: 'Στήλη στην ' + HK(), opts: [['', 'Μόνο στη λίστα (δεν μετρά)'], ...hkColsPick(lists)] }
});
// ιατρικά: «ΕΛ.ΓΥΜΝ» και «ΕΛ ΓΥΜΝ» είναι το ίδιο, όπως στο Excel
const keyOf = (id: ListId) => (id === 'medKinds' ? (v: string) => itemKey(v).replace(/[^Α-ΩA-Z0-9]/g, '') : itemKey);
// κωδικός ημερολογίου: με τελεία ή κάθετο, όπως Κ.Α, Ε.Υ, για να μη μοιάζει με κωδικό υπηρεσίας
const codeOk = (c: string) => !c || (/[./]/.test(c) && c.length <= 8 && !/[,"]/.test(c));
// κωδικός λόγου κίνησης: ως 8 χαρακτήρες, χωρίς τελεία (ΣΧΟΛ, ΝΟΣΗ401)
const moveCodeOk = (c: string) => c.length <= MOVE_CODE_MAX && !/[,"]/.test(c);
// τι ισχύει για ένα στοιχείο (βασικό ή δικό σου), όπως το βλέπει η εφαρμογή
function current(id: ListId, r: ListItem, lists: UserLists): string {
  switch (id) {
    case 'soldierRanks': return hkRankOf(r.name, lists);
    case 'cadreRanks': return guessHk(r.name, lists);
    case 'leaveKinds': return leaveCol(r.name, lists);
    case 'moveWhys': return moveChoice(r.name, lists);
    case 'cadreAbs': return CADRE_ABS.find(x => x[1] === r.name)?.[2] ?? (r.col || '');
    default: return '';
  }
}
const optLbl = (p: Pick, v: string) => p.opts.find(o => o[0] === v)?.[1] || v;

export function ListsCard() {
  const { state, run } = useStore(); const toast = useToast(); const nav = useNav();
  const [id, setId] = useState<ListId>(() => (IDS.includes(nav.params.list) ? nav.params.list : 'soldierRanks'));
  const [ren, setRen] = useState<{ key: string; name: string } | null>(null);   // Λόχοι / Ίλες: μετονομασία σε εξέλιξη
  // η λίστα «Σ.Ι. άοπλων» έγινε ο πίνακας Σ.Ι. (κάρτα «Σ.Ι.»): φαίνεται μόνο σε όποιον έχει ήδη αλλάξει κάτι εκεί
  const ids = IDS.filter(v => (v !== 'subUnits' || isUnit(state.settings)) && (v !== 'siUnarmed' || !!(state.settings.lists?.siUnarmed?.add?.length || state.settings.lists?.siUnarmed?.hide?.length)));
  const [name, setName] = useState(''); const [choice, setChoice] = useState<string | null>(null);
  const [acc, setAcc] = useState(''); const [max, setMax] = useState(''); const [code, setCode] = useState(''); const [warn, setWarn] = useState(false); const [note, setNote] = useState(false); const [nBadge, setNBadge] = useState(false); const [nXl, setNXl] = useState(false); const [back, setBack] = useState(''); const [ltext, setLtext] = useState(''); const [lduty, setLduty] = useState(false); const [lout, setLout] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const lists: UserLists = state.settings.lists || {};
  const rows = listRows(lists, id);
  const pick = pickOf(id, lists);
  // ποιοι έχουν ήδη κάθε τιμή (αυτές δεν σβήνονται, μόνο κρύβονται): στρατιώτες με το id τους, στελέχη με το όνομα
  const used = useMemo(() => {
    const m = new Map<string, { pids: Set<number>; names: Set<string> }>(); const k = keyOf(id);
    const add = (v: string | undefined, pid?: number, name?: string) => {
      if (!v) return; const kk = k(v); let e = m.get(kk); if (!e) m.set(kk, e = { pids: new Set(), names: new Set() });
      if (pid != null) e.pids.add(pid); if (name) e.names.add(name);
    };
    const cName = (c?: { rank: string; origin?: string; last: string; first: string }) => (c ? rankTxt(c) + ' ' + c.last + ' ' + c.first : '');
    const cm = new Map(state.cadreList.map(c => [c.id, c]));
    if (id === 'cadreRanks') state.cadreList.forEach(c => add(c.rank, undefined, cName(c)));
    else if (id === 'origins') { state.people.forEach(p => add(p.origin, p.id)); state.cadreList.forEach(c => add(c.origin, undefined, cName(c))); }
    else if (id === 'cadreAbs') state.cadreAbs.forEach(a => add(a.kind, undefined, cName(cm.get(a.cid))));
    else if (id === 'punKinds' || id === 'leaveKinds' || id === 'medKinds') { const ok = (t: TypeKey) => (id === 'punKinds' ? t === 'PUN' : id === 'leaveKinds' ? t === 'LEAVE' : MED_LIKE.includes(t)); state.statuses.forEach(x => { if (ok(x.type)) add(x.kind || '', x.pid); }); }
    else if (id === 'weaponTypes') state.people.forEach(p => add(p.wtype, p.id));
    else if (id === 'moveWhys') state.people.forEach(p => (p.moves || []).forEach(m => add(m.why, p.id)));
    else if (id === 'weaponOut') (state.weaponLog || []).forEach(w => add(w.reason, w.pid));
    else if (id === 'subUnits') state.people.forEach(p => add(p.sub, p.id));
    else if (id === 'eids') { state.people.forEach(p => add(p.eid, p.id)); state.cadreList.forEach(c => add(c.eid, undefined, cName(c))); }
    else if (id === 'religions') { state.people.forEach(p => add(p.religion, p.id)); state.cadreList.forEach(c => add(c.religion, undefined, cName(c))); }
    else if (id !== 'siUnarmed') state.people.forEach(p => add(id === 'specs' ? p.spec : p.rank, p.id));
    return m;
  }, [id, state.people, state.cadreList, state.cadreAbs, state.statuses, state.weaponLog]);
  const [who, setWho] = useState<string | null>(null);   // ανοιχτό «ποιοι το έχουν» (κλειδί στοιχείου)
  const save = (next: UserLists, text: string) => run({ t: 'setSettings', settings: { lists: next }, text: 'λίστα ' + LIST_NAME[id] + ': ' + text }, false);
  const withList = (fn: (u: { add: ListItem[]; hide: string[] }) => void): UserLists => {
    const u = { add: [...(lists[id]?.add || [])], hide: [...(lists[id]?.hide || [])] }; fn(u);
    return { ...lists, [id]: u };
  };
  const reset = () => { setName(''); setChoice(null); setAcc(''); setMax(''); setCode(''); setWarn(false); setNote(false); setNBadge(false); setNXl(false); setBack(''); setLtext(''); setLduty(false); setLout(false); setErr(null); };
  // Λόχοι / Ίλες: σειρά (▲▼) και μετονομασία (και στους στρατιώτες)
  const moveSub = (r: ListRow, d: -1 | 1) => save(withList(u => { const i = u.add.findIndex(x => itemKey(x.name) === itemKey(r.name)), j = i + d; if (i >= 0 && j >= 0 && j < u.add.length) [u.add[i], u.add[j]] = [u.add[j], u.add[i]]; }), 'σειρά: ' + r.name);
  const renameSub = async (r: ListRow) => { const to = (ren?.name || '').trim(); if (!to || to === r.name) { setRen(null); return; } if (await run({ t: id === 'eids' ? 'renameEid' : 'renameSub', from: r.name, to }, false)) setRen(null); };
  const toDuty = () => requestLeave(() => nav.set({ tab: 'duty', dsub: 'stat' }));
  const select = (v: ListId) => { setId(v); reset(); setWho(null); };
  const n = itemName(name, id); const key = keyOf(id); const isUsed = (r: ListRow) => used.has(key(r.name));
  const usedN = (r: ListRow) => { const e = used.get(key(r.name)); return e ? e.pids.size + e.names.size : 0; };
  const cd = code.trim().toUpperCase();
  const curChoice = pick ? choice ?? (pick.f === 'hk' ? current(id, { name: n }, lists) : pick.opts[0][0]) : '';
  const add = async () => {
    if (!n) return;
    if (/[,"]/.test(n)) { setErr('Χωρίς κόμμα ή εισαγωγικά: το Excel τα χρησιμοποιεί για να χωρίζει τις τιμές της λίστας.'); return; }
    if (id === 'siUnarmed' && normGreek(n).replace(/[^Α-ΩA-Z0-9]/g, '').length < 2) { setErr('Γράψε ολόκληρο το Σ.Ι. (π.χ. Ι5): ένα γράμμα μόνο θα έκανε άοπλους σχεδόν όλους.'); return; }
    if (id === 'moveWhys' && !moveCodeOk(cd)) { setErr('Ο κωδικός θέλει ως ' + MOVE_CODE_MAX + ' χαρακτήρες, χωρίς κόμμα και εισαγωγικά.'); return; }
    if ((id === 'medKinds' || id === 'leaveKinds') && !codeOk(cd)) { setErr('Ο κωδικός θέλει τελεία ή κάθετο, π.χ. Ε.Γ, για να μη μοιάζει με κωδικό υπηρεσίας (ως 8 χαρακτήρες).'); return; }
    const k = itemKey(n); const same = rows.find(r => key(r.name) === key(n));
    if (same && !same.hidden) { setErr('Το «' + same.name + '» υπάρχει ήδη στη λίστα.'); return; }
    const m = Math.floor(+max); if (max.trim() && !(m > 0)) { setErr('Οι ανώτατες ημέρες θέλουν αριθμό πάνω από 0 (ή άφησέ το κενό).'); return; }
    // νέο ιατρικό: βασικός τύπος ΕΑΡΒ (χωρίς περιορισμούς), τι κάνει ορίζεται στις Υπηρεσίες και αργίες
    const item0: ListItem = { name: n, ...(pick && curChoice ? { [pick.f]: curChoice } : {}), ...(id === 'medKinds' ? { like: 'EARV' as TypeKey, ...(warn && !note ? { warn: true } : {}), ...(note ? { note: true, ...(nBadge ? { noteBadge: true } : {}), ...(nXl ? { noteXl: true } : {}) } : {}) } : {}), ...(id === 'punKinds' && acc.trim() ? { acc: acc.trim() } : {}), ...(id === 'punKinds' && m > 0 ? { max: m } : {}), ...((id === 'medKinds' || id === 'leaveKinds' || id === 'moveWhys') && cd ? { code: cd } : {}), ...(id === 'leaveKinds' && curChoice === LEAVE_NO_COL ? { ...(lduty ? { duty: true } : {}), ...(lout ? { out: true } : {}) } : {}), ...(id === 'weaponOut' && back.trim() ? { back: back.trim().replace(/\s+/g, ' ').toUpperCase() } : {}) };
    const item = JSON.parse(JSON.stringify(item0)) as ListItem;   // χωρίς κενά πεδία
    // κρυμμένο: ξαναφαίνεται (κι αν είναι δικό σου, με ό,τι διάλεξες τώρα)
    const next0 = withList(u => {
      u.hide = u.hide.filter(x => itemKey(x) !== k);
      // ιατρικό που υπήρχε: κρατά τον βασικό του τύπο, για να ισχύουν όσα όρισες στις Υπηρεσίες και αργίες
      const was = u.add.find(x => itemKey(x.name) === k); if (id === 'medKinds' && was?.like) item.like = was.like;
      if (!same?.builtin) { u.add = u.add.filter(x => itemKey(x.name) !== k); u.add.push(item); }
    });
    // νέο είδος άδειας με «Κείμενο στην ΗΚΑΙ»
    const lt = ltext.trim().replace(/\s+/g, ' '); const lk = leaveNameKey(n);
    const next: UserLists = id === 'leaveKinds' && lt ? { ...next0, leaveText: { ...(next0.leaveText || {}), [lk]: { ...(next0.leaveText?.[lk] || {}), t: lt } } } : next0;
    const what = id === 'leaveKinds' && lt ? ' (' + HK() + ': ' + (pick && curChoice ? optLbl(pick, curChoice) + ', ' : '') + 'κείμενο «' + upper(lt) + '»)' : id === 'weaponOut' ? ' (εισαγωγή: ' + weaponBack(n, next) + ')' : id === 'medKinds' ? ([warn && !note && 'μόνο προειδοποίηση', note && 'μόνο σημείωση', cd && 'κωδικός ' + cd].filter(Boolean).join(', ').replace(/^(.+)$/, ' ($1)')) : pick && curChoice ? ' (' + HK() + ': ' + optLbl(pick, curChoice) + ')' : id === 'punKinds' ? ' (κείμενο «' + punAcc(n, next) + '»' + (m > 0 ? ', ως ' + m + ' ημ.' : '') + ')' : '';
    if (!(await save(next, '+ ' + n + what))) return;
    if (id === 'medKinds' || id === 'punKinds') toast({ text: 'Μπήκε στη λίστα: ' + n + '. ' + (id === 'medKinds' ? 'Όρισε τι κάνει (υπηρεσίες, έξοδος, ' + HK() + ')' : 'Σε ποιες υπηρεσίες μπαίνει, το ορίζεις') + ' στις Υπηρεσίες και αργίες.', actions: [{ label: 'Τι κάνει', fn: toDuty }] });
    else toast({ text: 'Μπήκε στη λίστα: ' + n });
    reset();
  };
  const toggle = (r: ListRow) => save(withList(u => { u.hide = r.hidden ? u.hide.filter(x => itemKey(x) !== itemKey(r.name)) : [...u.hide, r.name]; }), (r.hidden ? 'ξανά το ' : 'κρυφό το ') + r.name);
  const remove = (r: ListRow) => save(withList(u => { u.add = u.add.filter(x => itemKey(x.name) !== itemKey(r.name)); u.hide = u.hide.filter(x => itemKey(x) !== itemKey(r.name)); }), 'σβήστηκε το ' + r.name);
  const setRow = (r: ListRow, f: 'hk' | 'col' | 'code' | 'back', v: string, text: string) => save(withList(u => { u.add = u.add.map(x => { if (itemKey(x.name) !== itemKey(r.name)) return x; const y = { ...x, [f]: v }; if (!v) delete y[f]; return y; }); }), r.name + ': ' + text);
  // «Κείμενο στην ΗΚΑΙ» ενός είδους άδειας: κλειδί, αλλαγή· κενό πεδίο και χωρίς κατεύθυνση σβήνεται (όλα όπως πριν)
  const saveLeaveText = (lk: string, patch: Partial<LeaveText>, text: string) => {
    const cur = { ...(lists.leaveText?.[lk] || {}), ...patch } as LeaveText; if (!cur.t) delete cur.t; if (!cur.dest) delete cur.dest;
    const all = { ...(lists.leaveText || {}) }; if (Object.keys(cur).length) all[lk] = cur; else delete all[lk];
    const next: UserLists = { ...lists }; if (Object.keys(all).length) next.leaveText = all; else delete next.leaveText;
    return run({ t: 'setSettings', settings: { lists: next }, text: 'λίστα ' + LIST_NAME[id] + ': ' + text }, false);
  };
  // τα τικ «Μπαίνει σε υπηρεσίες» / «Βγαίνει έξοδο» ισχύουν μόνο με «Πουθενά»: αλλάζοντας στήλη φεύγουν
  const setPick = (r: ListRow, v: string) => {
    if (id !== 'leaveKinds' || v === LEAVE_NO_COL || (!r.duty && !r.out)) return setRow(r, pick!.f, v, 'στην ' + HK() + ': ' + optLbl(pick!, v));
    return save(withList(u => { u.add = u.add.map(x => { if (itemKey(x.name) !== itemKey(r.name)) return x; const y: ListItem = { ...x, col: v }; delete y.duty; delete y.out; return y; }); }), r.name + ': στην ' + HK() + ': ' + optLbl(pick!, v));
  };
  const setFlag = (r: ListRow, f: 'duty' | 'out', on: boolean) => save(withList(u => { u.add = u.add.map(x => { if (itemKey(x.name) !== itemKey(r.name)) return x; const y: ListItem = { ...x, [f]: true }; if (!on) delete y[f]; return y; }); }), r.name + ': ' + (f === 'duty' ? (on ? 'μπαίνει σε υπηρεσίες' : 'δεν μπαίνει σε υπηρεσίες') : (on ? 'βγαίνει έξοδο' : 'δεν βγαίνει έξοδο')));
  // «μόνο προειδοποίηση» ενός ιατρικού (checkbox, Michael 18/10): δεν αλλάζει τι κάνει στις υπηρεσίες
  const setWarnOf = (r: ListRow, on: boolean) => save(withList(u => { u.add = u.add.map(x => { if (itemKey(x.name) !== itemKey(r.name)) return x; const y: ListItem = { ...x, warn: true }; if (!on) delete y.warn; return y; }); }), r.name + ': ' + (on ? 'μόνο προειδοποίηση' : 'χωρίς προειδοποίηση'));
  // «μόνο σημείωση» ενός ιατρικού (Michael, 4/11): η σημείωση δεν προειδοποιεί, οπότε το «μόνο προειδοποίηση» σβήνει
  const setNoteOf = (r: ListRow, on: boolean) => save(withList(u => { u.add = u.add.map(x => { if (itemKey(x.name) !== itemKey(r.name)) return x; const y: ListItem = { ...x, note: true }; if (on) delete y.warn; else { delete y.note; delete y.noteBadge; delete y.noteXl; } return y; }); }), r.name + ': ' + (on ? 'μόνο σημείωση' : 'όχι πια μόνο σημείωση'));
  const setNoteFlag = (r: ListRow, f: 'noteBadge' | 'noteXl', on: boolean) => save(withList(u => { u.add = u.add.map(x => { if (itemKey(x.name) !== itemKey(r.name)) return x; const y: ListItem = { ...x, [f]: true }; if (!on) delete y[f]; return y; }); }), r.name + ': ' + (f === 'noteBadge' ? (on ? 'φαίνεται και σαν σήμα στις οθόνες' : 'δεν φαίνεται σαν σήμα') : (on ? 'γράφεται και στο Excel ΕΑ-ΕΥ' : 'δεν γράφεται στο Excel ΕΑ-ΕΥ')));
  const setCodeOf = (r: ListRow, v: string) => { const c = v.trim().toUpperCase(); if (c === (r.code || '')) return; if (id === 'moveWhys' ? !moveCodeOk(c) : !codeOk(c)) { setErr('Ο κωδικός του «' + r.name + '» θέλει τελεία ή κάθετο, π.χ. Ε.Γ.'); return; } setErr(null); setRow(r, 'code', c, c ? 'κωδικός ' + c : 'κωδικός του βασικού'); };
  // Λ5: «Κωδικός στο Πρόγραμμα αδειών» ανά κατάσταση στελέχους (βασική ή δική σου)· κενό = προεπιλεγμένος
  const planKeyOf = (r: ListRow) => cadreAbsOf(r.name, lists)?.[0] || r.name;
  const setPlanCode = (r: ListRow, v: string) => {
    const k = planKeyOf(r), c = planCodeSet({ planCodes: { [k]: v } }, k); if (c === planCodeSet(lists, k)) return;
    const all = { ...(lists.planCodes || {}) }; if (c) all[k] = c; else delete all[k];
    const next: UserLists = { ...lists }; if (Object.keys(all).length) next.planCodes = all; else delete next.planCodes;
    return save(next, r.name + ': κωδικός στο Πρόγραμμα αδειών ' + (c ? '«' + c + '»' : 'αυτόματος'));
  };
  const setBackOf = (r: ListRow, v: string) => { const b = capsOrd(v.trim().replace(/\s+/g, ' ')); if (b === (r.back || '')) return; setRow(r, 'back', b, 'εισαγωγή ' + (b || weaponBack(r.name))); };
  const info = (r: ListRow) => {
    if (id === 'weaponOut') return 'εισαγωγή: ' + weaponBack(r.name, lists);
    if (id === 'punKinds') { const mx = punMax(r.name, lists); return 'κείμενο: «' + punAcc(r.name, lists) + '»' + (mx ? ' · ως ' + mx + ' ημ.' : ''); }
    if (id === 'siUnarmed') {
      // μόνο αυτός ο κανόνας: οι άλλοι κρυφοί, για να μετρηθούν όσοι πιάνει
      const only: UserLists = { siUnarmed: r.builtin ? { hide: LIST_BASE.siUnarmed.filter(x => x !== r.name) } : { add: [r], hide: [...LIST_BASE.siUnarmed] } };
      const n = state.people.filter(p => p.active && siUnarmed(p.si, only)).length;
      return (r.name === 'ΑΟΠΛ' && r.builtin ? 'περιέχει «ΑΟΠΛ» ή «ΧΩΡΙΣ ΟΠΛΟ»' : 'αρχίζει από «' + r.name + '»') + ' · ' + (n === 1 ? '1 άτομο' : n + ' άτομα') + (r.hidden ? ' (δεν ισχύει)' : '');
    }
    if (id === 'medKinds') { const t = TYPES[MED_LIKE.find(k => TYPES[k].label === r.name) || 'EA']; return t.long + (t.code ? ' · κωδικός ' + t.code : ''); }
    if (id === 'leaveKinds') return leaveEffect(r.name, lists, HK());
    if (id === 'moveWhys') return moveEffect(r.name, lists, HK());
    return pick ? HK() + ': ' + optLbl(pick, current(id, r, lists)) : '';
  };

  return html`<${Card} title="Λίστες" actions=${html`<${Select} className="ui-select" aria-label="Ποια λίστα" value=${id} onChange=${(e: any) => select(e.target.value)}>${ids.map(v => html`<option key=${v} value=${v}>${LIST_NAME[v]}</option>`)}<//>`}>
    <p className="note" style=${{ marginTop: 0 }}>${HELP()[id]}${id === 'siUnarmed' ? ' Όποιο βασικό απενεργοποιήσεις δεν ισχύει πια.' : ' Ό,τι κρύψεις δεν προτείνεται πια, αλλά όσοι το έχουν ήδη το κρατούν.'}${id === 'soldierRanks' || id === 'origins' || id === 'specs' ? ' Στο Excel η λίστα μπαίνει με την επόμενη εγγραφή ή με «Ενημέρωση Excel».' : ''}</p>
    <ul className="hist">${rows.map(r => html`<li key=${r.name} className=${r.hidden ? 'muted' : ''}>
      <b style=${r.hidden ? { textDecoration: 'line-through' } : undefined}>${r.name}</b>
      ${r.builtin ? html`<${Badge} tone="outline">βασικό<//>` : html`<${Badge} tone="info">δικό σου<//>`}
      ${id === 'weaponOut' && !r.builtin
        ? html`<input key=${r.name + '|' + (r.back || '')} className="ui-input" style=${{ width: '200px' }} aria-label=${'Λόγος εισαγωγής: ' + r.name} data-tip="Μπαίνει μόνος του όταν επιστρέφει το όπλο" placeholder=${'ΛΗΞ ' + r.name} defaultValue=${r.back || ''} onBlur=${(e: any) => setBackOf(r, e.target.value)} onKeyDown=${(e: any) => { if (e.key === 'Enter') e.target.blur(); }}/>`
        : id === 'medKinds' && !r.builtin
        ? html`<input key=${r.name + '|' + (r.code || '')} className="ui-input" style=${{ width: '90px' }} aria-label=${'Κωδικός ημερολογίου: ' + r.name} data-tip="Κωδικός στις μέρες του Excel «Έλεγχος υπηρεσιών»" placeholder=${(r.like && TYPES[r.like]?.code) || 'κωδικός'} defaultValue=${r.code || ''} onBlur=${(e: any) => setCodeOf(r, e.target.value)} onKeyDown=${(e: any) => { if (e.key === 'Enter') e.target.blur(); }}/>
          <label className="ui-checkrow"><input type="checkbox" className="ui-check" checked=${!!r.warn && !r.note} disabled=${!!r.note} onChange=${(e: any) => setWarnOf(r, e.target.checked)}/> Μόνο προειδοποίηση</label>
          <label className="ui-checkrow"><input type="checkbox" className="ui-check" checked=${!!r.note} onChange=${(e: any) => setNoteOf(r, e.target.checked)}/> Μόνο σημείωση</label>
          ${!r.note && html`<${Button} size="sm" variant="outline" data-tip="Σε ποιες υπηρεσίες μπαίνει, έξοδος και ${HK()}" onClick=${toDuty}>Τι κάνει<//>`}
          ${r.note && html`<div style=${{ flexBasis: '100%', display: 'flex', flexWrap: 'wrap', gap: '6px 16px', paddingLeft: '6px', fontSize: '13px' }} className="muted">Φαίνεται και:
            <label className="ui-checkrow"><input type="checkbox" className="ui-check" checked=${!!r.noteBadge} onChange=${(e: any) => setNoteFlag(r, 'noteBadge', e.target.checked)}/> σαν σήμα στις οθόνες (Σήμερα, Υπηρεσίες, Προσωπικό)</label>
            <label className="ui-checkrow"><input type="checkbox" className="ui-check" checked=${!!r.noteXl} onChange=${(e: any) => setNoteFlag(r, 'noteXl', e.target.checked)}/> στο Excel ΕΑ-ΕΥ</label></div>`}`
        : pick && !r.builtin
        ? html`<${Select} className="ui-select" aria-label=${pick.label + ': ' + r.name} value=${current(id, r, lists)} onChange=${(e: any) => setPick(r, e.target.value)}>${pick.opts.map(([v, l]) => html`<option key=${v} value=${v}>${l}</option>`)}<//>`
        : html`<span className="muted" style=${{ fontSize: '12px' }}>${info(r)}</span>`}
      ${(id === 'subUnits' || id === 'eids') && !r.builtin && (ren?.key === key(r.name)
        ? html`<input className="ui-input" style=${{ width: '200px' }} aria-label=${'Νέο όνομα για ' + r.name} data-autofocus="" value=${ren!.name} onChange=${(e: any) => setRen({ key: ren!.key, name: e.target.value })} onKeyDown=${(e: any) => { if (e.key === 'Enter') renameSub(r); if (e.key === 'Escape') setRen(null); }}/><${Button} size="sm" onClick=${() => renameSub(r)}>Αποθήκευση<//><${Button} size="sm" variant="ghost" onClick=${() => setRen(null)}>Άκυρο<//>`
        : html`${id === 'subUnits' && html`<${Button} size="sm" variant="ghost" aria-label=${'Άνοδος ' + r.name} onClick=${() => moveSub(r, -1)}>▲<//><${Button} size="sm" variant="ghost" aria-label=${'Κάθοδος ' + r.name} onClick=${() => moveSub(r, 1)}>▼<//>`}<${Button} size="sm" variant="ghost" onClick=${() => setRen({ key: key(r.name), name: r.name })}>Μετονομασία<//>`)}
      ${id === 'cadreAbs' && !r.hidden && html`<input key=${r.name + '|' + planCodeSet(lists, planKeyOf(r))} className="ui-input" style=${{ width: '90px' }} maxLength=${PLAN_CODE_MAX} aria-label=${'Κωδικός στο Πρόγραμμα αδειών: ' + r.name} data-tip="Ο σύντομος κωδικός της κατάστασης στο Πρόγραμμα αδειών (οθόνη και Excel). Κενό = αυτόματος" placeholder=${planCode(planKeyOf(r), { lists: { ...lists, planCodes: undefined } as UserLists, cadreLeave: state.settings.cadreLeave }).code} defaultValue=${planCodeSet(lists, planKeyOf(r))} onBlur=${(e: any) => setPlanCode(r, e.target.value)}/>`}
      <span style=${{ flex: 1 }}></span>
      ${id !== 'siUnarmed' && (usedN(r) ? html`<button type="button" className="linkish lists__n" aria-expanded=${who === key(r.name)} data-tip=${who === key(r.name) ? 'Κλείσε' : 'Δες ποιοι'} onClick=${() => setWho(who === key(r.name) ? null : key(r.name))}>${(STAT_IDS.includes(id) ? 'Δηλώθηκε σε ' : 'Το έχουν ') + usedN(r)}</button>` : html`<span className="muted lists__n">Κανείς</span>`)}
      ${(id === 'medKinds' || id === 'moveWhys') && r.builtin ? html`<span className="muted" style=${{ fontSize: '12px' }}>${id === 'moveWhys' ? 'βασικός λόγος' : 'βασικός τύπος'}</span>`
        : r.builtin || isUsed(r)
        ? html`<${Button} size="sm" variant="ghost" onClick=${() => toggle(r)} data-tip=${id === 'siUnarmed' ? (r.hidden ? 'Να ισχύει ξανά' : 'Να μη θεωρείται άοπλος όποιος έχει αυτό το Σ.Ι.') : r.hidden ? 'Να προτείνεται ξανά' : 'Να μην προτείνεται στις φόρμες' + (id === 'soldierRanks' || id === 'origins' || id === 'specs' ? ' και στο Excel' : '')}>${id === 'siUnarmed' ? (r.hidden ? 'Να ισχύει' : 'Να μην ισχύει') : r.hidden ? 'Εμφάνιση' : 'Απόκρυψη'}<//>`
        : html`<${Button} size="sm" variant="ghost" aria-label=${'Σβήσε ' + r.name} onClick=${() => remove(r)}>✕<//>`}
      ${id === 'leaveKinds' && !r.builtin && !r.hidden && html`<div className="lists__lt">
        <span className="lists__prev"><b>${leaveEffect(r.name, lists, HK())}</b></span>
        ${current(id, r, lists) === LEAVE_NO_COL && html`<label className="ui-checkrow"><input type="checkbox" className="ui-check" checked=${!!r.duty} onChange=${(e: any) => setFlag(r, 'duty', e.target.checked)}/> Μπαίνει σε υπηρεσίες</label>
          <label className="ui-checkrow"><input type="checkbox" className="ui-check" checked=${!!r.out} onChange=${(e: any) => setFlag(r, 'out', e.target.checked)}/> Βγαίνει έξοδο</label>`}
        <input key=${r.name + '|' + (r.code || '')} className="ui-input" style=${{ width: '110px' }} aria-label=${'Κωδικός στον Έλεγχο υπηρεσιών: ' + r.name} data-tip="Κωδικός στις μέρες του Excel «Έλεγχος υπηρεσιών». Κενό = το όνομα του είδους" placeholder=${upper(r.name).slice(0, 8)} defaultValue=${r.code || ''} onBlur=${(e: any) => setCodeOf(r, e.target.value)} onKeyDown=${(e: any) => { if (e.key === 'Enter') e.target.blur(); }}/>
      </div>`}
      ${id === 'moveWhys' && !r.builtin && !r.hidden && html`<div className="lists__lt">
        <span className="lists__prev"><b>${moveEffect(r.name, lists, HK())}</b></span>
        <input key=${r.name + '|' + (r.code || '')} className="ui-input" style=${{ width: '110px' }} maxLength=${MOVE_CODE_MAX} aria-label=${'Κωδικός στα πλέγματα: ' + r.name} data-tip="Κωδικός στο Ημερολόγιο κωλυομένων και στον Έλεγχο υπηρεσιών τις μέρες που λείπει. Κενό = από το όνομα" placeholder=${moveCodeDefault(r.name)} defaultValue=${r.code || ''} onBlur=${(e: any) => setCodeOf(r, e.target.value)} onKeyDown=${(e: any) => { if (e.key === 'Enter') e.target.blur(); }}/>
      </div>`}
      ${id === 'leaveKinds' && !r.hidden && html`<${LeaveTextEdit} key=${'lt|' + r.name + '|' + (lists.leaveText?.[leaveNameKey(r.name)]?.t || '')} lk=${leaveNameKey(r.name)} name=${r.name} st=${{ type: 'LEAVE' as const, kind: r.name }} auto=${leaveHk({ type: 'LEAVE', kind: r.name })} lists=${lists} save=${saveLeaveText}/>`}
      ${id === 'cadreAbs' && !r.hidden && ['ka', 'eid', 'an'].includes(current(id, r, lists)) && html`<${LeaveTextEdit} key=${'lt|' + r.name + '|' + (lists.leaveText?.[cadreLeaveKey(cadreAbsOf(r.name, lists)![0])]?.t || '')} lk=${cadreLeaveKey(cadreAbsOf(r.name, lists)![0])} name=${r.name} cadre=${{ kind: r.name, label: cadreAbsOf(r.name, lists)![1] }} auto=${cadreLeaveHk(r.name, cadreAbsOf(r.name, lists)![1])} lists=${lists} save=${saveLeaveText}/>`}
      ${who === key(r.name) && html`<${WhoHas} e=${used.get(key(r.name))}/>`}
    </li>`)}
    ${id === 'leaveKinds' && ([['HON', 'Τιμητική'], ['SICK', 'Αναρρωτική']] as const).map(([type, name]) => html`<li key=${type}>
      <b>${name}</b> <${Badge} tone="outline">βασικό<//>
      <span className="muted" style=${{ fontSize: '12px' }}>${HK()}: ${type === 'HON' ? 'Ειδ.' : 'Αναρρ.'}</span>
      <${LeaveTextEdit} key=${'lt|' + type + '|' + (lists.leaveText?.[leaveKey({ type })]?.t || '')} lk=${leaveKey({ type })} name=${name} st=${{ type }} auto=${leaveHk({ type })} lists=${lists} save=${saveLeaveText}/>
    </li>`)}</ul>
    <div className="field-row" style=${{ alignItems: 'flex-end', marginTop: '12px' }}>
      <div className="field"><label className="field__label" htmlFor="ls-n">Νέο: ${LIST_NAME[id].toLowerCase()}</label><input id="ls-n" className="ui-input" placeholder=${PH[id]} value=${name} onChange=${(e: any) => { setName(e.target.value); setErr(null); }} onKeyDown=${(e: any) => { if (e.key === 'Enter') add(); }}/></div>
      ${pick && html`<div className="field"><label className="field__label" htmlFor="ls-c">${pick.label}</label><${Select} id="ls-c" className="ui-input" value=${curChoice} onChange=${(e: any) => setChoice(e.target.value)}>${pick.opts.map(([v, l]) => html`<option key=${v} value=${v}>${l}</option>`)}<//></div>`}
      ${id === 'punKinds' && html`<div className="field"><label className="field__label" htmlFor="ls-a">Κείμενο ποινής</label><input id="ls-a" className="ui-input" placeholder=${n ? n.toLowerCase() : 'π.χ. επίπληξη'} value=${acc} onChange=${(e: any) => setAcc(e.target.value)}/></div>
        <div className="field" style=${{ maxWidth: '130px' }}><label className="field__label" htmlFor="ls-m">Ως ημέρες</label><input id="ls-m" className="ui-input" type="number" min="1" placeholder="χωρίς όριο" value=${max} onChange=${(e: any) => setMax(e.target.value)}/></div>`}
      ${id === 'leaveKinds' && curChoice === LEAVE_NO_COL && html`<div className="field" style=${{ flex: 'none' }}><label className="ui-checkrow" style=${{ height: '38px' }}><input type="checkbox" className="ui-check" checked=${lduty} onChange=${(e: any) => setLduty(e.target.checked)}/> Μπαίνει σε υπηρεσίες</label></div>
        <div className="field" style=${{ flex: 'none' }}><label className="ui-checkrow" style=${{ height: '38px' }}><input type="checkbox" className="ui-check" checked=${lout} onChange=${(e: any) => setLout(e.target.checked)}/> Βγαίνει έξοδο</label></div>`}
      ${id === 'leaveKinds' && html`<div className="field" style=${{ maxWidth: '130px' }}><label className="field__label" htmlFor="ls-k">Κωδικός</label><input id="ls-k" className="ui-input" placeholder="π.χ. Α.Ι" value=${code} onChange=${(e: any) => { setCode(e.target.value); setErr(null); }} onKeyDown=${(e: any) => { if (e.key === 'Enter') add(); }}/></div>`}
      ${id === 'leaveKinds' && html`<div className="field"><label className="field__label" htmlFor="ls-t">Κείμενο στην ${HK()}</label><input id="ls-t" className="ui-input" placeholder=${n ? leaveHk({ type: 'LEAVE', kind: n }) : 'κενό = αυτόματο'} value=${ltext} onChange=${(e: any) => setLtext(e.target.value)} onKeyDown=${(e: any) => { if (e.key === 'Enter') add(); }}/></div>`}
      ${id === 'moveWhys' && html`<div className="field" style=${{ maxWidth: '130px' }}><label className="field__label" htmlFor="ls-k">Κωδικός</label><input id="ls-k" className="ui-input" maxLength=${MOVE_CODE_MAX} placeholder=${n ? moveCodeDefault(n) : 'π.χ. ΣΧΟΛ'} value=${code} onChange=${(e: any) => { setCode(e.target.value); setErr(null); }} onKeyDown=${(e: any) => { if (e.key === 'Enter') add(); }}/></div>`}
      ${id === 'weaponOut' && html`<div className="field"><label className="field__label" htmlFor="ls-b">Λόγος εισαγωγής</label><input id="ls-b" className="ui-input" placeholder=${n ? 'ΛΗΞ ' + n : 'π.χ. ΛΗΞ ΦΡΟΥΡΑΣ'} value=${back} onChange=${(e: any) => setBack(e.target.value)} onKeyDown=${(e: any) => { if (e.key === 'Enter') add(); }}/></div>`}
      ${id === 'medKinds' && html`<div className="field" style=${{ maxWidth: '130px' }}><label className="field__label" htmlFor="ls-k">Κωδικός</label><input id="ls-k" className="ui-input" placeholder="π.χ. Ε.Γ" value=${code} onChange=${(e: any) => { setCode(e.target.value); setErr(null); }} onKeyDown=${(e: any) => { if (e.key === 'Enter') add(); }}/></div>
        <div className="field" style=${{ flex: 'none' }}><label className="ui-checkrow" style=${{ height: '38px' }}><input id="ls-w" type="checkbox" className="ui-check" checked=${warn && !note} disabled=${note} onChange=${(e: any) => setWarn(e.target.checked)}/> Μόνο προειδοποίηση</label></div>
        <div className="field" style=${{ flex: 'none' }}><label className="ui-checkrow" style=${{ height: '38px' }}><input id="ls-n" type="checkbox" className="ui-check" checked=${note} onChange=${(e: any) => { setNote(e.target.checked); if (e.target.checked) setWarn(false); }}/> Μόνο σημείωση</label></div>
        ${note && html`<div className="field" style=${{ flex: 'none' }}><span className="ui-checkrow muted" style=${{ height: '38px' }}>Φαίνεται και:
          <label className="ui-checkrow"><input type="checkbox" className="ui-check" checked=${nBadge} onChange=${(e: any) => setNBadge(e.target.checked)}/> σαν σήμα</label>
          <label className="ui-checkrow"><input type="checkbox" className="ui-check" checked=${nXl} onChange=${(e: any) => setNXl(e.target.checked)}/> στο Excel ΕΑ-ΕΥ</label></span></div>`}`}
      <div className="field" style=${{ flex: 0 }}><${Button} disabled=${!name.trim()} why="Γράψε πρώτα το όνομα" onClick=${add}>Πρόσθεσε<//></div></div>
    ${err && html`<${Alert} tone="bad"><span>${err}</span><//>`}
  <//>`;
}
// Δείγμα της γραμμής στο 5. ΑΙΤΗΣΕΙΣ (Michael, 1/11): με το κείμενο που γράφεται τώρα στο πεδίο
const SAMPLE = { from: '2026-11-04', to: '2026-11-04' };
interface LeaveRowProps { lk: string; name: string; st?: { type: 'LEAVE' | 'HON' | 'SICK'; kind?: string }; cadre?: { kind: string; label: string }; auto: string; lists: UserLists; save: (lk: string, patch: Partial<LeaveText>, text: string) => void }
// «Κείμενο στην ΗΚΑΙ» και «Κατεύθυνση στο κείμενο» ενός είδους άδειας, με δείγμα από κάτω. Αποθηκεύεται όταν φεύγεις από το πεδίο.
function LeaveTextEdit({ lk, name, st, cadre, auto, lists, save }: LeaveRowProps) {
  const cur = lists.leaveText?.[lk] || {}; const [t, setT] = useState(cur.t || '');
  const draft: UserLists = { ...lists, leaveText: { ...(lists.leaveText || {}), [lk]: { ...cur, t: t.trim() } } };
  const what = cadre ? cadreLeaveHk(cadre.kind, cadre.label, draft) : leaveHk(st!, draft);
  const dest = st ? leaveDest({ ...st, dest: 'Κόρινθο' }, draft) : '';
  const line = 'ΣΤΡ (ΠΖ) ΔΟΚΙΜΙΟΣ ΑΛΦΑΣ: ' + (cadre ? '' : 'ΑΙΤΕΙΤΑΙ ') + what + ' ' + hkRange(SAMPLE) + dest + '.';
  const commit = () => { const v = t.trim().replace(/\s+/g, ' '); if (v !== (cur.t || '')) save(lk, { t: v }, name + ': κείμενο στην ' + HK() + (v ? ' «' + upper(v) + '»' : ' αυτόματο')); };
  return html`<div className="lists__lt">
    <input className="ui-input" style=${{ width: '230px' }} aria-label=${'Κείμενο στην ' + HK() + ': ' + auto} data-tip=${'Πώς γράφεται το είδος στην ' + HK() + '. Κενό = αυτόματο'} placeholder=${auto} value=${t} onChange=${(e: any) => setT(e.target.value)} onBlur=${commit} onKeyDown=${(e: any) => { if (e.key === 'Enter') e.target.blur(); }}/>
    ${st && html`<label className="ui-checkrow" data-tip="Η κατεύθυνση της άδειας γράφεται στο κείμενο: … ΜΕ ΚΑΤΕΥΘΥΝΣΗ ΚΟΡΙΝΘΟ"><input type="checkbox" className="ui-check" checked=${!!cur.dest} onChange=${(e: any) => save(lk, { dest: e.target.checked }, name + ': ' + (e.target.checked ? 'κατεύθυνση στο κείμενο' : 'χωρίς κατεύθυνση στο κείμενο'))}/> Κατεύθυνση στο κείμενο</label>`}
    <span className="lists__prev">Στην ${HK()}: <b>${line}</b></span>
  </div>`;
}
const STAT_IDS: ListId[] = ['punKinds', 'leaveKinds', 'medKinds', 'weaponOut', 'cadreAbs'];
// «Το έχουν N»: τα ονόματα, οι στρατιώτες ανοίγουν την καρτέλα τους (με ↑/↓ μέσα σε αυτούς)
function WhoHas({ e }: { e?: { pids: Set<number>; names: Set<string> } }) {
  const { state } = useStore(); const nav = useNav();
  if (!e) return null;
  const pm = personMap(state.people);
  const ps = [...e.pids].map(id => pm.get(id)).filter((p): p is Person => !!p).sort((a, b) => collator.compare(a.last, b.last) || collator.compare(a.first, b.first));
  const ids = ps.map(p => p.id);
  return html`<div className="lists__who">${ps.map(p => html`<button key=${p.id} type="button" className="na linkish" onClick=${() => nav.openPerson(p.id, ids)}>${rkShort(p)}${!p.active && html` <span className="muted">(εκτός)</span>`}</button>`)}${[...e.names].sort(collator.compare).map(n => html`<span key=${n} className="na">${n}</span>`)}</div>`;
}
const PH: Record<ListId, string> = { soldierRanks: 'π.χ. ΚΛΗΡ', cadreRanks: 'π.χ. ΣΜΧΟΣ', origins: 'π.χ. ΣΣΑΣ', specs: 'π.χ. ΠΝ', punKinds: 'π.χ. Επίπληξη', leaveKinds: 'π.χ. Γονική', cadreAbs: 'π.χ. Σχολείο', medKinds: 'π.χ. ΕΛ ΓΥΜΝ', siUnarmed: 'π.χ. Ι5', weaponTypes: 'π.χ. M1911', weaponOut: 'π.χ. ΦΡΟΥΡΑ', subUnits: 'π.χ. 1ος ΛΟΧΟΣ', religions: 'π.χ. Σιχ', eids: 'π.χ. ΟΔΗΓΟΣ', moveWhys: 'π.χ. ΝΟΣΟΚΟΜΕΙΟ' };
