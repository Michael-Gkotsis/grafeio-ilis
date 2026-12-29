// The page Δύναμη (Michael, 26/10): Παρόντες + Κωλυόμενοι + Απόντες = Δύναμη, with groups and subgroups per person.
//
// Purpose: `strengthView` (the three categories with their groups and rows, and the line «Π + Κ + Α = Σ · στις ΩΩ:ΛΛ»),
//   `sheetTotals` (the numbers under the ΣΥΝΟΛΙΚΟ table), and the small helpers `spanTxt` and `hhmm`.
// Does NOT: write anything, or define who is prevented for the ΗΚΑΙ (the ΗΚΑΙ keeps its own definition of the
//   prevented, `hkaiCounts`, `kolView.cols`).
// Owner layer: core/outs (no fs, no Electron, no React); imports core/duty (presence, kolyomenoi), core/people.
// Why: the same moment and the same rules as `strengthOf` (`statusesAt`), so that the numbers equal those of «Σήμερα».
//   The prevented here are only the declared ones (Status KOL) that are taken off the present, in subgroups per
//   declared duty (the text of the declaration: «Υπηρεσία ΣΤΕΠ», Συνοδεία…), with the ΗΚΑΙ column on each row
//   (`tag`). Those who have a duty of ours, ΕΥ, a penalty, a medical status or a declared prevented without
//   subtraction stay Παρόντες, each in a subgroup of their own. Εισαγωγή ΣΤΕΠ is prevented automatically: in
//   Κωλυόμενοι, in its own subgroup «Εισαγωγή ΣΤΕΠ» (not per note), with the ΗΚΑΙ column
//   `STEP_COL` only if it has one (now nowhere, without a label).
//   @decision Michael 29/10: Εισαγωγή ΣΤΕΠ is prevented automatically.
// Covering tests: test/strength-view.test.ts, test/strength-consistency*.test.ts, test/step-col.test.ts,
//   test/own-leave-modes.test.ts.
import { ADIK_IN, TYPES, TYPE_KEYS, type Status } from '../model/status';
import { kolColName } from '../model/kol';
import type { AppState } from '../model/state';
import type { Person } from '../model/person';
import { dm, type ISODate } from '../lib/dates';
import { hasTimes, isPreDay, lvStart, preOf } from '../statuses/hours';
import { strengthOn } from '../duty/indexes';
import { dutyColsOn, svcAwayIn, kolView, svcAwayOf, type KolRow } from '../duty/kolyomenoi';
import { statusesAt } from '../duty/presence';
import { leaveBack, outHeldBy, returnOf, type Ret } from './returns';
import { retLine } from './retText';
import { isAway, leaveMode, statusLbl } from '../people/kinds';
import { collator, norm } from '../lib/text';
import { dutyAt, outLbl } from './weekend';
import { withAutoOuts } from './autoOut';
import { homeStates } from './homeStates';
import { hkMin } from '../duty/statuses';
import type { StrengthView, SvCat, SvCatView, SvGroup, SvRow } from './strengthTypes';

export type { StrengthView, SvCat, SvCatView, SvGroup, SvRow } from './strengthTypes';

/** Minutes from midnight as «ΩΩ:ΛΛ» (hours taken modulo 24). */
export const hhmm = (m: number) =>
  String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
/** The group of the absent because their duty is outside the camp (`BlockDef.hkCol` in an absent column). */
export const SVC_AWAY_KEY = 'svc';
const AWAY_LBL: Record<string, string> = {
  NOS: 'Νοσοκομείο',
  LEAVE: 'Άδειες',
  HON: 'Τιμητική άδεια',
  SICK: 'Αναρρωτικές',
  OUT: 'Εξοδούχοι',
  DN: 'ΔΝ',
  ...ADIK_IN,
};
// Subgroups of the present, in the order they show; each person goes into the first that fits (like the ΗΚΑΙ column)
const PRESENT_SUBS: [string, string, string?][] = [
  ['keep', 'Κωλυόμενοι (παρόντες)', 'Δηλωμένοι κωλυόμενοι που δεν αφαιρούνται από τους παρόντες'],
  ['duty', 'Σε υπηρεσία', 'Δική μας υπηρεσία της μέρας'],
  ['ey', 'ΕΥ'],
  ['pun', 'Τιμωρημένοι'],
  ['med', 'Άλλα ιατρικά (ΕΑ, ΕΟ…)'],
  ['rest', 'Υπόλοιποι'],
];
/**
 * From-to with the times where there are some: «24/10–26/10», «24/10 08:00–12:00», «από 24/10 (χωρίς λήξη)». With an
 * early departure it shows the official leave (the early-departure time is written in «τι έχει»).
 */
