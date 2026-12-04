// Διαγραφή στρατιώτη ή στελέχους (Michael, 1/12, E8 = A): όχι «Εκτός δύναμης» (ΗΚΑΙ 2. ΔΙΑΓΡΑΦΕΣ), αλλά να φύγει από την εφαρμογή.
// Μένουν οι υπηρεσίες ως και σήμερα, με το όνομά του (Θέσεις, Έλεγχος υπηρεσιών, δικαιοσύνη των άλλων)· φεύγουν οι υπόλοιπες αναφορές του.
// Η εγγραφή του περνά στο AppState.gone (kv «gone»): μόνο για το όνομα στις παλιές υπηρεσίες και για να μη ξαναδοθεί ο αριθμός του
// (νέος στρατιώτης = max + 1 στο people + gone· νέο pid στελέχους = min − 1 στο cadreList + gone). Κρυφός παντού αλλού: δεν είναι στο people.
import type { AppState, Cadre, Note, Person } from './domain';
import type { ISODate } from './dates';
import { cadreSeat, personMap } from './rules';
import { heldBy, itemsTxt, registry, sameHolder } from './assets';
import { rankTxt } from './ranks';

export type DelRef = { pid: number } | { cid: string };

export interface DeleteImpact {
  name: string;
  // μένουν: υπηρεσίες ως και σήμερα (θέσεις και χωρίς θέση)
  stay: { duties: number };
  // φεύγουν
  go: { duties: number; statuses: number; requests: number; skips: number; caps: number; fixed: string[]; notes: number; imer: number; hand: number; once: number; extra: number };
  // δεν σβήνεται όσο έχει χρεωμένα ή είναι οδηγός οχήματος: «ξεχρέωσέ τα πρώτα»
  blocked: string;
}

// το μεγαλύτερο id (και των διαγραμμένων): ο επόμενος νέος στρατιώτης παίρνει το επόμενο
export const nextPersonId = (s: Pick<AppState, 'people' | 'gone'>): number => Math.max(0, ...s.people.map(p => p.id), ...(s.gone || []).map(p => p.id)) + 1;

const without = <T>(o: Record<string, T>, k: string): Record<string, T> => { const { [k]: _x, ...rest } = o; return rest; };

// Ο στρατιώτης ή το στέλεχος με τον αριθμό θέσης του (pid)· null = το στέλεχος δεν έχει ακόμα θέση
function resolve(s: AppState, ref: DelRef): { pid: number | null; cid: string | null; name: string; cadre?: Cadre; person?: Person } {
  if ('cid' in ref) {
    const c = s.cadreList.find(x => x.id === ref.cid); if (!c) throw new Error('Δεν βρέθηκε το στέλεχος');
    return { pid: c.pid ?? null, cid: c.id, name: rankTxt(c) + ' ' + c.last + (c.first ? ' ' + c.first : ''), cadre: c };
  }
  const p = personMap(s.people).get(ref.pid); if (!p) throw new Error('Δεν βρέθηκε το άτομο');
  return { pid: p.id, cid: null, name: rankTxt(p) + ' ' + p.last + (p.first ? ' ' + p.first : ''), person: p };
}

