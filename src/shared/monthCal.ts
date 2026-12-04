// Στρατιώτες › «Ημερολόγιο μήνα» (Michael, 1/12, 7a): στρατιώτες × μέρες του μήνα, ένα κελί ανά μέρα. Καθαρή λογική: ίδια για την οθόνη
// (renderer/screens/monthCal.ts, κοινό MonthGrid) και το Excel (main/excel.ts monthCalBook). Το κελί είναι το ίδιο με τον Έλεγχο υπηρεσιών
// (shared/dayCell.ts: υπηρεσία, αλλιώς απουσία, αλλιώς κίνηση)· πάνω σε αυτό η Έξοδος/ΔΝ και η εξαίρεση από υπηρεσίες. Καμία νέα αποθήκευση:
// όλα διαβάζονται από υπηρεσίες, καταστάσεις και εξαιρέσεις· οι αλλαγές γίνονται με τις υπάρχουσες εντολές (calMark → outs, setSkip, delSkip).
import { MONTHS, addDays, type ISODate } from './dates';
import { blockOn, blocksOf, coversDay, KIND_LBL, platoonsOf, platoonShort, unitOf, type AppState, type BlockDef, type Person, type Post, type Status, type TypeKey } from './domain';
import { absCode, listRows, live, moveStays, rankTxt, statusLbl } from './ranks';
import { bareOf, codeOf } from './codes';
import { allPosts, capBlock, dutyBlock, dutyIndexOf, dutyLimitInfo, dutyStats, fairKey, guardUnavailable, lastResort, strictOnly, monthStats, postBy, postsOf, postsOn, ruleBlock, secondDuty, stayPos, statusWarn } from './rules';
import { dayCell, monthPeople } from './dayCell';
import { linkedSvc } from './cadreDuty';
import { planDays, PLAN_X, type PlanDay } from './cadrePlan';
import { byName } from './hkaiText';
import { upper, upperOrd } from './text';
import { imerCode, DASH, outCell } from './imer';
import { autoOn, autoOutWhy, autoOutsOn, type AutoDay } from './autoOut';

export type CalKind = '' | 'duty' | 'abs' | 'out' | 'skip';
// auto: «ΕΞ» που υπολογίστηκε (αυτόματοι εξοδούχοι, μόνο οθόνη/Excel)· stay: έχει «Μένει μέσα» και αλλιώς θα έβγαινε· tip: ο λόγος που μένει μέσα
// (κενό κελί) ή «έξοδος απόψε (αυτόματα)» (κωδικός απουσίας που τελειώνει πριν την αρχή εξόδου). Χωρίς το setting δεν μπαίνει κανένα από τα τρία.
export interface CalCell { text: string; kind: CalKind; move?: true; skip?: true; auto?: true; stay?: true; tip?: string }
export interface CalRow { p: Person; cells: CalCell[]; total: number }
export interface CalUnit { id: string; label: string }
export interface CalModel { ym: string; days: PlanDay[]; units: CalUnit[]; unit: string; rows: CalRow[] }
export const CAL_OUT = 'ΕΞ', CAL_DN = 'ΔΝ';   // κωδικοί εξόδου και ΔΝ στο κελί
const NO_UNIT = 'Χωρίς ουλαμό';

