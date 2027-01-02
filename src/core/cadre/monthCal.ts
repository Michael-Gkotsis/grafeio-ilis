// Στρατιώτες › «Ημερολόγιο μήνα» (main #434, Michael 1/12, 7a): soldiers × days of the month, one cell per day.
//
// Purpose: `calModel` (the grid of the screen), `calUnits` / `calInUnit` (the platoons), `calPeople`, `calSeats` (the
//   seats a soldier holds in a span), `calMoveInit` (the «Κίνηση δύναμης…» of a span, main #463) and `calBook` (the sheets of the Excel «ΗΜΕΡΟΛΟΓΙΟ ΜΗΝΑ <ΜΗΝΑΣ>»).
// Does NOT: save anything (no new storage: the cell is read from duties, statuses and exceptions; the command `calMark`
//   writes with the existing commands outs, setSkip, delSkip) or draw (renderer/pages/people/ui/MonthCalView.tsx,
//   main/excelMonthCal.ts).
// Owner layer: core/cadre (pure: no fs, no Electron, no React). Not in core/duty, because the code of a cadre service
//   on a soldier seat comes from core/cadre/seatLink.ts.
// Why: the cell is the same as in the «Έλεγχος υπηρεσιών» (core/duty/dayCell.ts: duty, else absence, else move); on top
//   of it the Έξοδος/ΔΝ and the exception from duties. One rule for the screen and the Excel, so they never differ.
// Covering test: test/month-cal-7a.test.ts.
import { dayGuards } from '../duty/liveGuards';
import { aboveOn, aboveText, logKey } from '../duty/fromAbove';
import { MONTHS, addDays, type ISODate } from '../lib/dates';
import { upper, upperOrd } from '../lib/text';
import type { Person } from '../model/person';
import { platoonShort } from '../model/rooms';
import { platoonsOf, unitOf } from '../model/settingsAccess';
import type { AppState } from '../model/state';
import { coversDay, TYPES, type Status, type TypeKey } from '../model/status';
import { dayCell, monthPeople } from '../duty/dayCell';
import { bareOf, codeOf } from '../duty/dutyCodes';
import { dutyStats, monthStats } from '../duty/dutyStats';
import { allPosts, postBy, postsOf } from '../duty/posts';
import { byName } from '../hkai/hkaiText';
import { live, medRecord, moveStays, statusLbl } from '../people/kinds';
import { listRows, rankTxt } from '../people/ranks';
import { absShownCode, absTypeFallback, DASH, imerCode } from '../statuses/imer';
import { PLAN_X, planDays, type PlanDay } from './plan';
import { linkedSvc } from './seatLink';
import { autoOn, autoOutWhy, autoOutsOn, type AutoDay } from '../outs/autoOut';
import { stillOut } from '../outs/returns';

/** What a cell shows: a duty, an absence, an Έξοδος/ΔΝ, only the exception from duties, or nothing. */
export type CalKind = '' | 'duty' | 'abs' | 'out' | 'skip';
/** One cell: `move` = the code of a move reason or «-» out of the strength; `skip` = exception from duties that day. */
export interface CalCell {
  text: string;
  kind: CalKind;
  move?: true;
  skip?: true;
  // automatic exit holders (core/outs/autoOut.ts): `auto` = a calculated «ΕΞ» (screen and Excel only); `stay` = marked «Μένει μέσα»
  // and would go out otherwise; `tip` = why he stays in (empty cell) or «έξοδος απόψε (αυτόματα)» (an absence code that ends
  // before the exit start). Without the setting none of the three is set.
  auto?: true;
  stay?: true;
  tip?: string;
}
/** One soldier: the cells of the month and «Υπ.» (the duties of the month, as in the Έλεγχος υπηρεσιών). */
export interface CalRow {
  p: Person;
  cells: CalCell[];
  total: number;
}
/** A platoon of the filter (`id` = its short name, or «Χωρίς ουλαμό»). */
export interface CalUnit {
  id: string;
  label: string;
}
/** The grid of a month ('YYYY-MM') for one platoon or 'all'. */
export interface CalModel {
  ym: string;
  days: PlanDay[];
  units: CalUnit[];
  unit: string;
  rows: CalRow[];
}
/** The codes of an Έξοδος and a ΔΝ in the cell. */
export const CAL_OUT = 'ΕΞ',
  CAL_DN = 'ΔΝ';
