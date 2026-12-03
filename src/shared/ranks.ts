// Λίστες επιλογής για βαθμό, προέλευση και Ο/Σ (όπλο/σώμα): στις φόρμες της εφαρμογής και ως dropdown στα Excel.
// Πάντα επιτρέπεται και άλλη τιμή γραμμένη με το χέρι· η λίστα συμπληρώνεται με όσες υπάρχουν ήδη στα δεδομένα.
import { capsOrd, collator, norm, normGreek, upper } from './text';
import { CADRE_ABS, LEAVE_KINDS, PUN_KINDS, TYPES, type AppState, type Status, type TypeKey } from './domain';
import type { SiConfig } from './si';
import type { StatConfig } from './stat';

// Βαθμοί στρατιωτών (Δυναμολόγιο)· η προέλευση (ΕΠΟΠ, ΟΒΑ…) είναι δικό της πεδίο, όχι μέρος του βαθμού (Michael, 22/10)
export const SOLDIER_RANKS = ['ΣΤΡ', 'ΥΔΝΕΑΣ', 'ΔΝΕΑΣ', 'ΛΧΙΑΣ', 'ΔΕΑ'];
// Βαθμοί στελεχών (από τον μικρότερο στον μεγαλύτερο)· ο ΕΠΟΠ/ΟΒΑ στρατιώτης είναι ΣΤΡ με προέλευση ΕΠΟΠ/ΟΒΑ
export const CADRE_RANKS = ['ΣΤΡ', 'ΔΝΕΑΣ', 'ΛΧΙΑΣ', 'ΕΠΛΧΙΑΣ', 'ΑΛΧΙΑΣ', 'ΑΝΘΣΤΗΣ', 'ΑΝΘΛΧΟΣ', 'ΥΠΛΧΟΣ', 'ΙΛΧΟΣ', 'ΑΝΘΛΓΟΣ', 'ΥΠΛΓΟΣ', 'ΛΓΟΣ', 'ΕΠΛΧΟΣ', 'ΤΧΗΣ', 'ΔΕΑ'];
// Προέλευση (Michael, 22/10): στρατιώτες και στελέχη, δική της λίστα. Στα έντυπα γράφεται μπροστά από τον βαθμό
// (ΕΠΟΠ ΛΧΙΑΣ), όπως το ονοματεπώνυμο ενώνει επώνυμο και όνομα (rankTxt)· οι άλλες προστίθενται στις Λίστες
export const ORIGINS = ['ΕΠΟΠ', 'ΟΒΑ', 'ΣΜΥ', 'ΣΣΕ'];
// Θρησκεύματα (Michael, 18/11): πεδίο της καρτέλας στοιχείων, φίλτρο και στήλη. Κενό = δεν έχει δηλωθεί· «Δεν δηλώνει» = το δήλωσε ότι δεν θέλει να το πει.
export const RELIGIONS = ['Χριστιανός Ορθόδοξος', 'Ρωμαιοκαθολικός', 'Προτεστάντης', 'Μάρτυρας του Ιεχωβά', 'Άλλο χριστιανικό δόγμα', 'Μουσουλμάνος', 'Εβραίος', 'Βουδιστής', 'Ινδουιστής', 'Άθεος', 'Αγνωστικιστής', 'Άλλο', 'Δεν δηλώνει'];
// ΕΠΟΠ και ΟΒΑ: υπηρεσίες μόνο με το χέρι, ως το όριο του μήνα (rules.ts isEpop), και ως στρατιώτες στη δική τους γραμμή της ΗΚΑΙ
export const EPOP_ORIGINS = ['ΕΠΟΠ', 'ΟΒΑ'];
// Τύποι όπλων (καρτέλα Οπλισμός, Michael 17/10)· οι άλλοι προστίθενται στις Λίστες
export const WEAPON_TYPES = ['G3A3', 'G3A4', 'M16A2', 'M4'];
// Λόγοι εξόδου όπλου από τον οπλοβαστό και ο λόγος εισαγωγής του καθενός (Michael, 18/10: «ΕΚΠ» → «ΛΗΞ ΕΚΠ»)· οι άλλοι στις Λίστες
export const WEAPON_OUT: [string, string][] = [['ΕΚΠ', 'ΛΗΞ ΕΚΠ'], ['ΒΟΛΗ', 'ΛΗΞ ΒΟΛΗΣ'], ['ΑΣΚΗΣΗ', 'ΛΗΞ ΑΣΚΗΣΗΣ'], ['ΥΠΗΡΕΣΙΑ', 'ΛΗΞ ΥΠΗΡΕΣΙΑΣ'], ['ΚΑΘΑΡΙΣΜΟΣ', 'ΛΗΞ ΚΑΘΑΡΙΣΜΟΥ'], ['ΕΠΙΣΚΕΥΗ', 'ΕΠΙΣΤΡΟΦΗ ΑΠΟ ΕΠΙΣΚΕΥΗ']];
// Όπλα και σώματα (στήλη «Ο/Σ»)
export const SPECS = ['ΠΖ', 'ΤΘ', 'ΠΒ', 'ΜΧ', 'ΔΒ', 'ΔΒ-ΗΠ', 'ΑΣ', 'ΤΧ', 'ΕΜ', 'ΥΓ', 'ΥΠ', 'ΓΕ'];

// Η βασική λίστα και από κάτω (αλφαβητικά) όσες άλλες τιμές υπάρχουν ήδη, χωρίς διπλές και κενά
export function optionsOf(base: readonly string[], seen: Iterable<string | null | undefined>): string[] {
  const key = (v: string) => v.trim().toUpperCase().replace(/\s+/g, ' ');
  const have = new Set(base.map(key)); const extra: string[] = [];
  for (const v of seen) {
    if (!v || !v.trim()) continue;
    const k = key(v); if (have.has(k)) continue;
    have.add(k); extra.push(v.trim().replace(/\s+/g, ' '));
  }
  return [...base, ...extra.sort(collator.compare)];
}