// οι ουλαμοί που έχουν άτομα τον μήνα, με τη σειρά των ουλαμών (και «Χωρίς ουλαμό» στο τέλος αν χρειάζεται)
export function calUnits(s: Pick<AppState, 'settings'>, people: Person[]): CalUnit[] {
  const pls = platoonsOf(s.settings).map(u => platoonShort(u.name));
  const have = new Set(people.map(p => unitOf(p, s.settings)));
  const out = pls.filter(u => have.has(u)).map(u => ({ id: u, label: u }));
  if (people.some(p => !pls.includes(unitOf(p, s.settings)))) out.push({ id: NO_UNIT, label: NO_UNIT });
  return out;
}
export const calInUnit = (s: Pick<AppState, 'settings'>, p: Person, unit: string) => unit === 'all' || (unit === NO_UNIT ? !platoonsOf(s.settings).some(u => platoonShort(u.name) === unitOf(p, s.settings)) : unitOf(p, s.settings) === unit);
// οι κωδικοί υπηρεσίας κάθε μέρας ανά άτομο (ίδιοι με τον Έλεγχο υπηρεσιών: θέση, «Θ3/Μ2» αν είναι δύο, σκέτο γράμμα για υπηρεσία χωρίς θέση)
function dutyCodes(s: AppState, days: ISODate[]): Map<number, Map<ISODate, string[]>> {
  const order = new Map(allPosts(s.settings).map((p, i) => [p.k, i])); const per = new Map<number, Map<ISODate, string[]>>();
  const set = (pid: number, d: ISODate, c: string) => { let m = per.get(pid); if (!m) per.set(pid, (m = new Map())); const l = m.get(d); if (l) l.push(c); else m.set(d, [c]); };
  for (const d of days) {
    for (const e of s.dutyLog?.[d] || []) set(e.pid, d, bareOf(undefined, e.kind));
    const g = s.guards[d] || {};
    for (const k of Object.keys(g).sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0))) { const p = postBy(s, k); if (p) set(g[k], d, linkedSvc(s.settings, k)?.short || codeOf(s.settings, k, p.kind)); }
  }
  return per;
}
// τα άτομα του μήνα (όπως ο Έλεγχος υπηρεσιών: και όσοι βγήκαν εκτός δύναμης μέσα στον μήνα) με τη σειρά θαλάμου και ονόματος
export const calPeople = (s: AppState, days: ISODate[]): Person[] => monthPeople(s, days).filter(p => !p.cid).sort((a, b) => (a.room ?? 99) - (b.room ?? 99) || byName(a, b));
const outOf = (st: Status): TypeKey | null => (st.type === 'OUT' || st.type === 'DN' ? st.type : null);

// unit: το id ουλαμού, ή 'all'
export function calModel(s: AppState, ym: string, unit: string): CalModel {
  const days = planDays(s.settings, ym); const ds = days.map(x => x.d);
  const everyone = calPeople(s, ds); const units = calUnits(s, everyone);
  const people = everyone.filter(p => calInUnit(s, p, unit));
  const per = dutyCodes(s, ds); const ls = live(s); const stat = monthStats(dutyStats(s), ym);
  // αυτόματοι εξοδούχοι (μόνο μονάδα + setting): κάθε μέρα υπολογίζεται μία φορά, όχι ανά κελί
  const auto: AutoDay[] | null = autoOn(s) ? ds.map(d => autoOutsOn(s, d)) : null;
  const rows = people.map(p => {
    const x = per.get(p.id); const outs = s.statuses.filter(t => t.pid === p.id && outOf(t) && t.from <= ds[ds.length - 1] && (t.open || t.to >= ds[0]));
    const cells = ds.map((d, i): CalCell => {
      const duty = x?.get(d)?.join('/') || '';
      const dc = dayCell(s, ls, p.id, d, duty, p);
      const skip = p.skips?.some(k => k.from <= d && d <= k.to);
      const ad = auto?.[i];
      if (dc.text) return { text: dc.text, kind: duty ? 'duty' : 'abs', ...(dc.move ? { move: true as const } : {}), ...(skip ? { skip: true as const } : {}), ...(ad?.outs.has(p.id) && !duty ? { tip: 'έξοδος απόψε (αυτόματα)' } : {}) };
      const o = outs.find(t => coversDay(t, d));
      if (o) return { text: o.type === 'DN' ? CAL_DN : CAL_OUT, kind: 'out', ...(skip ? { skip: true as const } : {}) };
      if (ad?.outs.has(p.id)) return { text: CAL_OUT, kind: 'out', auto: true, ...(skip ? { skip: true as const } : {}) };
      const stay = ad?.marked.has(p.id) ? { stay: true as const } : {};
      const why = ad?.state === 'on' ? autoOutWhy(s, d, p.id) : '';
      const extra = { ...stay, ...(why ? { tip: why } : {}) };
      return skip ? { text: '', kind: 'skip', skip: true, ...extra } : { text: '', kind: '', ...extra };
    });
    // «Υπ.»: όπως ο Έλεγχος υπηρεσιών (μετρά για 1 και υπηρεσίες με το χέρι μέσα στο monthStats)
    return { p, cells, total: stat.get(p.id)?.total ?? 0 };
  });
  return { ym, days, units, unit, rows };
}