const NO_UNIT = 'Χωρίς ουλαμό';

/**
 * Which marks the grid of the SCREEN draws: a closed function (Ρυθμίσεις › Λειτουργίες) leaves no mark in it.
 * The Excel passes none, so it draws all of them.
 * @see test/closed-inside.test.ts
 */
export interface CalShow {
  guard: boolean;
  outs: boolean;
  leave: boolean;
  med: boolean;
  kin: boolean;
}
const SHOW_ALL: CalShow = { guard: true, outs: true, leave: true, med: true, kin: true };

/** The status belongs to a function the grid draws. */
function drawn(t: Status, s: AppState, show: CalShow): boolean {
  if (medRecord(t, s.settings.lists)) return show.med;
  if (TYPES[t.type].cat === 'abs') return show.leave;
  return t.type !== 'APS' || show.kin;
}

/** The platoons that have people in the month, in the order of the platoons («Χωρίς ουλαμό» last, if needed). */
export function calUnits(s: Pick<AppState, 'settings'>, people: Person[]): CalUnit[] {
  const pls = platoonsOf(s.settings).map((u) => platoonShort(u.name));
  const have = new Set(people.map((p) => unitOf(p, s.settings)));
  const out = pls.filter((u) => have.has(u)).map((u) => ({ id: u, label: u }));
  if (people.some((p) => !pls.includes(unitOf(p, s.settings)))) out.push({ id: NO_UNIT, label: NO_UNIT });
  return out;
}

/** Is `p` in the platoon `unit` ('all' = everybody)? */
export const calInUnit = (s: Pick<AppState, 'settings'>, p: Person, unit: string) =>
  unit === 'all' ||
  (unit === NO_UNIT
    ? !platoonsOf(s.settings).some((u) => platoonShort(u.name) === unitOf(p, s.settings))
    : unitOf(p, s.settings) === unit);

// The duty codes of each day per person (as in the Έλεγχος υπηρεσιών: the seat, «Θ3/Μ2» for two, a bare letter for a
// duty without a seat).
function dutyCodes(s: AppState, days: ISODate[]): Map<number, Map<ISODate, string[]>> {
  const order = new Map(allPosts(s.settings).map((p, i) => [p.k, i]));
  const per = new Map<number, Map<ISODate, string[]>>();
  const set = (pid: number, d: ISODate, c: string) => {
    let m = per.get(pid);
    if (!m) {
      m = new Map();
      per.set(pid, m);
    }
    const l = m.get(d);
    if (l) l.push(c);
    else m.set(d, [c]);
  };
  for (const d of days) {
    for (const e of s.dutyLog?.[d] || []) set(e.pid, d, e.c ?? bareOf(logKey(e), e.kind));
    const g = dayGuards(s, d) || {};
    for (const k of Object.keys(g).sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0))) {
      const p = postBy(s, k);
      if (p) set(g[k], d, linkedSvc(s.settings, k)?.short || codeOf(s.settings, k, p.kind));
    }
  }
  return per;
}

/** The soldiers of the month (as the Έλεγχος υπηρεσιών: also those who left the strength in the month), by room and name. */
export const calPeople = (s: AppState, days: ISODate[]): Person[] =>
  monthPeople(s, days)
    .filter((p) => !p.cid)
    .sort((a, b) => (a.room ?? 99) - (b.room ?? 99) || byName(a, b));
const outOf = (st: Status): TypeKey | null => (st.type === 'OUT' || st.type === 'DN' ? st.type : null);

// The tip that names a seat of the unit above (L4.5). Only the tip: the text of the cell is also the Excel paper.
function aboveTip(s: AppState, pid: number, d: ISODate, duty: string): { tip?: string } {
  if (!duty || !s.dutyLog?.[d]) return {};
  const tip = aboveOn(s, d)
    .filter((e) => e.pid === pid)
    .map(aboveText)
    .join('\n');
  return tip ? { tip } : {};
}

