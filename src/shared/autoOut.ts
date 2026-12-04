// «Αυτόματοι εξοδούχοι» (Michael, 4/12, μόνο Λειτουργία μονάδας): όταν έχουν μπει οι υπηρεσίες μιας μέρας, όποιος μπορεί να βγει έξοδο
// και δεν έχει υπηρεσία είναι εξοδούχος, εκτός αν του πεις «Μένει» ή ΔΝ. ΥΠΟΛΟΓΙΖΕΤΑΙ, δεν αποθηκεύεται: καμία κατάσταση OUT δεν γράφεται
// στη βάση (η κατάσταση OUT σημαίνει «δεν έχει υπηρεσία» και θα μπέρδευε τους κανόνες των υπηρεσιών). Αποθηκεύεται μόνο ό,τι αλλάζεις
// με το χέρι: το «Μένει» (state.outStay, kv «outStay»), η ΔΝ και η ρητή έξοδος (κανονικές καταστάσεις, κερδίζουν πάντα).
// Οι οθόνες που μόνο διαβάζουν (Εξοδούχοι, Excel, Δύναμη, Έντυπα, έλεγχοι) παίρνουν αντίγραφο της κατάστασης με εικονικές εξόδους
// (withAutoOuts, Status.auto)· οι εντολές και οι κανόνες υπηρεσιών δουλεύουν πάντα στην πραγματική κατάσταση, ΠΟΤΕ σε αυτό το αντίγραφο.
import { addDays, type ISODate } from './dates';
import { TYPES, type AppState, type Person, type Status } from './domain';
import { isUnit } from './mode';
import { outCell } from './imer';
import { live, statusLbl } from './ranks';
import { activePeople, outBlock, outMinOn, outRoomsOn, postBy, postOf, postSpan, dutyMin, seatlessOn, statusesFrom } from './rules';
import { awayIn } from './outsStay';
import { stillOut } from './returns';

// Ανοιχτό για αυτή τη μέρα: το setting, η λειτουργία μονάδας και η μέρα από την οποία ισχύει
export const autoOn = (s: Pick<AppState, 'settings'>): boolean => isUnit(s.settings) && !!s.settings.autoOut?.from;
export const autoFromOf = (s: Pick<AppState, 'settings'>): ISODate | null => (autoOn(s) ? s.settings.autoOut!.from : null);
// 'off': κλειστό ή πριν από τη μέρα έναρξης· 'empty': δεν έχουν μπει υπηρεσίες· 'night': βραδινή εκπαίδευση· 'on': υπολογίζονται
export type AutoDayState = 'off' | 'empty' | 'night' | 'on';
export interface AutoDay { state: AutoDayState; outs: Set<number>; marked: Set<number> }   // marked: έχουν «Μένει» και αλλιώς θα έβγαιναν
export const isStay = (s: Pick<AppState, 'outStay'>, d: ISODate, pid: number): boolean => !!s.outStay?.[d]?.includes(pid);