// οι θέσεις που έχει ο άτομο pid από–έως (για την ερώτηση «Βγάλ' τον από την υπηρεσία;»)
export function calSeats(s: Pick<AppState, 'guards' | 'settings'>, pid: number, from: ISODate, to: ISODate): { date: ISODate; k: string }[] {
  const out: { date: ISODate; k: string }[] = []; const ks = postsOf(s.settings).map(p => p.k); const all = allPosts(s.settings).map(p => p.k);
  for (let d = from; d <= to; d = addDays(d, 1)) { const g = s.guards[d]; if (!g) continue; for (const k of new Set([...ks, ...all])) if (g[k] === pid) out.push({ date: d, k }); }
  return out;
}

// ---- Excel: ένα φύλλο ανά ουλαμό + υπόμνημα ----
export interface CalSheet { name: string; title: string; days: PlanDay[]; rows: { rank: string; name: string; cells: string[]; total: number }[]; shade: ('' | 'we' | 'hol')[] }
export interface CalBook { sheets: CalSheet[]; legend: { code: string; name: string }[] }
export function calBook(s: AppState, ym: string): CalBook {
  const all = calModel(s, ym, 'all'); const days = all.days; const mon = MONTHS[+ym.slice(5, 7) - 1];
  const units = all.units.length ? all.units : [{ id: 'all', label: 'ΣΤΡΑΤΙΩΤΕΣ' }];
  const seen = new Map<string, string>();
  // τι σημαίνει κάθε κωδικός απουσίας: από τις καταστάσεις του μήνα (κωδικός → όνομα)
  const names = new Map<string, string>();
  for (const t of s.statuses) { if (t.from > days[days.length - 1].d || (!t.open && t.to < days[0].d)) continue; const c = absCode(t, s.settings.lists); if (c && !names.has(c)) names.set(c, upper(statusLbl(t, s.settings.lists))); }
  const sheets = units.map((u): CalSheet => {
    const m = u.id === 'all' ? all : { ...all, rows: all.rows.filter(r => calInUnit(s, r.p, u.id)) };
    const rows = m.rows.map(r => ({
      rank: upperOrd(rankTxt(r.p)), name: upperOrd([r.p.last, r.p.first].filter(Boolean).join(' ')),
      cells: r.cells.map(c => { if (c.text) { if (!seen.has(c.text)) seen.set(c.text, c.kind === 'duty' ? '' : c.kind === 'out' ? (c.text === CAL_DN ? 'ΕΞΟΔΟΥΧΟΣ ΜΕ ΔΝ' : 'ΕΞΟΔΟΥΧΟΣ') : names.get(c.text) || (c.text === imerCode(s.settings, DASH) ? 'ΕΚΤΟΣ ΔΥΝΑΜΗΣ' : c.text)); return c.skip ? c.text + '*' : c.text; } return c.skip ? PLAN_X : ''; }),
      total: r.total
    }));
    return { name: upper(u.label), title: upperOrd(('ΗΜΕΡΟΛΟΓΙΟ ΜΗΝΑ ' + mon + ' ' + ym.slice(0, 4) + ' · ' + u.label + ' · ' + s.settings.unitName).trim()), days, rows, shade: days.map(d => (d.hol ? 'hol' : d.we ? 'we' : '')) };
  });
  const legend = [...seen].filter(([, n]) => n).map(([code, name]) => ({ code, name }));
  if (all.rows.some(r => r.cells.some(c => c.skip))) legend.push({ code: PLAN_X, name: 'ΕΞΑΙΡΕΣΗ ΑΠΟ ΥΠΗΡΕΣΙΕΣ' });
  return { sheets, legend };
}