export function spanTxt(
  x0: Pick<Status, 'type' | 'from' | 'to' | 'fromTime' | 'toTime' | 'open' | 'leaveFrom'>,
): string {
  const x = preOf(x0) ? { ...x0, from: lvStart(x0), fromTime: undefined } : x0;
  const ft = hasTimes(x.type) && x.fromTime ? ' ' + x.fromTime : '',
    tt = hasTimes(x.type) && x.toTime ? ' ' + x.toTime : '';
  if (x.open) return 'από ' + dm(x.from) + ft + ' (χωρίς λήξη)';
  if (x.from === x.to) return dm(x.from) + (ft || tt ? ' ' + (ft.trim() || '…') + '–' + (tt.trim() || '…') : '');
  return dm(x.from) + ft + '–' + dm(x.to) + tt;
}
// statusLbl already says the kind of the leave (@decision Michael 3/11): it is not written again. On an early-departure
// day: «(προαναχώρηση 14:00)» after it (Michael 28/11).
const preTxt = (x: Status, d?: ISODate) =>
  d && isPreDay(x, d) ? ' (προαναχώρηση' + (x.fromTime && d === x.from ? ' ' + x.fromTime : '') + ')' : '';
/** «What he has» for one status of a row, as the page writes it. */
export const statusWhat = (s: AppState, x: Status, d?: ISODate) => {
  const base = TYPES[x.type].cat === 'out' ? outLbl(x) : statusLbl(x, s.settings.lists) + preTxt(x, d);
  return [base, x.type !== 'KOL' && x.note?.trim()].filter(Boolean).join(' · ');
};
/** The duty of the day as a label, «Θ1α 08:00», or nothing. */
export const dutyLabel = (duty: { label: string; time: string } | null | undefined) =>
  duty ? [duty.label + (duty.time ? ' ' + duty.time : '')] : [];
const retKey = (r: Ret | null) =>
  !r ? '9' : r.open ? '9' : r.day + (r.duty ? '0' : r.pending ? '2' : '1') + (r.time || '23:59');
// Subgroups per declared duty: the same text (accents, case, spaces ignored) = one group; larger first, then by name
const STEP_LBL = TYPES.STEP.long; // «Εισαγωγή ΣΤΕΠ»
const NO_DESC = 'Χωρίς περιγραφή';
const svcKey = (st: Status) => 'svc:' + norm(st.note).replace(/\s+/g, ' ');
const svcLbl = (st: Status) => st.note?.trim().replace(/\s+/g, ' ') || NO_DESC;
const bySvc = (m: Map<string, { label: string; rows: SvRow[] }>, pre = ''): SvGroup[] =>
  [...m]
    .map(([key, g]) => ({ key, label: pre + g.label, rows: g.rows }))
    .sort((a, b) => b.rows.length - a.rows.length || collator.compare(a.label, b.label));
const cmp = (a: Person, b: Person) => a.last.localeCompare(b.last, 'el') || a.first.localeCompare(b.first, 'el');

/** The row of an absent person in the group of his status, with the key that sorts it by return. */
function awayEntry(s: AppState, p: Person, a: Status, date: ISODate, at: number): { row: SvRow; key: string } {
  // out / ΔΝ: from the return that holds the person out; leave / hospital: from its end
  const h = TYPES[a.type].cat === 'out' ? outHeldBy(s, p.id, date, at) : null;
  const r =
    TYPES[a.type].cat === 'out'
      ? (h && h.r) || returnOf(s, p.id, date) || leaveBack(s, p.id, date)
      : leaveBack(s, p.id, date);
  return {
    key: retKey(r),
    row: {
      p,
      what: statusWhat(s, a, date),
      tone: TYPES[a.type].tone,
      range: spanTxt(a),
      ret: retLine(r),
      retBad: !!(r.duty || r.pending),
    },
  };
}

/** The row of a person absent because his duty is outside the camp (`BlockDef.hkCol` in an absent column). */
function svcAwayRow(s: AppState, p: Person, date: ISODate): SvRow {
  const du = dutyAt(s, date, p.id);
  return {
    p,
    what: du ? du.label + (du.time ? ' ' + du.time : '') : 'Υπηρεσία εκτός στρατοπέδου',
    tone: TYPES.KOL.tone,
    range: '',
    ret: '',
    retBad: false,
  };
}

type Named = Map<string, { label: string; rows: SvRow[] }>;

/** The rows of the day, filled one office at a time; `finish` groups and sorts them. */
interface Buckets {
  total: number;
  present: number;
  kol: number;
  absent: number;
  away: Map<string, { row: SvRow; key: string }[]>;
  kolG: Named;
  keepG: Named;
  pres: Map<string, SvRow[]>;
  plLbl: Map<string, string>;
  svcRows: SvRow[];
}