// One cell: the cell of the Έλεγχος (dayCell), else the Έξοδος/ΔΝ, else only the exception.
function cellOf(
  s: AppState,
  ls: Status[],
  p: Person,
  d: ISODate,
  duty: string,
  outs: Status[],
  ad: AutoDay | undefined,
  show: CalShow,
): CalCell {
  const dc = dayCell(s, ls, p.id, d, duty, p);
  const skip = show.guard && p.skips?.some((k) => !k.armed && k.from <= d && d <= k.to);
  if (dc.text)
    return {
      text: dc.text,
      kind: duty ? 'duty' : 'abs',
      ...(dc.move ? { move: true as const } : {}),
      ...(skip ? { skip: true as const } : {}),
      ...(ad?.outs.has(p.id) && !duty ? { tip: 'έξοδος απόψε (αυτόματα)' } : {}),
      ...aboveTip(s, p.id, d, duty),
    };
  // still out from an older exit with a corrected return
  const o = outs.find((t) => coversDay(t, d)) ?? (show.outs ? stillOut(s, p.id, d)?.st : undefined);
  if (o) return { text: o.type === 'DN' ? CAL_DN : CAL_OUT, kind: 'out', ...(skip ? { skip: true as const } : {}) };
  if (ad?.outs.has(p.id)) return { text: CAL_OUT, kind: 'out', auto: true, ...(skip ? { skip: true as const } : {}) };
  const stay = ad?.marked.has(p.id) ? { stay: true as const } : {};
  const why = ad?.state === 'on' ? autoOutWhy(s, d, p.id) : '';
  const extra = { ...stay, ...(why ? { tip: why } : {}) };
  return skip ? { text: '', kind: 'skip', skip: true, ...extra } : { text: '', kind: '', ...extra };
}

/**
 * The grid of the month `ym` ('YYYY-MM') for the platoon `unit` (its id, or 'all').
 * «Υπ.» is the total of the Έλεγχος υπηρεσιών (`monthStats`: «Μετρά για 1» and the duties by hand are in it).
 * @see test/month-cal-7a.test.ts
 */
export function calModel(s: AppState, ym: string, unit: string, show: CalShow = SHOW_ALL): CalModel {
  const days = planDays(s.settings, ym);
  const ds = days.map((x) => x.d);
  const everyone = calPeople(s, ds);
  const units = calUnits(s, everyone);
  const people = everyone.filter((p) => calInUnit(s, p, unit));
  const per = dutyCodes(s, ds);
  const ls = live(s).filter((t) => drawn(t, s, show));
  const stat = monthStats(dutyStats(s), ym);
  // automatic exit holders (unit mode + setting): every day is calculated once, not per cell
  const auto: AutoDay[] | null = show.outs && autoOn(s) ? ds.map((d) => autoOutsOn(s, d)) : null;
  const rows = people.map((p) => {
    const x = per.get(p.id);
    const outs = s.statuses.filter(
      (t) => show.outs && t.pid === p.id && outOf(t) && t.from <= ds[ds.length - 1] && (t.open || t.to >= ds[0]),
    );
    const duty = (d: ISODate) => (show.guard ? x?.get(d)?.join('/') || '' : '');
    const cells = ds.map((d, i) => cellOf(s, ls, p, d, duty(d), outs, auto?.[i], show));
    return { p, cells, total: stat.get(p.id)?.total ?? 0 };
  });
  return { ym, days, units, unit, rows };
}

/**
 * The seats the soldier `pid` holds from `from` to `to` (for the question «Βγάλ' τον από την υπηρεσία;»), in the order
 * of the days.
 */
export function calSeats(
  s: Pick<AppState, 'guards' | 'settings'>,
  pid: number,
  from: ISODate,
  to: ISODate,
): { date: ISODate; k: string }[] {
  const out: { date: ISODate; k: string }[] = [];
  const ks = new Set([...postsOf(s.settings).map((p) => p.k), ...allPosts(s.settings).map((p) => p.k)]);
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const g = s.guards[d];
    if (!g) continue;
    for (const k of ks) if (g[k] === pid) out.push({ date: d, k });
  }
  return out;
}

/**
 * What «Κίνηση δύναμης…» of a span opens with: he leaves on the first day (`on`), comes back the day after the last
 * (`back`), and `why` = the first own reason of «Λόγοι κίνησης» that keeps him in the strength (none: no `why`).
 * @decision Michael 2/12 (main #463): an own move reason is not a status of the declaration; it opens the move dialog.
 * @see test/move-reason-calendar.test.ts
 */