// ---- Υπηρεσία από το ημερολόγιο (Michael, 1/12): θέσεις μιας μέρας με έλεγχο για έναν στρατιώτη, σχέδιο πολλών ημερών, προειδοποιήσεις ----
// Οι έλεγχοι είναι ίδιοι με τις Θέσεις: guardUnavailable = θέλει αιτία (⚠), lastResort/statusWarn/secondDuty = απλή σημείωση.
export const inStrength = (s: AppState, p: Person | undefined, d: ISODate): boolean => !!p && p.active && !outCell(s, p, d);
export const withSeat = (s: AppState, date: ISODate, k: string, pid: number | null): AppState => {
  const g = { ...(s.guards[date] || {}) };
  if (pid) g[k] = pid; else delete g[k];
  return { ...s, guards: { ...s.guards, [date]: g } };
};
// «Κίνηση δύναμης…» από το ημερολόγιο (Michael, 2/12): ο δικός σου λόγος κίνησης δεν είναι κατάσταση της δήλωσης· ανοίγει το παράθυρο
// της κίνησης με τις μέρες της επιλογής (φεύγει την πρώτη, επιστρέφει τη μέρα μετά την τελευταία) και τον πρώτο δικό σου λόγο που μένει σε δύναμη
export function calMoveInit(s: Pick<AppState, 'settings'>, from: ISODate, to: ISODate): { on: ISODate; back: ISODate; why?: string } {
  const why = listRows(s.settings.lists, 'moveWhys').find(r => !r.builtin && !r.hidden && moveStays(r.name, s.settings.lists))?.name;
  return { on: from, back: addDays(to, 1), ...(why ? { why } : {}) };
}
export type SeatState = 'ok' | 'warn' | 'here';   // here: είναι ήδη εκεί
export interface SeatChoice { post: Post; holder: number | null; state: SeatState; why: string; note: string; stayLeft: number }   // stayLeft: μέρες ως το τέλος της περιόδου «Ίδια άτομα» (0 = δεν ισχύει)
export interface SeatGroup { block: BlockDef; seats: SeatChoice[] }
export const seatHours = (x: Pick<Post, 'slots' | 'hours'>) => (x.slots?.length ? x.slots.map(t => t.replace(/:00/g, '')).join(' · ') : x.hours);
// Ό,τι δείχνουν οι Θέσεις εκείνη τη μέρα (ορατές υπηρεσίες μέσα στις ημερομηνίες τους), με τον έλεγχο κάθε θέσης για τον pid.
// moveK: η θέση που αφήνει (μετακίνηση), οπότε οι έλεγχοι γίνονται χωρίς αυτήν, όπως στην εντολή assign
export function seatGroups(s: AppState, date: ISODate, pid: number, moveK?: string): SeatGroup[] {
  const base = moveK ? withSeat(s, date, moveK, null) : s;
  const idx = dutyIndexOf(base); const g = s.guards[date] || {}; const posts = postsOn(s.settings, date); const lists = s.settings.lists; const out: SeatGroup[] = [];
  for (const b of blocksOf(s.settings) || s.settings.blocks) {
    if (b.hidden || !blockOn(b, date)) continue;
    const seats = posts.filter(x => x.block === b.id).map((x): SeatChoice => {
      const holder = g[x.k] ?? null; const ps = x.stay ? stayPos(x.stay, date) : null; const stayLeft = ps && ps.n < ps.days ? ps.days - ps.n : 0;
      if (holder === pid) return { post: x, holder, state: 'here', why: 'Είναι ήδη εδώ', note: '', stayLeft };
      const why = guardUnavailable(base, date, pid, x.k, idx) || '';
      const note = why ? '' : lastResort(base.statuses, date, pid, x, lists) || strictOnly(base, date, pid, x) || statusWarn(base, date, pid) || secondDuty(base, date, pid, x.k) || '';
      return { post: x, holder, state: why ? 'warn' : 'ok', why, note, stayLeft };
    });
    if (seats.length) out.push({ block: b, seats });
  }
  return out;
}
// «Μήνας: Θαλ. 2 → 3 · Σύν. 6 → 7»: οι υπηρεσίες του μήνα του πριν και μετά
export interface SeatEffect { kind: string; kb: number; ka: number; tb: number; ta: number }
export function seatEffect(s: AppState, pid: number, date: ISODate, k: string, moveK?: string): SeatEffect | null {
  const post = postBy(s, k); if (!post) return null; const ym = date.slice(0, 7); const key = fairKey(s, post);
  const b = monthStats(dutyStats(s), ym).get(pid);
  const next = withSeat(moveK ? withSeat(s, date, moveK, null) : s, date, k, pid); const a = monthStats(dutyStats(next), ym).get(pid);
  return { kind: key.startsWith('b:') ? post.label : KIND_LBL[post.kind], kb: b?.byKind[key] || 0, ka: a?.byKind[key] || 0, tb: b?.total || 0, ta: a?.total || 0 };
}