// ---------------------------------------------------------------------------
// Λίστες που συμπληρώνει ο χρήστης (Ρυθμίσεις › Λίστες, Michael 13/10). Στις ρυθμίσεις μένουν μόνο οι προσθήκες
// και όσα βασικά έκρυψε: οι βασικές λίστες είναι εδώ, οπότε χωρίς προσθήκες όλα μένουν όπως πριν.
// ---------------------------------------------------------------------------
export type ListId = 'soldierRanks' | 'cadreRanks' | 'origins' | 'specs' | 'punKinds' | 'leaveKinds' | 'cadreAbs' | 'medKinds' | 'siUnarmed' | 'weaponTypes' | 'weaponOut' | 'subUnits' | 'religions' | 'eids' | 'moveWhys';
// hk: γραμμή της ΗΚΑΙ όπου μετρά ο βαθμός · col: στήλη της ΗΚΑΙ (άδεια, απουσία στελέχους· κενό = μόνο στη λίστα)
// acc: πώς γράφεται η ποινή στο κείμενο («με δύο (02) ημέρες …») · max: ανώτατες ημέρες (προειδοποίηση)
// like: βασικός τύπος ιατρικού (ΕΑ/ΕΥ/ΕΟ/ΕΑΡΒ): στην ΗΚΑΙ μετρά μόνο ο ΕΥ· υπηρεσίες και έξοδος στον πίνακα Καταστάσεων.
// Τα καινούργια μπαίνουν σαν ΕΑΡΒ (χωρίς περιορισμούς ώσπου να τα ρυθμίσεις, Michael 18/10) · code: κωδικός στο ημερολόγιο (κενό = του βασικού)
// back: λόγος εισαγωγής όπλου για έναν δικό σου λόγο εξόδου (κενό = «ΛΗΞ <λόγος>»)
// note: «μόνο σημείωση» (Michael, 4/11): μόνο σημείωση πάνω στον στρατιώτη· noteBadge: και σαν σήμα στις οθόνες, noteXl: και στο Excel ΕΑ-ΕΥ
// warn: «μόνο προειδοποίηση» (checkbox): βγάζει προειδοποίηση όταν μπαίνει σε υπηρεσία (π.χ. παραπεμπτικό για 401)
// duty/out: μόνο για δικό σου είδος άδειας με col '-' («Πουθενά», παρών): μπαίνει σε υπηρεσίες / βγαίνει έξοδο (αλλιώς όχι) (Michael, 3/11)
export interface ListItem { name: string; hk?: string; col?: string; acc?: string; max?: number; like?: TypeKey; code?: string; warn?: boolean; note?: boolean; noteBadge?: boolean; noteXl?: boolean; back?: string; duty?: boolean; out?: boolean }
export interface UserList { add?: ListItem[]; hide?: string[] }
// si: ο πίνακας Σ.Ι. (si.ts) · stat: ο πίνακας καταστάσεων ΕΑ/ΕΥ/ΕΟ… (stat.ts), ό,τι άλλαξες εκεί
// hkRows: γραμμές της ΗΚΑΙ που πρόσθεσες (Ρυθμίσεις › Μονάδα και έντυπα › Γραμμές της ΗΚΑΙ)
// hkCols: δικές σου στήλες της ΗΚΑΙ (Ρυθμίσεις › Μονάδα και έντυπα › Δικές μου στήλες, Michael 17/11): μπαίνουν στο τέλος της ομάδας τους, πριν από το «Σύνολο»
// hkNames: άλλο όνομα για μια γραμμή (κλειδί → όνομα), π.χ. «Ίλαρχοι» → «Ίλαρχοι-Λοχαγοί»· το κλειδί δεν αλλάζει
// leaveText: «Κείμενο στην ΗΚΑΙ» ανά είδος άδειας (1/11), κλειδί leaveKey: t = πώς γράφεται το είδος στο 3. ΑΔΕΙΕΣ και στο 5. ΑΙΤΗΣΕΙΣ
// (κενό = αυτόματο), dest = γράφεται και η κατεύθυνση της άδειας («… ΜΕ ΚΑΤΕΥΘΥΝΣΗ ΚΟΡΙΝΘΟ»)
// planCodes: «Κωδικός» στο Πρόγραμμα αδειών ανά κατάσταση στελέχους (κλειδί = ο κωδικός της κατάστασης, ή το όνομα της δικής σου)· λείπει = ο προεπιλεγμένος (cadrePlan.ts)
// stepCol: «Στήλη ΗΚΑΙ για ΣΤΕΠ» (στήλη κωλυομένων· λείπει = πουθενά, domain.ts stepColOf)
// typeCols: άλλη στήλη ΗΚΑΙ για βασική κατάσταση (μόνο όσες άλλαξες· λείπει = του TYPES, typeHkOf)
// moveWhys (λίστα «Λόγοι κίνησης»): οι βασικοί (MOVE_WHYS) δεν σβήνονται ούτε κρύβονται· τους ξεχωρίζει η σταθερή τιμή, όχι η θέση
export interface LeaveText { t?: string; dest?: boolean }
export type UserLists = Partial<Record<ListId, UserList>> & { si?: SiConfig; stat?: StatConfig; hkRows?: HkRowDef[]; hkCols?: HkColDef[]; hkNames?: Record<string, string>; leaveText?: Record<string, LeaveText>; planCodes?: Record<string, string>; stepCol?: string; typeCols?: Partial<Record<TypeKey, string>> };
// Λόγοι κίνησης δύναμης (Λειτουργία μονάδας): οι σταθερές τιμές που γράφονται στο Move.why· η Απόλυση και η Απόσπαση τις ξέρουν με αυτές
export const MOVE_WHYS = ['ΜΕΤΑΘΕΣΗ', 'ΑΠΟΣΠΑΣΗ', 'ΑΠΟΛΥΣΗ'];
export const LIST_BASE: Record<ListId, readonly string[]> = {
  soldierRanks: SOLDIER_RANKS, cadreRanks: CADRE_RANKS, origins: ORIGINS, specs: SPECS, punKinds: PUN_KINDS, leaveKinds: LEAVE_KINDS,
  cadreAbs: CADRE_ABS.map(x => x[1]),   // στις απουσίες στελεχών οι βασικές έχουν κωδικό (ka, an…)· οι δικές σου το όνομά τους
  medKinds: ['EA', 'EY', 'EO', 'EARV'].map(k => TYPES[k as TypeKey].label),
  siUnarmed: ['ΑΟΠΛ', 'Ι4'],   // Σ.Ι. που περιέχει «ΑΟΠΛ» ή αρχίζει από «Ι4» (όπως πριν τις Λίστες)
  weaponTypes: WEAPON_TYPES,
  weaponOut: WEAPON_OUT.map(x => x[0]),
  subUnits: [],   // Λόχοι / Ίλες της μονάδας: μόνο δικές σου (λειτουργία μονάδας)
  religions: RELIGIONS,
  eids: [],   // Ειδικότητες (Michael, 24/11): μόνο δικές σου· οι τιμές που είχαν ήδη τα στελέχη μπαίνουν μόνες τους (seedEids)
  moveWhys: MOVE_WHYS
};
export const LIST_NAME: Record<ListId, string> = { moveWhys: 'Λόγοι κίνησης', soldierRanks: 'Βαθμοί στρατιωτών', cadreRanks: 'Βαθμοί στελεχών', origins: 'Προελεύσεις', specs: 'Ο/Σ (όπλα και σώματα)', punKinds: 'Είδη ποινής', leaveKinds: 'Είδη άδειας', cadreAbs: 'Καταστάσεις στελεχών', medKinds: 'Ιατρικά', siUnarmed: 'Σ.Ι. άοπλων', weaponTypes: 'Τύποι όπλων', weaponOut: 'Λόγοι εξόδου όπλου', subUnits: 'Λόχοι / Ίλες', religions: 'Θρησκεύματα', eids: 'Ειδικότητες' };
// ίδιο κλειδί για «Ε.Π.Ο.Π στρ» και «ΕΠΟΠ ΣΤΡ»: χωρίς τόνους, τελείες και διπλά κενά, λατινικά που μοιάζουν → ελληνικά
export const itemKey = (v: string) => normGreek(v).replace(/\./g, '').replace(/\s+/g, ' ').trim();
// βαθμοί, προελεύσεις, Ο/Σ και ιατρικά με κεφαλαία, όπως στα Excel· είδη ποινής, άδειας, απουσίας όπως γράφτηκαν
const UPPER: ListId[] = ['soldierRanks', 'cadreRanks', 'origins', 'specs', 'medKinds', 'siUnarmed', 'weaponTypes', 'weaponOut', 'moveWhys'];
export const itemName = (v: string, id: ListId = 'specs') => { const t = v.trim().replace(/\s+/g, ' '); return id === 'eids' ? upper(t) : UPPER.includes(id) ? t.toUpperCase() : t; };   // ειδικότητα: upper (χωρίς τόνους), όπως την είχαν ήδη τα στελέχη
export interface ListRow extends ListItem { builtin: boolean; hidden: boolean }
// Όλες οι γραμμές μιας λίστας για την κάρτα: πρώτα οι βασικές, μετά οι δικές σου με τη σειρά που μπήκαν
export function listRows(lists: UserLists | undefined, id: ListId): ListRow[] {
  const u = lists?.[id] || {}; const hide = new Set((u.hide || []).map(itemKey));
  const base = LIST_BASE[id].map(name => ({ name, builtin: true, hidden: hide.has(itemKey(name)) }));
  const have = new Set(LIST_BASE[id].map(itemKey)); const add: ListRow[] = [];
  for (const x of u.add || []) {
    const k = itemKey(x.name || ''); if (!k || have.has(k)) continue;
    have.add(k); add.push({ ...x, builtin: false, hidden: hide.has(k) });
  }
  return [...base, ...add];
}
// Ό,τι προτείνεται στις φόρμες και στα dropdown του Excel: οι βασικές που δεν έκρυψες και οι δικές σου
export const listOf = (lists: UserLists | undefined, id: ListId): string[] => (lists?.[id] ? listRows(lists, id).filter(x => !x.hidden).map(x => x.name) : [...LIST_BASE[id]]);
// ---------------------------------------------------------------------------
// Προέλευση: ό,τι παλιά γραφόταν μέσα στον βαθμό («ΕΠΟΠ ΛΧΙΑΣ», «Ο.Β.Α. ΣΤΡ») χωρίζει σε προέλευση και βαθμό, μπροστά ή
// πίσω από τον βαθμό, με τελείες ή χωρίς. Μετρούν και όσες έκρυψες ή πρόσθεσες, για να μη μείνει τίποτα μέσα στον βαθμό.
// ---------------------------------------------------------------------------
const oKey = (v: string) => itemKey(v.replace(/[()]/g, ' '));
const originIdx = new WeakMap<object, string[]>(); const NO_ORIGINS = {};
function originNames(lists?: UserLists): string[] {
  const key = lists?.origins || NO_ORIGINS; let v = originIdx.get(key);
  if (!v) { v = listRows(lists, 'origins').map(r => r.name).sort((a, b) => oKey(b).split(' ').length - oKey(a).split(' ').length); originIdx.set(key, v); }
  return v;
}
export function splitRank(raw: string | null | undefined, lists?: UserLists): { rank: string; origin: string } {
  const t = String(raw ?? '').replace(/\s+/g, ' ').trim(); if (!t) return { rank: '', origin: '' };
  const words = t.split(' '); const keys = words.map(oKey);
  for (const o of originNames(lists)) {
    const ok = oKey(o); const n = ok.split(' ').length; if (!ok || words.length < n) continue;
    if (keys.slice(0, n).join(' ') === ok) return { origin: o, rank: words.slice(n).join(' ') };
    if (keys.slice(-n).join(' ') === ok) return { origin: o, rank: words.slice(0, -n).join(' ') };
  }
  return { rank: t, origin: '' };
}
// Βαθμός με την προέλευση μπροστά, όπως γράφεται στα έντυπα: «ΕΠΟΠ ΛΧΙΑΣ», «ΛΧΙΑΣ» χωρίς προέλευση
export const rankTxt = (x: { rank?: string | null; origin?: string | null } | null | undefined) => (x ? [x.origin, x.rank].filter(Boolean).join(' ') : '');
export const isEpopOrigin = (origin: string | null | undefined) => { const k = oKey(origin || ''); return !!k && EPOP_ORIGINS.some(o => o === k); };
// Βαθμός και προέλευση όπως αποθηκεύονται: η προέλευση με κεφαλαία· αν ο βαθμός γράφει μέσα του προέλευση (και δεν
// δόθηκε άλλη), βγαίνει από εκεί. ΕΠΟΠ/ΟΒΑ χωρίς βαθμό = ΣΤΡ (το παλιό «ΕΠΟΠ» στα Στελέχη ήταν ο ΕΠΟΠ στρατιώτης).
export function withOrigin<T extends { rank: string; origin?: string }>(x: T, lists?: UserLists): T {
  let origin = itemName(x.origin || '', 'origins'); let rank = x.rank || '';
  const sp = splitRank(rank, lists);
  if (sp.origin && (!origin || oKey(sp.origin) === oKey(origin))) { origin = origin || sp.origin; rank = sp.rank || (isEpopOrigin(origin) ? 'ΣΤΡ' : ''); }
  const known = originNames(lists).find(o => oKey(o) === oKey(origin)); if (known) origin = known;
  const out = { ...x, rank }; if (origin) out.origin = origin; else delete out.origin;
  return out;
}
// Στο άνοιγμα της βάσης (db.ts), όσες φορές κι αν τρέξει: ό,τι γράφει προέλευση μέσα στον βαθμό («ΕΠΟΠ ΛΧΙΑΣ», το παλιό
// «ΕΠΟΠ» των Στελεχών) χωρίζει σε βαθμό και προέλευση. Οι δικοί σου βαθμοί με προέλευση μέσα κρατούν μόνο τον βαθμό (με
// τη γραμμή της ΗΚΑΙ που τους όρισες), ή φεύγουν αν ο βαθμός υπάρχει ήδη. Η γραμμή της ΗΚΑΙ κάθε στελέχους μένει ίδια.
// null: τίποτα να αλλάξει
export function splitOrigins(s: AppState): AppState | null {
  const lists = s.settings.lists;
  const fix = <T extends { rank: string; origin?: string }>(x: T): T => (splitRank(x.rank, lists).origin ? withOrigin(x, lists) : x);
  const people = s.people.map(fix); const cadreList = (s.cadreList || []).map(fix);
  let next = lists;
  for (const id of ['soldierRanks', 'cadreRanks'] as const) {
    const add = lists?.[id]?.add; if (!add?.some(x => splitRank(x.name, lists).origin)) continue;
    const have = new Set(LIST_BASE[id].map(itemKey)); const out: ListItem[] = [];
    for (const x of add) {
      const name = splitRank(x.name, lists).origin ? splitRank(x.name, lists).rank : x.name;
      if (!name || have.has(itemKey(name))) continue;
      have.add(itemKey(name)); out.push({ ...x, name });
    }
    next = { ...next, [id]: { ...next![id], add: out } };
  }
  const same = people.every((p, i) => p === s.people[i]) && cadreList.every((c, i) => c === (s.cadreList || [])[i]) && next === lists;
  return same ? null : { ...s, people, cadreList, settings: next === lists ? s.settings : { ...s.settings, lists: next } };
}
// Στο άνοιγμα της βάσης (db.ts), όσες φορές κι αν τρέξει: η ειδικότητα που είχαν ήδη τα στελέχη (πεδίο «Ειδικότητα» της φόρμας
// τους και του Excel τους) μπαίνει στη λίστα Ρυθμίσεις › Λίστες › Ειδικότητες, για να τη βρίσκεις και στην επιλογή και στο φίλτρο
// (Michael, 24/11). Τα στελέχη κρατούν την τιμή τους όπως ήταν. null: τίποτα να προστεθεί
export function seedEids(s: AppState): AppState | null {
  const lists = s.settings.lists; const have = new Set(listRows(lists, 'eids').map(r => itemKey(r.name))); const add: ListItem[] = [];
  for (const c of s.cadreList || []) {
    const n = itemName(c.eid || '', 'eids'); const k = itemKey(n);
    if (!k || have.has(k) || /[,"]/.test(n)) continue;
    have.add(k); add.push({ name: n });
  }
  if (!add.length) return null;
  return { ...s, settings: { ...s.settings, lists: { ...lists, eids: { ...(lists?.eids || {}), add: [...(lists?.eids?.add || []), ...add] } } } };
}
// Λόγος εισαγωγής όπλου για έναν λόγο εξόδου: του βασικού (ΕΚΠ → ΛΗΞ ΕΚΠ), όποιον όρισες στον δικό σου, αλλιώς «ΛΗΞ <λόγος>»
export function weaponBack(reason: string, lists?: UserLists): string {
  const k = itemKey(reason || ''); if (!k) return '';
  const base = WEAPON_OUT.find(x => itemKey(x[0]) === k); if (base) return base[1];
  const own = (lists?.weaponOut?.add || []).find(x => itemKey(x.name) === k);
  return own?.back || 'ΛΗΞ ' + capsOrd(reason.trim());
}
// ---------------------------------------------------------------------------
// Γραμμές (βαθμοί) της ΗΚΑΙ: οι βασικές του εντύπου και όσες πρόσθεσες (Michael, 18/10: «Ίλαρχος, Λοχαγός, Ταγματάρχης…»).
// Κάθε δική σου γραμμή μπαίνει στους αξιωματικούς ή στους οπλίτες, κάτω από μια άλλη, και μαζεύει τους βαθμούς που
// διάλεξες. Στο έντυπο μπαίνει ως νέα γραμμή με τους τύπους της και μετρά στα σύνολα (exports.ts).
// ---------------------------------------------------------------------------
export const HK_OFFICERS = ['Επίλαρχοι', 'Ίλαρχοι', 'Ανθυπίλαρχοι-Ανθλγοι', 'Ανθυπασπιστές', 'ΔΕΑ'];
export const HK_NCO = ['Αρχιλοχίες', 'Επιλοχίες', 'Λοχίες', 'Δεκανείς', 'ΕΠΟΠ Στρατιώτης', 'ΟΒΑ Στρατιώτης', 'Στρατιώτες'];
// name: όνομα (και κλειδί) της γραμμής · grp: αξιωματικοί ή οπλίτες · after: κάτω από ποια (κενό = στο τέλος της ομάδας)
// ranks: βαθμοί που μετρούν σε αυτήν (στελέχη και στρατιώτες), αντί για τη γραμμή που θα έπαιρναν
export interface HkRowDef { name: string; grp: 'off' | 'nco'; after?: string; ranks?: string[] }
export interface HkRows { off: string[]; nco: string[]; own: Set<string> }
const rowsIdx = new WeakMap<object, HkRows>();
export function hkRowsOf(lists?: UserLists): HkRows {
  const key = lists?.hkRows; if (!key?.length) return { off: HK_OFFICERS, nco: HK_NCO, own: new Set() };
  let r = rowsIdx.get(key); if (r) return r;
  const off = [...HK_OFFICERS], nco = [...HK_NCO]; const own = new Set<string>();
  const taken = new Set([...off, ...nco, 'ΣΥΝΟΛΟ ΑΞΚΩΝ', 'ΣΥΝΟΛΟ ΟΠΛΙΤΩΝ', 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ'].map(itemKey));
  for (const x of key) {
    const k = itemKey(x.name || ''); if (!k || taken.has(k)) continue;
    taken.add(k); own.add(x.name);
    const list = x.grp === 'off' ? off : nco; const i = x.after ? list.indexOf(x.after) : -1;
    list.splice(i >= 0 ? i + 1 : list.length, 0, x.name);
  }
  r = { off, nco, own }; rowsIdx.set(key, r); return r;
}
// όλες οι γραμμές με τη σειρά του εντύπου
export const hkRowList = (lists?: UserLists) => { const r = hkRowsOf(lists); return [...r.off, ...r.nco]; };
// γραμμές όπου μπαίνει στέλεχος: όλες εκτός από τους «Στρατιώτες» (Michael, 21/10: κάτω από το ΣΥΝΟΛΟ ΑΞΚΩΝ όλοι είναι
// στελέχη, υπαξιωματικοί που μετρούν στο ΣΥΝΟΛΟ ΟΠΛΙΤΩΝ· μόνο οι Στρατιώτες δεν είναι), και όσες πρόσθεσες
export const HK_SOLDIERS_ROW = 'Στρατιώτες';
export const hkCadreRows = (lists?: UserLists) => hkRowList(lists).filter(x => x !== HK_SOLDIERS_ROW);
// γραμμές όπου γράφεις πόσα στελέχη έχει, όταν δεν τα περνάς με ονόματα
export const cadreCountRows = (lists?: UserLists) => hkCadreRows(lists);
// η δική σου γραμμή που μαζεύει έναν βαθμό (grp: μόνο από αυτή την ομάδα)
export function hkRowClaim(lists: UserLists | undefined, rank: string, grp?: 'off' | 'nco'): string | undefined {
  const k = itemKey(rank || ''); if (!k || !lists?.hkRows?.length) return undefined;
  const own = hkRowsOf(lists).own;
  return lists.hkRows.find(x => own.has(x.name) && (!grp || x.grp === grp) && (x.ranks || []).some(r => itemKey(r) === k))?.name;
}

// Η γραμμή της ΗΚΑΙ που όρισες για έναν δικό σου βαθμό (αλλιώς undefined: τη βρίσκει η εφαρμογή από το όνομα)
export function hkOfRank(lists: UserLists | undefined, id: 'soldierRanks' | 'cadreRanks', rank: string): string | undefined {
  const k = itemKey(rank); if (!k) return undefined;
  return (lists?.[id]?.add || []).find(x => x.hk && itemKey(x.name) === k)?.hk;
}

// Ένα δικό σου στοιχείο λίστας με το όνομά του (χωρίς τόνους/τελείες), ή undefined
export const userItem = (lists: UserLists | undefined, id: ListId, name: string | undefined): ListItem | undefined => {
  const k = itemKey(name || ''); return k ? (lists?.[id]?.add || []).find(x => itemKey(x.name) === k) : undefined;
};
// Στήλες της ΗΚΑΙ: κωλυόμενοι (HK_K) και απόντες (HK_A). Εδώ και όχι στο rules.ts για να τις βλέπουν και οι άδειες (κυκλική εξάρτηση)
export const HK_K: [string, string, string][] = [['yp', 'Υπηρ.', 'Υπηρεσία εντός στρατοπέδου'], ['ey', 'ΕΥ', 'Ελεύθεροι υπηρεσίας'], ['tim', 'Τιμ.', 'Τιμωρημένοι'], ['bl', '', '(κενή στήλη του εντύπου)'], ['os', 'Ο/Σ', 'Ο/Σ'], ['mag', 'Μαγ.', 'Μαγειρεία'], ['sid', 'Σιδ.', 'Σιδηρουργείο'], ['kin', 'Κίν.', 'Σε κίνηση']];
export const HK_A: [string, string, string][] = [['ka', 'Κ.Άδ.', 'Κανονικές άδειες / ΑΜΔ / ΥΕΘΑ'], ['an', 'Αναρ.', 'Αναρρωτικές άδειες'], ['eid', 'Ειδ.', 'Ειδικές άδειες'], ['nos', 'Νοσ.', 'Νοσοκομείο / 401 ΓΣΝΑ'], ['prat', 'Πρατ.', 'Πρατήριο'], ['adik', 'Αδικ.', 'Αγνοούμενοι / Αδικαιολογήτως'], ['fp', 'Φ.Πορ.', 'Φύλλα πορείας - μεταβάσεως'], ['fyl', 'Φυλ.', 'Φυλάκια'], ['apal', 'Απαλ.', 'Απαλλαγή'], ['ekp', 'Εκπ.', 'Αποσπασμένοι σε εκπαίδευση'], ['allh', 'Άλλη Μ.', 'Αποσπασμένοι σε άλλη μονάδα']];
// Δικές σου στήλες της ΗΚΑΙ (UserLists.hkCols, Michael 17/11): key = 'u1', 'u2'… (παράγεται, σταθερό, δεν μπερδεύεται με τα βασικά κλειδιά και δεν έχει ':'),
// grp: 'kol' κωλυόμενοι (εντός στρατοπέδου) ή 'abs' απόντες· short: συντομία για πίνακες (προαιρετικό, αλλιώς το όνομα)
export interface HkColDef { key: string; name: string; grp: 'kol' | 'abs'; short?: string }
export const HK_COLS_MAX = 10;
export const HK_COL_KEY = /^u\d+$/;
const ownColIdx = new WeakMap<object, HkColDef[]>();
// οι έγκυρες δικές σου στήλες: με όνομα, γνωστή ομάδα, κλειδί u<n> και χωρίς διπλά (η πρώτη κερδίζει)
export function hkColsOf(lists?: Pick<UserLists, 'hkCols'> | null): HkColDef[] {
  const key = lists?.hkCols; if (!key?.length) return NO_OWN_COLS;
  let r = ownColIdx.get(key); if (r) return r;
  const seen = new Set<string>(), names = new Set<string>(); r = [];
  for (const x of key) {
    const nm = (x?.name || '').trim(); if (!nm || !x.key || !HK_COL_KEY.test(x.key) || seen.has(x.key) || (x.grp !== 'kol' && x.grp !== 'abs')) continue;
    const nk = itemKey(nm); if (names.has(nk)) continue;
    seen.add(x.key); names.add(nk); r.push({ key: x.key, name: nm, grp: x.grp, ...(x.short?.trim() ? { short: x.short.trim() } : {}) });
  }
  ownColIdx.set(key, r); return r;
}
const NO_OWN_COLS: HkColDef[] = [];
export const hkColOwn = (key: string | undefined | null, lists?: Pick<UserLists, 'hkCols'> | null): HkColDef | undefined => (key && lists?.hkCols?.length ? hkColsOf(lists).find(x => x.key === key) : undefined);
// στήλη κωλυομένων / απόντων της ΗΚΑΙ: βασική ή δική σου (το 'bl' δεν είναι στήλη)
export const isKolCol = (key: string | undefined | null, lists?: Pick<UserLists, 'hkCols'> | null): boolean => !!key && (HK_K.some(x => x[0] === key && key !== 'bl') || hkColOwn(key, lists)?.grp === 'kol');
export const isAbsCol = (key: string | undefined | null, lists?: Pick<UserLists, 'hkCols'> | null): boolean => !!key && (HK_A.some(x => x[0] === key) || hkColOwn(key, lists)?.grp === 'abs');
// όλες οι στήλες που μετρούν στην ΗΚΑΙ, με τη σειρά της: κωλυόμενοι (βασικές + δικές σου), μετά απόντες (βασικές + δικές σου)
export const kolKeysOf = (lists?: Pick<UserLists, 'hkCols'> | null): string[] => [...HK_K.map(x => x[0]), ...hkColsOf(lists).filter(x => x.grp === 'kol').map(x => x.key)];
export const absKeysOf = (lists?: Pick<UserLists, 'hkCols'> | null): string[] => [...HK_A.map(x => x[0]), ...hkColsOf(lists).filter(x => x.grp === 'abs').map(x => x.key)];
// το όνομα μιας δικής σου στήλης (αλλιώς το ίδιο το κλειδί)
export const hkColLabel = (key: string, lists?: Pick<UserLists, 'hkCols'> | null): string => hkColOwn(key, lists)?.name || [...HK_K, ...HK_A].find(x => x[0] === key)?.[2] || key;
export const hkColShortOf = (key: string, lists?: Pick<UserLists, 'hkCols'> | null): string => { const o = hkColOwn(key, lists); return o ? o.short || o.name : [...HK_K, ...HK_A].find(x => x[0] === key)?.[1] || key; };
export const OWN_COL_TAG = ' (δική σου στήλη)';
// Στήλη ΗΚΑΙ ανά υπηρεσία (BlockDef.hkCol, Michael 17/11): κλειδί κωλυομένων (εντός στρατοπέδου) ή απόντων (εκτός). Άκυρο/κενό = προεπιλογή του είδους.
// Δική σου στήλη (lists.hkCols) δεκτή μόνο όσο υπάρχει στις ρυθμίσεις· αν σβηστεί, η υπηρεσία γυρνά στην προεπιλογή
export const SVC_KOL_COLS = HK_K.filter(([k]) => k !== 'bl');
export const svcColOk = (c: unknown, lists?: Pick<UserLists, 'hkCols'> | null): string | undefined => (typeof c === 'string' && (SVC_KOL_COLS.some(x => x[0] === c) || HK_A.some(x => x[0] === c) || !!hkColOwn(c, lists)) ? c : undefined);
export const svcAbsent = (c: string | undefined | null, lists?: Pick<UserLists, 'hkCols'> | null): boolean => isAbsCol(c, lists);
// η προεπιλεγμένη στήλη του είδους (όπως πάντα: μαγειρεία 'mag', όλες οι άλλες 'yp')
export const svcDefault = (kind: string): string => (kind === 'mg' ? 'mag' : 'yp');
// η στήλη της ΗΚΑΙ ενός ατόμου σε υπηρεσία του είδους kind με hkCol
export const svcColOf = (kind: string, hkCol?: string, lists?: Pick<UserLists, 'hkCols'> | null): string => svcColOk(hkCol, lists) || svcDefault(kind);
// Λ2: η στήλη της ΗΚΑΙ μιας βασικής κατάστασης: ό,τι διάλεξες στις Ρυθμίσεις (lists.typeCols), αλλιώς του TYPES. Μόνο στήλη της ίδιας ομάδας
// (κωλυόμενοι ή απόντες, βασική ή δική σου)· άκυρη (π.χ. σβήστηκε η δική σου στήλη) = η προεπιλογή. undefined = η κατάσταση δεν έχει στήλη
export function typeHkOf(type: TypeKey, lists?: Pick<UserLists, 'hkCols' | 'typeCols'> | null): string | undefined {
  const def = TYPES[type].hkai, ov = lists?.typeCols?.[type];
  if (!def || !ov || ov === def) return def;
  return (isAbsCol(def, lists) ? isAbsCol(ov, lists) : isKolCol(def, lists) && isKolCol(ov, lists)) ? ov : def;
}
// οι στήλες που μπορεί να πάρει μια βασική κατάσταση: της ομάδας της προεπιλογής της (απόντες ή κωλυόμενοι), βασικές και δικές σου
export function typeHkChoices(type: TypeKey, lists?: Pick<UserLists, 'hkCols'> | null): [string, string][] {
  const def = TYPES[type].hkai; if (!def) return [];
  const abs = isAbsCol(def, lists), own = hkColsOf(lists).filter(x => x.grp === (abs ? 'abs' : 'kol'));
  return [...(abs ? HK_A : SVC_KOL_COLS).map(([k, , full]) => [k, full] as [string, string]), ...own.map(x => [x.key, x.name + OWN_COL_TAG] as [string, string])];
}
// Άδεια → στήλη της ΗΚΑΙ: η «Ειδική» στις Ειδικές (Michael, 13/10), οι άλλες βασικές στις Κανονικές. Τα δικά σου είδη διαλέγουν μόνα τους (Michael, 3/11):
// στήλη απόντων (απών παντού), στήλη κωλυομένων (κωλυόμενος: αφαιρείται από τους παρόντες, χωρίς υπηρεσία και έξοδο) ή '-' (LEAVE_NO_COL, «Πουθενά»:
// παρών παντού, δεν μετρά σε στήλη· υπηρεσίες και έξοδος μόνο αν το ζητήσεις: ListItem.duty / out)
export const LEAVE_NO_COL = '-';
// '-a': «Πουθενά στην ΗΚΑΙ, απών στην εφαρμογή»: απών σαν τις στήλες απόντων, αλλά σε καμία στήλη της ΗΚΑΙ (εκεί μετρά παρών, Michael, 3/11)
export const LEAVE_AWAY_NO_COL = '-a';
export const LEAVE_COLS: [string, string][] = [
  ...HK_A.map(([k, , full]) => [k, 'Απ.: ' + full] as [string, string]),
  ...HK_K.filter(([k]) => k !== 'bl').map(([k, , full]) => [k, 'Κωλ.: ' + full] as [string, string]),
  [LEAVE_NO_COL, 'Πουθενά στην ΗΚΑΙ (παρών παντού)'],
  [LEAVE_AWAY_NO_COL, 'Πουθενά στην ΗΚΑΙ (απών στην εφαρμογή)']
];
// οι επιλογές της στήλης για τα είδη άδειας: οι βασικές και οι δικές σου στήλες (Απ.: / Κωλ.: ανά ομάδα τους)
export function leaveColOpts(lists?: Pick<UserLists, 'hkCols'> | null): [string, string][] {
  const own = hkColsOf(lists); if (!own.length) return LEAVE_COLS;
  const mine = (g: 'kol' | 'abs') => own.filter(x => x.grp === g).map(x => [x.key, (g === 'abs' ? 'Απ.: ' : 'Κωλ.: ') + x.name + OWN_COL_TAG] as [string, string]);
  const i = LEAVE_COLS.findIndex(c => c[0] === LEAVE_NO_COL), a = LEAVE_COLS.findIndex(c => c[0] === 'yp');
  return [...LEAVE_COLS.slice(0, a), ...mine('abs'), ...LEAVE_COLS.slice(a, i), ...mine('kol'), ...LEAVE_COLS.slice(i)];
}
export type LeaveMode = 'away' | 'kol' | 'present';
// το δικό σου είδος άδειας (όχι τα βασικά: Κανονική, Ειδική, ΑΜΔ, ΥΕΘΑ)
function ownLeave(kind: string | undefined, lists?: UserLists): ListItem | undefined {
  const add = lists?.leaveKinds?.add; if (!add?.length || !kind) return undefined;
  const n = leaveNameKey(kind); if (LEAVE_KINDS.some(b => leaveNameKey(b) === n)) return undefined;
  return userItem(lists, 'leaveKinds', kind);
}
export function leaveCol(kind: string | undefined, lists?: UserLists): string {
  const k = itemKey(kind || '');
  if (k === itemKey('Ειδική') || k === itemKey('Ειδική άδεια')) return 'eid';
  const own = ownLeave(kind, lists)?.col;
  return own && (LEAVE_COLS.some(c => c[0] === own) || !!hkColOwn(own, lists)) ? own : typeHkOf('LEAVE', lists)!;
}
// Πώς μετρά μια άδεια (Michael, 3/11): 'away' απών (τα βασικά και όσα έχουν στήλη απόντων), 'kol' κωλυόμενος, 'present' παρών. undefined: δεν είναι άδεια.
// Ρωτιέται για κάθε άτομο σε κάθε μέτρηση: κρατιέται ανά είδος και ανά τις δικές σου Λίστες
const modeIdx = new WeakMap<object, { cols: unknown; m: Map<string, LeaveMode> }>();   // cols: ποιες δικές σου στήλες (hkCols) ίσχυαν όταν κρατήθηκε
export function leaveMode(st: Pick<Status, 'type' | 'kind'>, lists?: UserLists): LeaveMode | undefined {
  if (st.type !== 'LEAVE') return undefined;
  const add = lists?.leaveKinds?.add; if (!add?.length) return 'away';
  let e = modeIdx.get(add); if (!e || e.cols !== lists?.hkCols) { e = { cols: lists?.hkCols, m: new Map() }; modeIdx.set(add, e); }
  const m = e.m, key = st.kind || ''; let r = m.get(key);
  if (r === undefined) {
    const c = ownLeave(key, lists)?.col;
    r = !c ? 'away' : c === LEAVE_NO_COL ? 'present' : isKolCol(c, lists) ? 'kol' : 'away';
    m.set(key, r);
  }
  return r;
}
// Απών; Όπως το TYPES[...].away, εκτός από την άδεια δικού σου είδους που μετρά κωλυόμενη ή παρούσα
export const isAway = (st: Pick<Status, 'type' | 'kind'>, lists?: UserLists): boolean =>
  !!TYPES[st.type].away && (st.type !== 'LEAVE' || leaveMode(st, lists) === 'away') && !(st.type === 'APS' && st.kind && apsMove(st, lists) === LEAVE_NO_COL);
// Άδεια «Πουθενά» (παρούσα): μπαίνει σε υπηρεσίες / βγαίνει έξοδο μόνο αν το όρισες· οι άλλες καταστάσεις όπως τα TYPES
export const noDutyOf = (st: Pick<Status, 'type' | 'kind'>, lists?: UserLists): boolean =>
  !!TYPES[st.type].noDuty && !(st.type === 'LEAVE' && leaveMode(st, lists) === 'present' && ownLeave(st.kind, lists)?.duty);
export const noOutOf = (st: Pick<Status, 'type' | 'kind'>, lists?: UserLists): boolean =>
  !!TYPES[st.type].noOut && !(st.type === 'LEAVE' && leaveMode(st, lists) === 'present' && ownLeave(st.kind, lists)?.out);
// ---------------------------------------------------------------------------
// Λόγοι κίνησης που μένουν σε δύναμη (Michael, 1/12): ένας δικός σου λόγος κίνησης (ListItem.col) λέει πώς μετρά ο στρατιώτης όσο λείπει:
// στήλη απόντων της ΗΚΑΙ (απών εκεί) · '-a' «Απών, πουθενά στην ΗΚΑΙ» (προεπιλογή των νέων) · '-' «Παρών» · 'out' «Εκτός δύναμης» (το παλιό:
// 2. ΔΙΑΓΡΑΦΕΣ). Όσοι λόγοι δεν έχουν col (παλιοί) και οι βασικοί ΜΕΤΑΘΕΣΗ/ΑΠΟΛΥΣΗ είναι «Εκτός δύναμης». Η ΑΠΟΣΠΑΣΗ μένει όπως ήταν.
// Αν μείνει σε δύναμη, γράφεται κατάσταση APS με kind = ο λόγος· κωδικός στα πλέγματα: ListItem.code (κενό = από το όνομα).
// ---------------------------------------------------------------------------
export const MOVE_OUT = 'out';
export const MOVE_CODE_MAX = 8;
// ο δικός σου λόγος κίνησης (όχι οι βασικοί)
export function moveItem(why: string | undefined, lists?: UserLists): ListItem | undefined {
  const k = itemKey(why || ''); if (!k || MOVE_WHYS.some(b => itemKey(b) === k)) return undefined;
  return userItem(lists, 'moveWhys', why);
}
// τι διάλεξες για τον λόγο: στήλη απόντων, '-a', '-' ή 'out'· άκυρη στήλη (π.χ. σβήστηκε η δική σου) = '-a'
export function moveChoice(why: string | undefined, lists?: UserLists): string {
  const c = moveItem(why, lists)?.col; if (!c) return MOVE_OUT;
  return c === MOVE_OUT || c === LEAVE_NO_COL || c === LEAVE_AWAY_NO_COL || isAbsCol(c, lists) ? c : LEAVE_AWAY_NO_COL;
}
export const moveStays = (why: string | undefined, lists?: UserLists): boolean => moveChoice(why, lists) !== MOVE_OUT;
// ο κωδικός που προτείνεται από το όνομα: η πρώτη λέξη ως 4 γράμματα, και οι αριθμοί που ακολουθούν (ΣΧΟΛΕΙΟ → ΣΧΟΛ, ΝΟΣΗΛΕΙΑ ΣΕ 401 → ΝΟΣΗ401)
export function moveCodeDefault(name: string): string {
  const w = upper(name).replace(/[^Α-ΩA-Z0-9 ]/g, ' ').split(' ').filter(Boolean); if (!w.length) return '';
  return (w[0].slice(0, 4) + w.slice(1).filter(x => /^\d+$/.test(x)).join('')).slice(0, MOVE_CODE_MAX);
}
// ο κωδικός του λόγου στα πλέγματα (Ημερολόγιο κωλυομένων, Έλεγχος υπηρεσιών): αυτός που έγραψες· χωρίς, για λόγο που μένει σε δύναμη ο προτεινόμενος· «Εκτός δύναμης» χωρίς κωδικό: κενό (= «-»)
export function moveCode(why: string | undefined, lists?: UserLists): string {
  const it = moveItem(why, lists); if (!it) return '';
  const c = upper(it.code || '').trim(); if (c) return c;
  return moveChoice(why, lists) === MOVE_OUT ? '' : moveCodeDefault(it.name);
}
// η κατάσταση APS που φτιάχνει μια κίνηση με λόγο που μένει σε δύναμη (kind = ο λόγος)· η ΑΠΟΣΠΑΣΗ και οι παλιές δεν έχουν kind
export function apsMove(st: Pick<Status, 'type' | 'kind'>, lists?: UserLists): string | undefined {
  if (st.type !== 'APS' || !st.kind?.trim()) return undefined;
  const c = moveChoice(st.kind, lists); return c === MOVE_OUT ? undefined : c;
}
// η κατάσταση που έγραψε μια κίνηση με δικό σου λόγο (APS με kind), ό,τι κι αν μετρά τώρα ο λόγος: δεν είναι ιατρικό (Michael, 2/12)
export const moveStatus = (st: Pick<Status, 'type' | 'kind'>): boolean => st.type === 'APS' && !!st.kind?.trim();
// Ιατρικά (οθόνη): τα ιατρικά και τα «Άλλα» (ΣΤΕΠ, νοσοκομείο…), χωρίς τις «μόνο σημείωση» και χωρίς τους λόγους κίνησης
export const medRecord = (st: Pick<Status, 'type' | 'kind'>, lists?: UserLists): boolean =>
  (TYPES[st.type].cat === 'med' || TYPES[st.type].cat === 'other') && !medNote(st, lists) && !moveStatus(st);
// η στήλη απόντων της ΗΚΑΙ μιας τέτοιας κατάστασης (null: πουθενά ή παρών)
export const apsMoveCol = (st: Pick<Status, 'type' | 'kind'>, lists?: UserLists): string | null => { const c = apsMove(st, lists); return c && isAbsCol(c, lists) ? c : null; };
// οι επιλογές «Μετρά ως / Στήλη ΗΚΑΙ» του λόγου: η προεπιλογή πρώτη
export function moveColOpts(lists?: Pick<UserLists, 'hkCols'> | null, hk = 'ΗΚΑΙ'): [string, string][] {
  const own = hkColsOf(lists).filter(x => x.grp === 'abs');
  return [[LEAVE_AWAY_NO_COL, 'Απών, πουθενά στην ' + hk], ...HK_A.map(([k, , full]) => [k, 'Απ.: ' + full] as [string, string]), ...own.map(x => [x.key, 'Απ.: ' + x.name + OWN_COL_TAG] as [string, string]), [LEAVE_NO_COL, 'Παρών'], [MOVE_OUT, 'Εκτός δύναμης (2. ΔΙΑΓΡΑΦΕΣ)']];
}
// Τι κάνει ένας λόγος κίνησης, σε μία γραμμή
export function moveEffect(why: string | undefined, lists?: UserLists, hk = 'ΗΚΑΙ'): string {
  if (itemKey(why || '') === itemKey('ΑΠΟΣΠΑΣΗ')) return 'Μένει σε δύναμη ως απών, στη στήλη «Αποσπασμένοι σε άλλη μονάδα» της ' + hk;
  const c = moveChoice(why, lists), code = moveCode(why, lists);
  if (c === MOVE_OUT) return 'Εκτός δύναμης: γράφεται στις 2. ΔΙΑΓΡΑΦΕΣ της ' + hk + (code ? ' · κωδικός ' + code : '');
  const tail = ' · χωρίς υπηρεσίες και έξοδο · κωδικός ' + code;
  if (c === LEAVE_NO_COL) return 'Μένει σε δύναμη, παρών, σε καμία στήλη της ' + hk + tail;
  if (c === LEAVE_AWAY_NO_COL) return 'Μένει σε δύναμη, απών στην εφαρμογή, σε καμία στήλη της ' + hk + tail;
  return 'Μένει σε δύναμη, απών, στην ' + hk + ' στη στήλη ' + hkColShortOf(c, lists) + ' (και γραμμή στο 6. ΛΟΙΠΑ)' + tail;
}
// Τι κάνει ένα είδος άδειας, σε μία γραμμή (Λίστες › Είδη άδειας): hk = το όνομα της ΗΚΑΙ στη μονάδα
export function leaveEffect(kind: string | undefined, lists?: UserLists, hk = 'ΗΚΑΙ'): string {
  const m = leaveMode({ type: 'LEAVE', kind }, lists), col = leaveCol(kind, lists), short = hkColShortOf(col, lists);
  if (m === 'kol') return 'Κωλυόμενος: αφαιρείται από τους παρόντες, στην ' + hk + ' στη στήλη ' + short + ', χωρίς υπηρεσία και έξοδο';
  if (m === 'away' && col === LEAVE_AWAY_NO_COL) return 'Απών στην εφαρμογή, δεν μετρά σε στήλη της ' + hk + ' (εκεί μετρά στους παρόντες)';
  if (m === 'present') {
    const o = ownLeave(kind, lists);
    return 'Παρών παντού, δεν μετρά σε στήλη της ' + hk + (o?.duty ? ' · μπαίνει σε υπηρεσίες' : ' · όχι υπηρεσίες') + (o?.out ? ' · βγαίνει έξοδο' : ' · όχι έξοδο');
  }
  return 'Απών παντού, στην ' + hk + ' στη στήλη ' + short;
}
// Το είδος της άδειας σε φράση: «Κανονική άδεια», «Άδεια ΑΜΔ», «Τιμητική άδεια», και τα δικά σου είδη όπως τα έγραψες
// («Αιμοδοσίας» → «Άδεια Αιμοδοσίας», «ΑΔΕΙΑ ΓΑΜΟΥ» μένει ως έχει)
export function leavePhrase(st: Pick<Status, 'type' | 'kind'>): string {
  const k = ((st.type === 'LEAVE' ? st.kind : '') || TYPES[st.type].long).trim(); const n = norm(k);
  return /ΑΔΕΙΑ/.test(n) ? k : /Η$/.test(n) ? k + ' άδεια' : 'Άδεια ' + k;
}
export const leaveName = (st: Pick<Status, 'type' | 'kind'>): string => upper(leavePhrase(st));
// Κλειδί του «Κειμένου στην ΗΚΑΙ» ενός είδους άδειας: το όνομα χωρίς το «άδεια» στο τέλος («Ειδική άδεια» = «Ειδική»)· η τιμητική και η
// αναρρωτική έχουν σταθερό κλειδί, τα στελέχη 'Σ:' + κωδικός κατάστασης (cadreAbsOf)
const noLeaveWord = (v: string) => itemKey(v).replace(/ ΑΔΕΙΑ$/, '');
export const leaveNameKey = (name: string | undefined) => noLeaveWord(name || LEAVE_KINDS[0]);
export const leaveKey = (st: Pick<Status, 'type' | 'kind'>): string => (st.type === 'HON' ? noLeaveWord('Τιμητική') : st.type === 'SICK' ? noLeaveWord('Αναρρωτική') : leaveNameKey(st.kind));
export const cadreLeaveKey = (code: string) => 'Σ:' + code;
export function leaveTextOf(st: Pick<Status, 'type' | 'kind'>, lists?: UserLists): LeaveText | undefined {
  const m = lists?.leaveText; return m ? m[leaveKey(st)] : undefined;
}
// Καταστάσεις στελεχών (οι στήλες της ΗΚΑΙ): [κωδικός, όνομα, στήλη ΗΚΑΙ]. Οι βασικές με τον κωδικό τους, οι δικές σου με το όνομα ως κωδικό.
// all: και όσες έκρυψες (για εγγραφές που υπάρχουν ήδη)
export function cadreAbsKinds(lists?: UserLists, all = false): [string, string, string][] {
  const rows = listRows(lists, 'cadreAbs').filter(r => all || !r.hidden);
  return rows.map(r => (r.builtin ? CADRE_ABS.find(x => x[1] === r.name)! : [r.name, r.name, r.col || ''] as [string, string, string]));
}
// με τον κωδικό, αλλιώς με το όνομα: μια δική σου (π.χ. «Πρατήριο») που έγινε μετά βασική κρατά τη στήλη της
export function cadreAbsOf(kind: string, lists?: UserLists): [string, string, string] | undefined {
  const all = cadreAbsKinds(lists, true); const k = itemKey(kind || '');
  return all.find(x => x[0] === kind) || (k ? all.find(x => itemKey(x[1]) === k) : undefined);
}

// Ιατρικά (Michael, 13/10): κάθε δικό σου έχει βασικό τύπο ΕΑ, ΕΥ, ΕΟ ή ΕΑΡΒ (για την ΗΚΑΙ και ό,τι δεν όρισες στον πίνακα Καταστάσεων), με δικό του όνομα.
// Αποθηκεύεται στο «είδος» της κατάστασης, όπως το γράφει και το διαβάζει το Excel ΕΑ-ΕΥ.
export const MED_LIKE: TypeKey[] = ['EA', 'EY', 'EO', 'EARV'];
// χωρίς κενά και σημεία: «ΕΛ.ΓΥΜΝ», «Ελ γυμν» και «ΕΛ ΓΥΜΝ» είναι το ίδιο (όπως διαβάζει το Excel)
const medKey = (v: string) => normGreek(v).replace(/[^Α-ΩA-Z0-9]/g, '');
export const ownMed = (lists: UserLists | undefined, kind: string | undefined) => {
  const k = medKey(kind || ''); if (!k) return undefined;
  return (lists?.medKinds?.add || []).find(x => x.like && MED_LIKE.includes(x.like) && medKey(x.name) === k);
};
// τιμή του Excel (ή είδος) → βασικός τύπος, αν είναι δικό σου ιατρικό· οι βασικοί αναγνωρίζονται όπως πριν
export const medTypeOf = (raw: string | undefined, lists?: UserLists): TypeKey | undefined => ownMed(lists, raw)?.like;
// δικά σου ιατρικά που προτείνονται στη δήλωση (όχι όσα έκρυψες)
export const medKinds = (lists?: UserLists): ListItem[] => listRows(lists, 'medKinds').filter(r => !r.builtin && !r.hidden && r.like && MED_LIKE.includes(r.like));
// Δικό σου ιατρικό «μόνο προειδοποίηση» (Michael, 13/10): μπαίνει σε υπηρεσία, αλλά με προειδοποίηση
export const medWarns = (s: Pick<Status, 'type' | 'kind'>, lists?: UserLists): boolean => MED_LIKE.includes(s.type) && !!ownMed(lists, s.kind)?.warn && !ownMed(lists, s.kind)?.note;
// Δικό σου ιατρικό «μόνο σημείωση» (Michael, 4/11): υπάρχει μόνο σαν σημείωση πάνω στον στρατιώτη, χωρίς καμία επίδραση σε υπηρεσίες, έξοδο,
// ΗΚΑΙ, Δύναμη. noteBadge: φαίνεται και σαν σήμα στις οθόνες· noteXl: γράφεται και στο Excel ΕΑ-ΕΥ. Όταν είναι σημείωση, δεν προειδοποιεί.
export const medNote = (s: Pick<Status, 'type' | 'kind'>, lists?: UserLists): boolean => MED_LIKE.includes(s.type) && !!ownMed(lists, s.kind)?.note;
export const medNoteBadge = (s: Pick<Status, 'type' | 'kind'>, lists?: UserLists): boolean => medNote(s, lists) && !!ownMed(lists, s.kind)?.noteBadge;
export const medNoteXl = (s: Pick<Status, 'type' | 'kind'>, lists?: UserLists): boolean => medNote(s, lists) && !!ownMed(lists, s.kind)?.noteXl;
export const hasNoteKinds = (lists: UserLists | undefined): boolean => !!lists?.medKinds?.add?.some(x => x.note && x.like && MED_LIKE.includes(x.like));
// Οι καταστάσεις χωρίς τις «μόνο σημείωση»: ό,τι δουλεύει με κανόνες (υπηρεσίες, έξοδος, ΗΚΑΙ, Δύναμη, έντυπα) διαβάζει από εδώ. Χωρίς
// τέτοιο ιατρικό επιστρέφει τον ίδιο πίνακα (ίδια ταυτότητα, ίδια cache)· αλλιώς κρατιέται ανά πίνακα και ανά λίστα.
const liveIdx = new WeakMap<Status[], { k: object; out: Status[] }>();
export function noNotes(statuses: Status[], lists: UserLists | undefined): Status[] {
  if (!hasNoteKinds(lists)) return statuses;
  const k = lists!.medKinds!.add!; const c = liveIdx.get(statuses);
  if (c && c.k === k) return c.out;
  const out = statuses.filter(x => !medNote(x, lists)); liveIdx.set(statuses, { k, out });
  return out;
}
// Για τα σήματα δίπλα στα ονόματα: χωρίς τις σημειώσεις, εκτός από όσες έχουν «σαν σήμα στις οθόνες»
const badgeIdx = new WeakMap<Status[], { k: object; out: Status[] }>();
export function badgeStatuses(statuses: Status[], lists: UserLists | undefined): Status[] {
  if (!hasNoteKinds(lists)) return statuses;
  const k = lists!.medKinds!.add!; const c = badgeIdx.get(statuses);
  if (c && c.k === k) return c.out;
  const out = statuses.filter(x => !medNote(x, lists) || medNoteBadge(x, lists)); badgeIdx.set(statuses, { k, out });
  return out;
}
export const live = (s: Pick<AppState, 'statuses' | 'settings'>): Status[] => noNotes(s.statuses, s.settings.lists);
// Μόνο οι σημειώσεις (καρτέλα, Ιατρικά › Σημειώσεις)
export const notesOf = (statuses: Status[], lists: UserLists | undefined): Status[] => (hasNoteKinds(lists) ? statuses.filter(x => medNote(x, lists)) : []);

// Όνομα κατάστασης σε σήματα και λίστες: η ποινή με το είδος της, το δικό σου ιατρικό με το όνομά του
export function statusLbl(s: Pick<Status, 'type' | 'kind'> & { note?: string }, lists?: UserLists): string {
  if (s.type === 'PUN') return upper(s.kind || TYPES.PUN.label);   // οι ποινές με κεφαλαία παντού (Michael, 13/10)
  if (s.type === 'APS' && apsMove(s, lists)) return s.kind!.trim();   // «ΣΧΟΛΕΙΟ» αντί για «Απόσπαση»
  if (s.type === 'KOL') return TYPES.KOL.label + (s.note?.trim() ? ': ' + s.note.trim() : '');   // ο κωλυόμενος με το «τι υπηρεσία» που έγραψες
  // η άδεια με το είδος της όπως το έγραψες, «ΚΑ» μόνο η Κανονική (Michael, 3/11: τα δικά μου είδη δεν γράφονται «ΚΑ»)
  if (s.type === 'LEAVE') { const k = s.kind?.trim(); if (k && leaveNameKey(k) !== leaveNameKey(LEAVE_KINDS[0])) return k; }
  const m = MED_LIKE.includes(s.type) ? ownMed(lists, s.kind) : undefined;
  return m ? m.name : TYPES[s.type].label;
}
// Σήμα στις οθόνες (Λ5, 1/11): το ίδιο με το statusLbl
export const badgeLbl = statusLbl;
// Κωδικός στο ημερολόγιο (Κ.Α, Ε.Υ…): ό,τι όρισες για το δικό σου ιατρικό ή είδος άδειας, αλλιώς του βασικού τύπου. Άδεια: Κανονική «Κ.Α»,
// Ειδική «ΕΙΔ», ΑΜΔ, ΥΕΘΑ, και το δικό σου είδος με κωδικό ή με το όνομά του (Michael, 3/11)
const LEAVE_CODES: Record<string, string> = { 'ΕΙΔΙΚΗ': 'ΕΙΔ', 'ΑΜΔ': 'ΑΜΔ', 'ΥΕΘΑ': 'ΥΕΘΑ' };
export function absCode(s: Pick<Status, 'type' | 'kind'>, lists?: UserLists): string | undefined {
  if (apsMove(s, lists)) return moveCode(s.kind, lists);   // κατάσταση από κίνηση με λόγο που μένει σε δύναμη
  if (s.type === 'LEAVE') {
    const k = s.kind?.trim(), n = leaveNameKey(k);
    if (!k || n === leaveNameKey(LEAVE_KINDS[0])) return TYPES.LEAVE.code;
    return LEAVE_CODES[n] || ownLeave(k, lists)?.code || upper(k);
  }
  const m = MED_LIKE.includes(s.type) ? ownMed(lists, s.kind) : undefined;
  return m?.code || TYPES[s.type].code;
}

// Σ.Ι. → άοπλος (όχι οπλοφύλακας, όχι σκοπός). Τα βασικά όπως πριν: περιέχει «ΑΟΠΛ» ή αρχίζει από «Ι4»· και το
// «ΧΩΡΙΣ ΟΠΛΟ», όπως λέγεται πια το Ι3 ΑΟΠΛΟ (Michael, 17/10), μετρά στο ίδιο βασικό «ΑΟΠΛ».
// Τα δικά σου: το Σ.Ι. αρχίζει από αυτό, χωρίς κενά και τελείες («Ι5» πιάνει και «Ι 5», «Ι5 ΧΩΡΙΣ ΟΠΛΟ»). Όσα έκρυψες δεν μετρούν.
const siKey = (v: string) => normGreek(v).replace(/[^Α-ΩA-Z0-9]/g, '');
// ρωτιέται για κάθε υποψήφιο σε κάθε θέση: κρατιέται ανά Λίστες και Σ.Ι.
const unarmedIdx = new WeakMap<object, Map<string, boolean>>(); const NO_LISTS = {};
export function siUnarmed(si: string | undefined, lists?: UserLists): boolean {
  let m = unarmedIdx.get(lists || NO_LISTS); if (!m) { m = new Map(); unarmedIdx.set(lists || NO_LISTS, m); }
  const key = si || ''; let r = m.get(key);
  if (r === undefined) { r = siUnarmedRaw(key, lists); m.set(key, r); }
  return r;
}
function siUnarmedRaw(si: string, lists?: UserLists): boolean {
  const v = normGreek(si); if (!v) return false;
  const u = lists?.siUnarmed; const hide = new Set((u?.hide || []).map(itemKey));
  const k = siKey(v);
  if (!hide.has('ΑΟΠΛ') && (v.includes('ΑΟΠΛ') || k.includes('ΧΩΡΙΣΟΠΛ'))) return true;
  if (!hide.has('Ι4') && v.startsWith('Ι4')) return true;
  return (u?.add || []).some(x => { const a = siKey(x.name || ''); return !!a && !hide.has(itemKey(x.name)) && k.startsWith(a); });
}

// Η δική σου γραμμή που μαζεύει κάποιον: με βαθμό και προέλευση μαζί («ΕΠΟΠ ΛΧΙΑΣ»), μόνο τον βαθμό ή μόνο την προέλευση
export const hkClaimOf = (lists: UserLists | undefined, rank: string, origin?: string, grp?: 'off' | 'nco') =>
  (origin ? hkRowClaim(lists, rankTxt({ rank, origin }), grp) : undefined) || hkRowClaim(lists, rank, grp) || (origin ? hkRowClaim(lists, origin, grp) : undefined);
// Μαντεύει την κατηγορία της ΗΚΑΙ από τον βαθμό (και την προέλευση) που γράφει ο χρήστης· πρώτα ό,τι όρισες στις Λίστες.
// ΕΠΟΠ/ΟΒΑ μετρούν στη δική τους γραμμή μόνο ως στρατιώτες: ο ΕΠΟΠ ΛΧΙΑΣ είναι στους Λοχίες.
export function guessHk(rank: string, lists?: UserLists, origin?: string): string {
  const claim = hkClaimOf(lists, rank, origin); if (claim) return claim;
  const own = hkOfRank(lists, 'cadreRanks', rank); if (own && hkCadreRows(lists).includes(own)) return own;
  const r = rank.toUpperCase().replace(/[.\s]/g, '');
  if (/ΕΠΧ|ΕΠΙΛΑΡΧ|ΕΠΛΧΟ|ΤΧΗΣ/.test(r)) return 'Επίλαρχοι';
  if (/ΑΝΘΥΠΑΣ|ΑΝΘΣΤ/.test(r)) return 'Ανθυπασπιστές';
  if (/ΑΝΘΛΧ|ΑΝΘΥΠΙΛ|ΑΝΘΛΓ|ΥΠΛΓ|ΥΠΛΧ/.test(r)) return 'Ανθυπίλαρχοι-Ανθλγοι';
  if (/ΙΛΧ|ΙΛΑΡΧ|ΛΓΟΣ/.test(r)) return 'Ίλαρχοι';
  if (/ΔΕΑ/.test(r)) return 'ΔΕΑ';
  if (/ΑΡΧΙΛ|ΑΛΧΙ/.test(r)) return 'Αρχιλοχίες';
  if (/ΕΠΙΛ|ΕΠΛΧΙ/.test(r)) return 'Επιλοχίες';
  if (/ΛΧΙΑΣ|ΛΟΧΙΑΣ/.test(r)) return 'Λοχίες';
  if (/ΔΝΕΑΣ|ΔΕΚΑΝ/.test(r)) return 'Δεκανείς';
  if (/ΕΠΟΠ/.test(r)) return 'ΕΠΟΠ Στρατιώτης';
  if (/ΟΒΑ/.test(r)) return 'ΟΒΑ Στρατιώτης';
  // στέλεχος στρατιώτης: ΕΠΟΠ ή ΟΒΑ (η προέλευση λέει ποιο)
  if (/^ΣΤΡ$|^ΣΤΡΑΤΙΩΤ/.test(r)) return originRow(origin) || 'ΕΠΟΠ Στρατιώτης';
  return originRow(origin) || 'Λοχίες';
}
// ΕΠΟΠ/ΟΒΑ στρατιώτης → «ΕΠΟΠ Στρατιώτης» / «ΟΒΑ Στρατιώτης»
export const originRow = (origin?: string) => { const k = oKey(origin || ''); return k === 'ΕΠΟΠ' ? 'ΕΠΟΠ Στρατιώτης' : k === 'ΟΒΑ' ? 'ΟΒΑ Στρατιώτης' : undefined; };