export function calMoveInit(
  s: Pick<AppState, 'settings'>,
  from: ISODate,
  to: ISODate,
): { on: ISODate; back: ISODate; why?: string } {
  const lists = s.settings.lists;
  const why = listRows(lists, 'moveWhys').find(
    (r) => !r.builtin && !r.ready && !r.hidden && moveStays(r.name, lists),
  )?.name;
  return { on: from, back: addDays(to, 1), ...(why ? { why } : {}) };
}

/** One sheet of the Excel: the title, the days, the rows (texts in CAPITALS) and the grey of weekends and holidays. */
export interface CalSheet {
  name: string;
  title: string;
  days: PlanDay[];
  rows: { rank: string; name: string; cells: string[]; total: number }[];
  shade: ('' | 'we' | 'hol')[];
}
/** The Excel: one sheet per platoon and the codes of the legend. */
export interface CalBook {
  sheets: CalSheet[];
  legend: { code: string; name: string }[];
}

// What each absence code means: from the statuses of the month (code -> name).
function absNames(s: AppState, days: PlanDay[]): Map<string, string> {
  const names = new Map<string, string>();
  for (const t of s.statuses) {
    if (t.from > days[days.length - 1].d || (!t.open && t.to < days[0].d)) continue;
    const c = absShownCode(t, s.settings);
    if (!c || names.has(c)) continue;
    // hospital and honorary leave: the plain names of the legend, unless it is the user's own kind (own name)
    const fb = absTypeFallback(t, s.settings);
    const own = upper(statusLbl(t, s.settings.lists));
    names.set(c, fb && own === upper(TYPES[t.type].label) ? fb.name : own);
  }
  return names;
}

/**
 * The sheets of the Excel «ΗΜΕΡΟΛΟΓΙΟ ΜΗΝΑ» of `ym` ('YYYY-MM'): one per platoon (one «ΣΤΡΑΤΙΩΤΕΣ» without platoons) and
 * the legend: each code met in the cells and what it means; «*» after a code / «X» alone = exception from duties.
 * Everything in CAPITALS (ordinals keep the lowercase ending); seat codes as they are (Θ1α).
 * @see test/month-cal-7a.test.ts
 */
export function calBook(s: AppState, ym: string): CalBook {
  const all = calModel(s, ym, 'all');
  const days = all.days;
  const mon = MONTHS[+ym.slice(5, 7) - 1];
  const units = all.units.length ? all.units : [{ id: 'all', label: 'ΣΤΡΑΤΙΩΤΕΣ' }];
  const seen = new Map<string, string>();
  const names = absNames(s, days);
  const meaning = (c: CalCell) =>
    c.kind === 'duty'
      ? ''
      : c.kind === 'out'
        ? c.text === CAL_DN
          ? 'ΕΞΟΔΟΥΧΟΣ ΜΕ ΔΝ'
          : 'ΕΞΟΔΟΥΧΟΣ'
        : names.get(c.text) || (c.text === imerCode(s.settings, DASH) ? 'ΕΚΤΟΣ ΔΥΝΑΜΗΣ' : c.text);
  const text = (c: CalCell) => {
    if (!c.text) return c.skip ? PLAN_X : '';
    if (!seen.has(c.text)) seen.set(c.text, meaning(c));
    return c.skip ? c.text + '*' : c.text;
  };
  const sheets = units.map((u): CalSheet => {
    const rows = (u.id === 'all' ? all.rows : all.rows.filter((r) => calInUnit(s, r.p, u.id))).map((r) => ({
      rank: upperOrd(rankTxt(r.p)),
      name: upperOrd([r.p.last, r.p.first].filter(Boolean).join(' ')),
      cells: r.cells.map(text),
      total: r.total,
    }));
    const title = upperOrd(
      ('ΗΜΕΡΟΛΟΓΙΟ ΜΗΝΑ ' + mon + ' ' + ym.slice(0, 4) + ' · ' + u.label + ' · ' + s.settings.unitName).trim(),
    );
    return { name: upper(u.label), title, days, rows, shade: days.map((d) => (d.hol ? 'hol' : d.we ? 'we' : '')) };
  });
  const legend = [...seen].filter(([, n]) => n).map(([code, name]) => ({ code, name }));
  if (all.rows.some((r) => r.cells.some((c) => c.skip))) legend.push({ code: PLAN_X, name: 'ΕΞΑΙΡΕΣΗ ΑΠΟ ΥΠΗΡΕΣΙΕΣ' });
  return { sheets, legend };
}