const emptyBuckets = (): Buckets => ({
  total: 0,
  present: 0,
  kol: 0,
  absent: 0,
  away: new Map(),
  kolG: new Map(),
  keepG: new Map(),
  pres: new Map(),
  plLbl: new Map(),
  svcRows: [],
});

const push = <T>(m: Map<string, T[]>, k: string, v: T) => {
  const l = m.get(k);
  if (l) l.push(v);
  else m.set(k, [v]);
};
const pushNamed = (m: Named, k: string, label: string, row: SvRow) => {
  const g = m.get(k);
  if (g) g.rows.push(row);
  else m.set(k, { label, rows: [row] });
};

/** A prevented person who is taken off the present: the row, in the group of his declared duty, ΣΤΕΠ or leave. */
function addKol(b: Buckets, s: AppState, p: Person, m: KolRow, date: ISODate): void {
  // a leave of the user's own kind with a prevented column: a subgroup named after the kind (Michael, 3/11)
  const step = m.st.type === 'STEP',
    lv = m.st.type === 'LEAVE',
    lvl = lv ? statusLbl(m.st, s.settings.lists) : '';
  const row: SvRow = {
    p,
    what: step
      ? [STEP_LBL, m.st.note?.trim()].filter(Boolean).join(' · ')
      : lv
        ? statusWhat(s, m.st, date)
        : m.st.note?.trim() || 'Κωλυόμενος',
    tone: TYPES.KOL.tone,
    range: spanTxt(m.st),
    ret: '',
    retBad: false,
    tag: m.col ? kolColName(m.col, s.settings.lists) : undefined,
  };
  const k = step ? 'step' : lv ? 'leave:' + norm(lvl) : svcKey(m.st);
  pushNamed(b.kolG, k, step ? STEP_LBL : lv ? lvl : svcLbl(m.st), row);
}

/** What one office's day is read with: its duty columns, its κωλυόμενοι view and the column of each. */
interface DayOf {
  s: AppState;
  date: ISODate;
  at: number;
  minus: Map<number, KolRow>;
  keep: Map<number, KolRow>;
  col: Map<number, string>;
  dmap: ReturnType<typeof dutyColsOn>;
}

function dayOf(s: AppState, date: ISODate, at: number): DayOf {
  const kv = kolView(s, date, at);
  const col = new Map<number, string>();
  for (const k in kv.cols) kv.cols[k].forEach((p) => col.set(p.id, k));
  return {
    s,
    date,
    at,
    minus: new Map(kv.minus.map((x) => [x.p.id, x])),
    keep: new Map(kv.keep.map((x) => [x.p.id, x])),
    col,
    dmap: dutyColsOn(s, date),
  };
}

/** A present person: the subgroup he fits first (like the ΗΚΑΙ column) and what he has. */
function addPresent(b: Buckets, d: DayOf, p: Person, ss: Status[]): void {
  const { s, date } = d;
  b.present++;
  const duty = dutyAt(s, date, p.id),
    c = d.col.get(p.id),
    kp = d.keep.get(p.id);
  // a leave of the user's own kind «Πουθενά» (present): a subgroup «Με <kind>» before the rest (Michael, 3/11)
  const pl = ss.find((x) => x.type === 'LEAVE' && leaveMode(x, s.settings.lists) === 'present');
  const sub = kp
    ? 'keep'
    : c === 'yp' || c === 'mag' || (c && c === d.dmap.get(p.id)?.col)
      ? 'duty'
      : c === 'ey'
        ? 'ey'
        : c === 'tim'
          ? 'pun'
          : ss.some((x) => TYPES[x.type].cat === 'med')
            ? 'med'
            : pl
              ? 'pl:' + norm(statusLbl(pl, s.settings.lists))
              : 'rest';
  if (sub.startsWith('pl:')) b.plLbl.set(sub, 'Με ' + statusLbl(pl!, s.settings.lists));
  // what the person has: all their statuses and their duty; the first one gives the colour
  const labels = [...ss.map((x) => statusWhat(s, x, date)), ...dutyLabel(duty)];
  const main = kp?.st || ss[0];
  const row: SvRow = {
    p,
    what: labels.join(' · '),
    tone: main ? TYPES[main.type].tone : 'ok',
    range: main ? spanTxt(main) : '',
    ret: '',
    retBad: false,
  };
  if (kp) pushNamed(b.keepG, svcKey(kp.st), svcLbl(kp.st), row);
  else push(b.pres, sub, row);
}