// Η μέρα έχει υπηρεσίες: τουλάχιστον μία θέση γεμάτη ή μία υπηρεσία χωρίς θέση από Excel (Michael, E5)
const filled = (s: AppState, d: ISODate): boolean => Object.values(s.guards[d] || {}).some(v => v != null) || !!s.dutyLog?.[d]?.length;
export function autoDayState(s: AppState, d: ISODate): AutoDayState {
  const from = autoFromOf(s); if (!from || d < from) return 'off';
  if (!filled(s, d)) return 'empty';
  return s.nightTraining?.[d] ? 'night' : 'on';
}
const hhmm = (m: number) => String(Math.floor((m % 1440) / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
// Υπηρεσία της προηγούμενης μέρας που τελειώνει μετά την αρχή εξόδου της d: τον κρατά μέσα (20:00 → 20:00 με έξοδο 17:00)· 14:00 → 14:00 όχι.
// Θέση χωρίς γνωστό τέλος τελειώνει στην αρχή του κύκλου της επόμενης (settings.dutyStart), όπως στο rules.ts leavesBefore.
function dutyKeeps(s: AppState, d: ISODate): Map<number, string> {
  const r = new Map<number, string>(); const g = s.guards[addDays(d, -1)]; if (!g) return r;
  const out = 1440 + outMinOn(s, d);
  for (const k in g) {
    const post = postBy(s, k); if (!post) continue;
    const end = postSpan(post).end ?? 1440 + dutyMin(s.settings);
    if (end > out && !r.has(g[k])) r.set(g[k], 'Υπηρεσία από χθες ως ' + hhmm(end));
  }
  return r;
}
interface Ctx { s: AppState; d: ISODate; keeps: Map<number, string>; rooms: number[] | null; out: number }
const ctxOf = (s: AppState, d: ISODate): Ctx => ({ s, d, keeps: dutyKeeps(s, d), rooms: outRoomsOn(s.rules, d), out: outMinOn(s, d) });
// Γιατί ο p ΔΕΝ είναι αυτόματος εξοδούχος τη μέρα c.d (null = είναι). Τα βήματα με τη σειρά του σχεδίου (3.1, 3–10)· ο στρατιώτης
// είναι από τη λίστα του ημερολογίου (όχι στέλεχος). ignoreStay: χωρίς το «Μένει»· ignoreSaved: χωρίς αποθηκευμένη έξοδο/ΔΝ (οι εντολές)
function why(c: Ctx, p: Person, ignoreStay = false, ignoreSaved = false): string | null {
  const { s, d } = c;
  if (p.cid) return 'Στέλεχος';
  if (!p.active || outCell(s, p, d)) return 'Εκτός δύναμης';
  const post = postOf(s, d, p.id); if (post) return 'Υπηρεσία: ' + post.label;
  if (seatlessOn(s, d, p.id)) return 'Υπηρεσία (από Excel)';
  const k = c.keeps.get(p.id); if (k) return k;
  const ss = statusesFrom(live(s), p.id, d, c.out);
  const away = awayIn(ss, s.settings.lists); if (away) return 'Σε άδεια · ' + statusLbl(away, s.settings.lists);   // πριν το outBlock: ο απών λέγεται «Σε άδεια», όχι «Μένει μέσα»
  const b = outBlock(s, d, p.id); if (b) return 'Μένει μέσα · ' + b;
  if (!ignoreSaved) { const o = ss.find(x => TYPES[x.type].cat === 'out'); if (o) return 'Έχει ' + statusLbl(o, s.settings.lists) + ' (αποθηκευμένη)'; if (stillOut(s, p.id, d)) return 'Είναι ακόμα έξω από παλαιότερη έξοδο'; }
  if (c.rooms && !(p.room != null && c.rooms.includes(p.room))) return 'Σαββατοκύριακο: βγαίνουν οι θάλαμοι ' + c.rooms.join(', ');
  if (!ignoreStay && isStay(s, d, p.id)) return 'Μένει: το όρισες στους Εξοδούχους';
  return null;
}

// Αποτέλεσμα ανά κατάσταση και μέρα. Κρατιέται όσο μένουν ίδια όσα διαβάζει (η αλλαγή οποιουδήποτε το ξαναμετρά)
type Sig = [unknown, unknown, unknown, unknown, unknown, unknown, unknown, unknown, unknown];
const sigOf = (s: AppState): Sig => [s.people, s.guards, s.dutyLog, s.rules, s.settings, s.outStay, s.nightTraining, s.dayPlan, s.backFix];
interface Entry { sig: Sig; days: Map<ISODate, AutoDay>; views: Map<ISODate, Status[]>; ctx: Map<ISODate, Ctx>; whys: Map<string, string> }
const cache = new WeakMap<Status[], Entry>();
function entryOf(s: AppState): Entry {
  const sig = sigOf(s); let e = cache.get(s.statuses);
  if (!e || e.sig.some((x, i) => x !== sig[i])) { e = { sig, days: new Map(), views: new Map(), ctx: new Map(), whys: new Map() }; cache.set(s.statuses, e); }
  return e;
}
// Το περιβάλλον μιας μέρας (υπηρεσίες χθες, θάλαμοι, ώρα εξόδου) μία φορά ανά μέρα, όχι ανά άτομο (ημερολόγιο: 31 μέρες × 150 κελιά)
const ctxFor = (s: AppState, d: ISODate): Ctx => { const e = entryOf(s); let c = e.ctx.get(d); if (!c) { c = ctxOf(s, d); e.ctx.set(d, c); } return c; };
const NO_DAY: AutoDay = { state: 'off', outs: new Set(), marked: new Set() };
export function autoOutsOn(s: AppState, d: ISODate): AutoDay {
  const state = autoDayState(s, d); if (state === 'off') return NO_DAY;
  const e = entryOf(s); const old = e.days.get(d); if (old) return old;
  const r: AutoDay = { state, outs: new Set(), marked: new Set() };
  if (state === 'on') {
    const c = ctxFor(s, d);
    for (const p of activePeople(s)) {
      if (why(c, p) == null) r.outs.add(p.id);
      else if (isStay(s, d, p.id) && why(c, p, true) == null) r.marked.add(p.id);
    }
  }
  e.days.set(d, r);
  return r;
}
// Για τις εντολές: θα έβγαινε αυτόματα (χωρίς το «Μένει» και χωρίς αποθηκευμένη έξοδο/ΔΝ);
export function canAutoOut(s: AppState, d: ISODate, pid: number): boolean {
  if (autoDayState(s, d) !== 'on') return false;
  const p = s.people.find(x => x.id === pid); return !!p && why(ctxFor(s, d), p, true, true) == null;
}
// Για το ημερολόγιο και τα πλαίσια: ο λόγος που ΔΕΝ βγαίνει αυτόματα (κενό όταν βγαίνει ή όταν η μέρα δεν υπολογίζεται)
export function autoOutWhy(s: AppState, d: ISODate, pid: number): string {
  const day = autoOutsOn(s, d); if (day.state !== 'on' || day.outs.has(pid)) return '';
  const e = entryOf(s); const key = d + '|' + pid; const old = e.whys.get(key); if (old != null) return old;
  const p = s.people.find(x => x.id === pid); const r = (p && why(ctxFor(s, d), p)) || '';
  e.whys.set(key, r); return r;
}
// Η κατάσταση με τις εικονικές εξόδους των d−1 και d (Status.auto, μόνο για ανάγνωση). Χωρίς αυτόματους: η ίδια η κατάσταση, όπως πριν.
// Ίδιος πίνακας καταστάσεων για την ίδια κατάσταση και μέρα, ώστε να μένουν σε χρήση τα ευρετήρια του rules.ts (statusesOn).
const derived = new WeakMap<AppState, { base: AppState; d: ISODate }>();
export function withAutoOuts(s: AppState, d: ISODate): AppState {
  const dv = derived.get(s); if (dv) { if (dv.d === d) return s; s = dv.base; }
  if (!autoOn(s)) return s;
  const e = entryOf(s); let sts = e.views.get(d);
  if (!sts) {
    const add: Status[] = [];
    for (const day of [addDays(d, -1), d]) for (const pid of autoOutsOn(s, day).outs) add.push({ id: 'auto:' + pid + ':' + day, pid, type: 'OUT', from: day, to: day, auto: true });
    sts = add.length ? [...s.statuses, ...add] : s.statuses;
    e.views.set(d, sts);
  }
  if (sts === s.statuses) return s;
  const r = { ...s, statuses: sts }; derived.set(r, { base: s, d });
  return r;
}
// «Μένει» για έναν ή περισσότερους τη μέρα d (on) ή πίσω στο αυτόματο (off): νέος πίνακας, οι άδειες μέρες φεύγουν
export function withStay(outStay: AppState['outStay'], d: ISODate, pids: number[], on: boolean): NonNullable<AppState['outStay']> {
  const m = { ...(outStay || {}) }; const cur = m[d] || [];
  const next = on ? [...new Set([...cur, ...pids])].sort((a, b) => a - b) : cur.filter(x => !pids.includes(x));
  if (next.length) m[d] = next; else delete m[d];
  return m;
}
