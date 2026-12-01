// Στρατιώτες › «Ημερολόγιο μήνα» (Michael, 1/12, 7a): στρατιώτες × μέρες του μήνα, ένα κελί ανά μέρα. Καθαρή λογική: ίδια για την οθόνη
// (renderer/screens/monthCal.ts, κοινό MonthGrid) και το Excel (main/excel.ts monthCalBook). Το κελί είναι το ίδιο με τον Έλεγχο υπηρεσιών
// (shared/dayCell.ts: υπηρεσία, αλλιώς απουσία, αλλιώς κίνηση)· πάνω σε αυτό η Έξοδος/ΔΝ και η εξαίρεση από υπηρεσίες. Καμία νέα αποθήκευση:
// όλα διαβάζονται από υπηρεσίες, καταστάσεις και εξαιρέσεις· οι αλλαγές γίνονται με τις υπάρχουσες εντολές (calMark → outs, setSkip, delSkip).
import { MONTHS, addDays, type ISODate } from './dates';
import { coversDay, platoonsOf, platoonShort, unitOf, type AppState, type Person, type Status, type TypeKey } from './domain';
import { absCode, live, rankTxt, statusLbl } from './ranks';
import { bareOf, codeOf } from './codes';
import { allPosts, dutyStats, monthStats, postBy, postsOf } from './rules';
import { dayCell, monthPeople } from './dayCell';
import { linkedSvc } from './cadreDuty';
import { planDays, PLAN_X, type PlanDay } from './cadrePlan';
import { byName } from './hkaiText';
import { upper, upperOrd } from './text';
import { imerCode, DASH } from './imer';

export type CalKind = '' | 'duty' | 'abs' | 'out' | 'skip';
export interface CalCell { text: string; kind: CalKind; move?: true; skip?: true; tip?: string }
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
  const rows = people.map(p => {
    const x = per.get(p.id); const outs = s.statuses.filter(t => t.pid === p.id && outOf(t) && t.from <= ds[ds.length - 1] && (t.open || t.to >= ds[0]));
    const cells = ds.map((d): CalCell => {
      const duty = x?.get(d)?.join('/') || '';
      const dc = dayCell(s, ls, p.id, d, duty, p);
      const skip = p.skips?.some(k => k.from <= d && d <= k.to);
      if (dc.text) return { text: dc.text, kind: duty ? 'duty' : 'abs', ...(dc.move ? { move: true as const } : {}), ...(skip ? { skip: true as const } : {}) };
      const o = outs.find(t => coversDay(t, d));
      if (o) return { text: o.type === 'DN' ? CAL_DN : CAL_OUT, kind: 'out', ...(skip ? { skip: true as const } : {}) };
      return skip ? { text: '', kind: 'skip', skip: true } : { text: '', kind: '' };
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