/** Adds the soldiers in strength of one office (or of the only state) to the buckets. */
function collect(b: Buckets, s: AppState, date: ISODate, at: number): void {
  const d = dayOf(s, date, at);
  const awaySvc = svcAwayIn(s);
  for (const p of strengthOn(s, date)) {
    b.total++;
    const ss = statusesAt(s, p.id, date, at),
      a = ss.find((x) => isAway(x, s.settings.lists));
    if (a) {
      b.absent++;
      push(b.away, a.type, awayEntry(s, p, a, date, at));
      continue;
    }
    const m = d.minus.get(p.id);
    if (m) {
      b.kol++;
      addKol(b, s, p, m, date);
      continue;
    }
    if (awaySvc && svcAwayOf(s, ss, d.dmap.get(p.id), date, at)) {
      b.absent++;
      b.svcRows.push(svcAwayRow(s, p, date));
      continue;
    }
    addPresent(b, d, p, ss);
  }
}

const sorted = (rows: SvRow[]) => rows.sort((x, y) => cmp(x.p, y.p));
const catView = (cat: SvCat, label: string, groups: SvGroup[]): SvCatView => ({
  cat,
  label,
  n: groups.reduce((n, g) => n + g.rows.length, 0),
  groups,
});

function awayGroups(b: Buckets): SvGroup[] {
  const out: SvGroup[] = TYPE_KEYS.filter((k) => b.away.has(k)).map((k) => ({
    key: k,
    label: AWAY_LBL[k] || TYPES[k].label,
    rows: b.away
      .get(k)!
      .sort((x, y) => x.key.localeCompare(y.key) || cmp(x.row.p, y.row.p))
      .map((x) => x.row),
  }));
  if (b.svcRows.length) out.push({ key: SVC_AWAY_KEY, label: 'Υπηρεσία εκτός στρατοπέδου', rows: sorted(b.svcRows) });
  return out;
}

function presentGroups(b: Buckets): SvGroup[] {
  const own = (key: string, label: string): SvGroup[] =>
    [...b.plLbl]
      .sort((x, y) => collator.compare(x[1], y[1]))
      .map(([k, l]) => ({ key: k, label: l, rows: sorted(b.pres.get(k)!) }))
      .concat(b.pres.has(key) ? [{ key, label, rows: sorted(b.pres.get(key)!) }] : []);
  return PRESENT_SUBS.flatMap(([key, label, tip]): SvGroup[] => {
    if (key === 'keep')
      return bySvc(b.keepG, label + ': ').map((g) => ({ ...g, key: 'keep:' + g.key, tip, rows: sorted(g.rows) }));
    if (key === 'rest') return own(key, label);
    return b.pres.has(key) ? [{ key, label, tip, rows: sorted(b.pres.get(key)!) }] : [];
  });
}

/**
 * The strength at `date` and minute `at`: present + prevented + away = strength. A joined state («Όλη η Μονάδα») is
 * counted office by office, each by its own posts, lists and exit hours, so every number is the sum of the offices.
 * @param at minutes from midnight, local time
 * @param atOf joined state only: the minute an office with these rules is counted at (`strengthAt` of its ΗΚΑΙ time);
 *   missing = the office's ΗΚΑΙ time when `at` is the own one, else `at`
 * @see test/levels-joined-strength.test.ts
 */
export function strengthView(
  s: AppState,
  date: ISODate,
  at: number,
  atOf?: (r: AppState['rules']) => number,
): StrengthView {
  const b = emptyBuckets();
  if (s.joined)
    for (const h of homeStates(s)) {
      const own = atOf ? atOf(h.rules) : at === hkMin(s.rules) ? hkMin(h.rules) : at;
      collect(b, withAutoOuts(h, date), date, own);
    }
  else collect(b, s, date, at);
  const { total, present, kol, absent } = b;
  const kolGroups = bySvc(b.kolG).map((g) => ({ ...g, rows: sorted(g.rows) }));
  const cats = {
    present: catView('present', 'Παρόντες', presentGroups(b)),
    kol: catView('kol', 'Κωλυόμενοι', kolGroups),
    away: catView('away', 'Απόντες', awayGroups(b)),
  };
  return {
    date,
    at,
    time: hhmm(at),
    total,
    present,
    kol,
    absent,
    cats,
    line: present + ' + ' + kol + ' + ' + absent + ' = ' + total + ' · στις ' + hhmm(at),
  };
}

/** The numbers under the ΣΥΝΟΛΙΚΟ table (ΣΤΕΠ, sick, leave, hospital): exactly those of the groups of Δύναμη. */
export interface SheetTotals {
  step: number;
  sick: number;
  leave: number;
  hosp: number;
}
/** See `SheetTotals`; counted from `strengthView` so that the two always agree. */
export function sheetTotals(s: AppState, date: ISODate, at: number): SheetTotals {
  const v = strengthView(s, date, at);
  const n = (cat: SvCat, ...keys: string[]) =>
    v.cats[cat].groups.filter((g) => keys.includes(g.key)).reduce((t, g) => t + g.rows.length, 0);
  return { step: n('kol', 'step'), sick: n('away', 'SICK'), leave: n('away', 'LEAVE', 'HON'), hosp: n('away', 'NOS') };
}