// Η νέα κατάσταση χωρίς το άτομο και τι άλλαξε· ο ίδιος κώδικας δίνει και το παράθυρο επιβεβαίωσης και την εντολή
export function dropPerson(s: AppState, ref: DelRef, today: ISODate): { state: AppState; impact: DeleteImpact; tomb: Person | null } {
  const w = resolve(s, ref); const { pid, cid } = w;
  const impact: DeleteImpact = { name: w.name, stay: { duties: 0 }, go: { duties: 0, statuses: 0, requests: 0, skips: 0, caps: 0, fixed: [], notes: 0, imer: 0, hand: 0, once: 0, extra: 0 }, blocked: '' };
  // χρεωμένα ή οδηγός οχήματος: θα έμεναν σε «άγνωστο» (και το κύριο όπλο θα έφευγε από το Μητρώο)
  { const h = cid != null ? { k: 'cadre', cid } as const : { k: 'person', pid: pid! } as const; const rows = registry(s); const held = heldBy(rows, h); const drv = rows.filter(r => !r.a.gone && r.a.driver && sameHolder(r.a.driver, h));
    if (held.length || drv.length) impact.blocked = 'Έχει ' + [held.length && 'χρεωμένα: ' + itemsTxt(held), drv.length && 'οδηγός σε: ' + itemsTxt(drv)].filter(Boolean).join(' · ') + '. Ξεχρέωσέ τα πρώτα από τον Οπλισμό ή το Μητρώο.'; }
  let st: AppState = s;
  if (pid != null) {
    // θέσεις: οι μελλοντικές αδειάζουν, οι περασμένες (ως και σήμερα) μένουν
    let guards = s.guards;
    for (const d of Object.keys(s.guards)) {
      const g = s.guards[d]; const ks = Object.keys(g || {}).filter(k => g[k] === pid); if (!ks.length) continue;
      if (d <= today) { impact.stay.duties += ks.length; continue; }
      impact.go.duties += ks.length; const n = { ...g }; for (const k of ks) delete n[k]; guards = { ...guards, [d]: n };
    }
    // υπηρεσίες χωρίς θέση (από Excel)
    let dutyLog = s.dutyLog;
    for (const d of Object.keys(s.dutyLog || {})) {
      const l = s.dutyLog[d] || []; const mine = l.filter(e => e.pid === pid).length; if (!mine) continue;
      if (d <= today) { impact.stay.duties += mine; continue; }
      impact.go.duties += mine; const rest = l.filter(e => e.pid !== pid); dutyLog = rest.length ? { ...dutyLog, [d]: rest } : without(dutyLog, d);
    }
    st = { ...st, guards, dutyLog };
    // «δεν κάνει» (caps), προηγούμενες υπηρεσίες χωρίς ημερομηνία (baseline)
    if (s.caps[pid]) { impact.go.caps = Object.keys(s.caps[pid] || {}).length || 1; st = { ...st, caps: without(st.caps as Record<string, any>, String(pid)) as AppState['caps'] }; }
    if (s.baseline[pid]) st = { ...st, baseline: without(st.baseline as Record<string, any>, String(pid)) as AppState['baseline'] };
    // καταστάσεις, αιτήσεις, διορθώσεις επιστροφής
    impact.go.statuses = s.statuses.filter(x => x.pid === pid).length; if (impact.go.statuses) st = { ...st, statuses: st.statuses.filter(x => x.pid !== pid) };
    impact.go.requests = s.requests.filter(x => x.pid === pid).length; if (impact.go.requests) st = { ...st, requests: st.requests.filter(x => x.pid !== pid) };
    if (s.backFix?.some(x => x.pid === pid)) st = { ...st, backFix: s.backFix.filter(x => x.pid !== pid) };
    impact.go.skips = (w.person?.skips || []).length;
    // Ημερολόγιο κωλυομένων (κελιά με το χέρι) και παρατηρήσεις εξοδούχων: όλες οι μέρες, δεν φαίνονται πια σε κανέναν
    for (const k of ['imer', 'outNotes'] as const) {
      const m = s[k]; if (!m) continue; let out = m;
      for (const d of Object.keys(m)) if (m[d] && m[d][pid] !== undefined) {
        if (k === 'imer') impact.go.imer++;
        const row = without(m[d] as Record<string, string>, String(pid)) as Record<number, string>; out = Object.keys(row).length ? { ...out, [d]: row } : without(out, d);
      }
      if (out !== m) st = { ...st, [k]: out };
    }
    // «Μένει» των αυτόματων εξοδούχων (autoOut.ts): όλες οι μέρες, όπως οι παρατηρήσεις εξοδούχων
    if (s.outStay) {
      let stay = s.outStay;
      for (const d of Object.keys(stay)) if (stay[d]?.includes(pid)) { const rest = stay[d].filter(x => x !== pid); stay = rest.length ? { ...stay, [d]: rest } : without(stay, d); }
      if (stay !== s.outStay) st = { ...st, outStay: stay };
    }
    // «Υπηρεσίες με το χέρι» των επόμενων μηνών· ο μήνας που τρέχει μένει (έχει και περασμένες μέρες)
    if (s.dutyHand) {
      let hand = s.dutyHand; const ym = today.slice(0, 7);
      for (const m of Object.keys(hand)) if (m > ym && hand[m]?.[pid]) { impact.go.hand++; const row = without(hand[m] as Record<string, any>, String(pid)) as typeof hand[string]; hand = Object.keys(row).length ? { ...hand, [m]: row } : without(hand, m); }
      if (hand !== s.dutyHand) st = { ...st, dutyHand: hand };
    }
    // θέση σταθερού ατόμου (Λ/Υ, Δ/Υ, θέση): δείχνει σε αυτόν
    const fx = Object.entries(s.settings.fixed || {}).filter(([, v]) => v === pid).map(([k]) => k);
    if (fx.length) { impact.go.fixed = fx; st = { ...st, settings: { ...st.settings, fixed: Object.fromEntries(Object.entries(st.settings.fixed).filter(([, v]) => v !== pid)) } }; }
  }
  // «Μετρά για 1»: οι επόμενες μέρες (στρατιώτης: String(pid), στέλεχος: 'c:' + id)
  if (s.dutyOnce) {
    const key = cid != null ? 'c:' + cid : String(pid); let once = s.dutyOnce;
    for (const d of Object.keys(once)) if (d > today && once[d]?.includes(key)) { impact.go.once++; const rest = once[d].filter(x => x !== key); once = rest.length ? { ...once, [d]: rest } : without(once, d); }
    if (once !== s.dutyOnce) st = { ...st, dutyOnce: once };
  }
  // σημειώσεις: φεύγει ο σύνδεσμος (η σημείωση μένει όπως γράφτηκε)
  if (s.notes?.length) {
    const links = (n: Note) => (cid != null ? (n.cids || []).includes(cid) : (n.pids || []).includes(pid!) || n.pid === pid);
    const hit = s.notes.filter(links); impact.go.notes = hit.length;
    if (hit.length) st = { ...st, notes: s.notes.map(n => { if (!links(n)) return n; const { pid: _p, cid: _c, ...rest } = n; return cid != null ? { ...rest, cids: (n.cids || []).filter(x => x !== cid) } : { ...rest, pids: (n.pids || []).filter(x => x !== pid), ...(n.cid ? { cid: n.cid } : {}) }; }) };
  }
  if (cid != null) {
    // όπως πριν: καταστάσεις, άδειες, «δεν θέλει», πρόγραμμα υπηρεσιών και στοιχεία υπηρεσιών του στελέχους
    impact.go.statuses = s.cadreAbs.filter(a => a.cid === cid).length;
    impact.go.extra = (s.cadreGrants || []).filter(g => g.cid === cid).length + (s.cadreNoDuty || []).filter(g => g.cid === cid).length + (s.cadreDuties || []).filter(g => g.cid === cid).length;
    st = { ...st, cadreList: s.cadreList.filter(y => y.id !== cid), cadreAbs: s.cadreAbs.filter(a => a.cid !== cid),
      ...(s.cadreGrants?.some(g => g.cid === cid) ? { cadreGrants: s.cadreGrants.filter(g => g.cid !== cid) } : {}),
      ...(s.cadreNoDuty?.some(g => g.cid === cid) ? { cadreNoDuty: s.cadreNoDuty.filter(g => g.cid !== cid) } : {}),
      ...(s.cadreDuties?.some(g => g.cid === cid) ? { cadreDuties: s.cadreDuties.filter(g => g.cid !== cid) } : {}),
      ...(s.cadreDutyOf?.[cid] ? { cadreDutyOf: Object.fromEntries(Object.entries(s.cadreDutyOf).filter(([k]) => k !== cid)) } : {}) };
  } else {
    st = { ...st, people: s.people.filter(p => p.id !== pid) };
  }
  // η εγγραφή στο gone: στρατιώτης με τα στοιχεία που χρειάζονται τα ονόματα, στέλεχος με θέση ως θέση (αρνητικός αριθμός)
  let tomb: Person | null = null;
  if (w.person) { const p = w.person; tomb = { id: p.id, rank: p.rank, ...(p.origin ? { origin: p.origin } : {}), spec: p.spec, last: p.last, first: p.first, father: p.father, asm: p.asm, phone: '', room: null, si: '', post: null, role: null, essos: '', attached: false, active: false, notes: '', deleted: today }; }
  else if (w.cadre && w.cadre.pid != null) tomb = { ...cadreSeat(w.cadre), weapon: undefined, wtype: undefined, rack: undefined, wpos: undefined, active: false, deleted: today };
  if (tomb) { for (const k of Object.keys(tomb) as (keyof Person)[]) if (tomb[k] === undefined) delete tomb[k]; st = { ...st, gone: [...(s.gone || []), tomb] }; }
  return { state: st, impact, tomb };
}

// όσοι διαγράφηκαν και έχουν υπηρεσίες στο διάστημα που βλέπεις: μπαίνουν στον Έλεγχο υπηρεσιών (λίστα, πλέγμα, Excel) με το όνομά τους
export const goneWithDuty = (s: Pick<AppState, 'gone'>, has: (pid: number) => boolean): Person[] => (s.gone || []).filter(p => has(p.id));

export const deleteImpact = (s: AppState, ref: DelRef, today: ISODate): DeleteImpact => dropPerson(s, ref, today).impact;