// Πολλές μέρες, ίδια θέση: έλεγχος μέρα-μέρα, κάθε μέρα πάνω στην κατάσταση μετά τις προηγούμενες που είναι τικαρισμένες (on)
export type DayState = 'ok' | 'warn' | 'no';
export interface DayRow { date: ISODate; holder: number | null; state: DayState; why: string; note: string }
export function daysPlan(s: AppState, pid: number, k: string, dates: ISODate[], on: ReadonlySet<ISODate>): DayRow[] {
  const p = s.people.find(x => x.id === pid); let w = s;
  return dates.map((date): DayRow => {
    const post = postsOn(w.settings, date).find(x => x.k === k); const holder = (w.guards[date] || {})[k] ?? null;
    const row = (state: DayState, why: string, note = ''): DayRow => ({ date, holder, state, why, note });
    if (!post) return row('no', 'Η θέση δεν υπάρχει αυτή τη μέρα');
    if (!inStrength(w, p, date)) return row('no', 'Εκτός δύναμης');
    if (holder === pid) return row('no', 'Είναι ήδη εδώ');
    const why = guardUnavailable(w, date, pid, k);
    const out = why ? row('warn', why) : row('ok', '', lastResort(w.statuses, date, pid, post, w.settings.lists) || strictOnly(w, date, pid, post) || statusWarn(w, date, pid) || secondDuty(w, date, pid, k) || '');
    if (on.has(date)) w = withSeat(w, date, k, pid);
    return out;
  });
}

// Ποιες μέρες τικάρονται αρχικά: όσες μπορεί (και όσες θέλουν αιτία, αν warnToo), όχι οι γεμάτες· κάθε μέρα κρίνεται πάνω στις τικαρισμένες πριν από αυτήν
export function daysDefault(s: AppState, pid: number, k: string, dates: ISODate[], warnToo: boolean): Set<ISODate> {
  const on = new Set<ISODate>();
  for (let i = 0; i < dates.length; i++) { const r = daysPlan(s, pid, k, dates.slice(0, i + 1), on)[i]; if (r.state === 'no' || r.holder || (r.state === 'warn' && !warnToo)) continue; on.add(r.date); }
  return on;
}

// Προειδοποιήσεις του μήνα: υπηρεσία που σπάει κανόνα ΤΩΡΑ, με τους ελέγχους του PostRow των Θέσεων (dutyBlock, capBlock, ruleBlock, lastResort, statusWarn, secondDuty).
// Μόνο για κελιά με υπηρεσία (θέση). cells: κλειδί pid|ημερομηνία → λόγος· over: pid → «Πάνω από το όριο» για τη στήλη «Υπ.»
export interface CalWarns { cells: Map<string, string>; over: Map<number, string> }
export const warnKey = (pid: number, d: ISODate) => pid + '|' + d;
export function calWarns(s: AppState, days: ISODate[], people: Person[]): CalWarns {
  const cells = new Map<string, string>(); const over = new Map<number, string>();
  const ls = live(s); const idx = dutyIndexOf(s); const lists = s.settings.lists; const ids = new Set(people.map(p => p.id));
  for (const d of days) {
    const g = s.guards[d]; if (!g) continue;
    for (const k in g) {
      const pid = g[k]; if (!ids.has(pid)) continue;
      const post = postBy(s, k); if (!post) continue;
      const w = dutyBlock(ls, d, pid, post, lists) || capBlock(s, d, pid, post) || ruleBlock(s, d, pid, idx, k) || lastResort(s.statuses, d, pid, post, lists) || strictOnly(s, d, pid, post) || statusWarn(s, d, pid) || secondDuty(s, d, pid, k);
      if (w) { const key = warnKey(pid, d); const o = cells.get(key); cells.set(key, o ? o + ' · ' + w : w); }
    }
  }
  if (days.length) for (const p of people) { const li = dutyLimitInfo(s, days[0], p, true); if (li?.over) over.set(p.id, 'Πάνω από το όριο υπηρεσιών: ' + li.txt + (li.per === 'month' ? ' τον μήνα' : '')); }
  return { cells, over };
}
