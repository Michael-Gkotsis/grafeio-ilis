// Writing the duty check (your own monthly file).
//
// Purpose: `planDutiesWrite` (the seat code in the cell of each day for the duties of the app, deleting only what
//   the app had seen).
// Does NOT: read the grid (dutyCheckIn.ts) or build a new file (dutyCheckSheet.ts).
// Owner layer: core/excel-in (pure: no fs, no Electron, no React); imports core/duty, core/model,
//   core/excel-in/writeCells, core/excel-in/sheetMonth, core/excel-in/peopleMatch, core/excel-in/tableRows.
// Why: the duty check is the sergeant's file: the app writes the code of the seat only where it differs, never over
//   an absence code, and never deletes a duty that did not come from the app.
// Covering tests: test/duties-import.test.ts, test/hold-duties.test.ts, test/duty-columns.test.ts.
import { type ISODate, dm } from '../lib/dates';
import { KIND_NAME, type DutyKind } from '../model/duty';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { lyKeys } from '../duty/lySeats';
import { bareOf, codeOf, outCode, readDuties, type CellDuty } from '../duty/dutyCodes';
import { logKey } from '../duty/fromAbove';
import { withUnit } from './dutyUnit';
import { isUnit } from '../model/mode';
import { isPersonRow } from './rosterColumns';
import type { RawSheet } from './roster';
import { postBy } from '../duty/posts';
import { dayGuards } from '../duty/liveGuards';
import type { SourceBinding } from '../model/bindings';
import { cellText } from './cellText';
import { dutyDays } from './columns';
import { makeMatcher } from './peopleMatch';
import { bindingMonth } from './sheetMonth';
import { nameOf } from './sheetPeople';
import { tableRows } from './tableRows';
import type { SourcePlan } from './writeCells';

/** A duty the app wants in a cell; `more`: the 2nd duty of the same day (unit mode, «Θ3/Μ2»). */
type Want = { k?: string; kind: DutyKind; code: string; more?: Want[] };
/**
 * Adds a wanted duty of person `pid` on day `i`. A seat wins over a bare kind; in unit mode a second different seat
 * joins as `more` and the code becomes «Θ3/Μ2».
 */
function addWant(want: Map<number, Map<number, Want>>, pid: number, i: number, w: Want, unit: boolean): void {
  if (pid < 0) return;
  const x = want.get(pid) || new Map<number, Want>();
  const cur = x.get(i);
  if (unit && cur?.k && w.k && cur.k !== w.k) {
    cur.more = [...(cur.more || []), w];
    cur.code += '/' + w.code;
  } else if (!cur?.k) x.set(i, w);
  want.set(pid, x);
}
/** The cell already says every wanted duty of the day, and no other one (`ok1` judges one duty). */
const cellOk = (cur: CellDuty[], w: Want, ok1: (c: CellDuty, w: Want) => boolean) => {
  const ws = [w, ...(w.more || [])];
  return cur.length === ws.length && ws.every((x) => cur.some((c) => ok1(c, x)));
};
/** Everything `collectWants` found: what the app wants in the grid, on which days, and what the unit has no code for. */
interface Wants {
  want: Map<number, Map<number, Want>>;
  days: number[];
  noCode: Set<string>; // other unit: services of the app that the file has no code for (names, for the warning)
  skipped: Set<string>; // «day index|person» of those, so the cell is left alone
}
/**
 * The duties the app wants on each day of the grid: the days that have duties (or that the Excel had before).
 * With `other` (file of another unit) the codes are the unit's own, and a service without a code is not written.
 */
function collectWants(
  s: AppState,
  o: { dateOf: (i: number) => ISODate; nDays: number; seenDays: Set<string>; exact: boolean; other: boolean },
): Wants {
  const out: Wants = { want: new Map(), days: [], noCode: new Set(), skipped: new Set() };
  const put = (pid: number, i: number, w: Want) => addWant(out.want, pid, i, w, isUnit(s.settings));
  // a version of Δ/Υ has keys of its own: without this set its cell would say «ΛΥ»
  const dyKeys = new Set(lyKeys(s.settings, 'dy'));
  const code = (k: string | undefined, kind: DutyKind) =>
    o.other
      ? outCode(s.settings, k, kind)
      : k
        ? o.exact
          ? codeOf(s.settings, k, kind)
          : bareOf(dyKeys.has(k) ? 'dy' : k, kind)
        : bareOf(undefined, kind);
  for (let i = 0; i < o.nDays; i++) {
    const d = o.dateOf(i);
    const g = dayGuards(s, d) || {};
    const log = s.dutyLog?.[d] || [];
    if (!Object.keys(g).length && !log.length && !o.seenDays.has(d)) continue;
    out.days.push(i);
    for (const e of log) {
      const c = code(logKey(e), e.kind);
      if (c == null) {
        out.noCode.add(KIND_NAME[e.kind]);
        out.skipped.add(i + '|' + e.pid);
      } else put(e.pid, i, { kind: e.kind, code: c });
    }
    for (const [k, pid] of Object.entries(g)) {
      const post = postBy(s, k);
      if (!post) continue;
      const c = code(k, post.kind);
      if (c == null) {
        out.noCode.add(post.label);
        out.skipped.add(i + '|' + pid);
      } else put(pid, i, { k, kind: post.kind, code: c });
    }
  }
  return out;
}
/**
 * Writes the duty check (your own monthly file): the seat code (Θ1α, Μ2…) in the cell of the day, for the days the app
 * has duties; for a duty without a seat the bare letter. If the sheet counts with COUNTIF(…, "Θ"), the bare letter is
 * written (otherwise its totals would come out 0) until the formulas become "Θ*". A cell that already says the right
 * seat (even with the code of the other form) is not written again. Absence codes (Κ.Α, Ε.Υ…) stay as they are.
 * Only a cell that the app had seen is deleted (`synced`: «day|person» from the previous read or write) and it no
 * longer has it: a duty of the Excel that never passed into the app is never deleted. A day with the same seat code
 * twice is not read (`planDuties`), so it is not written either. `keys`: what the app has seen after the write.
 */
export function planDutiesWrite(
  sheet: RawSheet,
  b: SourceBinding,
  s0: AppState,
  today: ISODate,
  synced: string[] = [],
): SourcePlan {
  const s = withUnit(s0, b); // file of another unit: the codes of its profile (else the same `s`)
  const other = !!s.settings.unitOut; // other: the unit's own codes are written
  const plan: SourcePlan = {
    sets: [],
    insert: null,
    header: [],
    keys: [],
    added: 0,
    changed: 0,
    cleared: 0,
    foreign: 0,
    notFound: [],
  };
  const month = bindingMonth(sheet, b, today);
  if (!month) {
    plan.notFound.push('(δεν βρέθηκε ο μήνας στον τίτλο του φύλλου)');
    return plan;
  }
  const exact = other || !sheet.countif?.length;
  if (!exact)
    plan.warn = [
      'Το φύλλο μετρά με COUNTIF σκέτο γράμμα (' +
        countifTxt(sheet.countif!) +
        '): γράφεται «Θ», «Μ»… αντί για τον κωδικό της θέσης. Άλλαξε στους τύπους το "Θ" σε "Θ*" (και το "Μ" σε "Μ*", το "Σ" σε "Σ*") για να γράφονται οι κωδικοί.',
    ];
  const cols = dutyDays(sheet, b);
  const [y, m] = month.split('-').map(Number);
  const nDays = Math.min(cols.length, new Date(Date.UTC(y, m, 0)).getUTCDate());
  const seenBefore = new Set(synced);
  const dateOf = (i: number) => month + '-' + String(i + 1).padStart(2, '0');
  const seenDays = new Set(synced.map((x) => x.split('|')[0]));
  const pm = new Map(s.people.map((p) => [p.id, p]));
  const { want, days, noCode, skipped } = collectWants(s, { dateOf, nDays, seenDays, exact, other });
  if (!days.length) return plan;
  // does the cell already say what the app wants? (bare letter: the kind is enough, unless the cell says a seat the app
  // has given to someone else; seat: the same seat, and a bare letter when we write letters)
  const ok1 = (cur: CellDuty, w: Want, i: number, pid: number) =>
    cur.kind === w.kind &&
    (w.k
      ? cur.k === w.k || (!exact && !cur.k)
      : !cur.k || (dayGuards(s, dateOf(i)) || {})[cur.k] == null || (dayGuards(s, dateOf(i)) || {})[cur.k] === pid);
  const match = makeMatcher(s.people);
  const seen = new Set<number>();
  const recs = tableRows(sheet, b.header, b.cols)
    .records.filter(
      ({ v }) =>
        b.cols.last == null ||
        b.cols.first == null ||
        isPersonRow(cellText(v.last), cellText(v.first), cellText(v.father)),
    )
    .map((x) => ({ ...x, m: match(x.v) }));
  const twice = (i: number) => {
    const k = new Set<string>();
    return recs.some(({ r }) => {
      const x = readDuties(cellText((sheet.rows[r] || [])[cols[i]]), s.settings);
      return Array.isArray(x) && x.some((y) => !!y.k && (k.has(y.k) || !k.add(y.k)));
    });
  };
  const bad = days.filter(twice);
  if (bad.length) {
    const ds = bad.map((i) => dm(dateOf(i)));
    plan.warn = [
      ...(plan.warn || []),
      (ds.length === 1 ? 'Στις ' + ds[0] : 'Στις ' + ds.join(', ')) +
        ' το Excel έχει τον ίδιο κωδικό θέσης δύο φορές: δεν γράφεται τίποτα εκεί μέχρι να το διορθώσεις στο Excel και να ξαναδιαβαστεί.',
    ];
    for (const i of bad) for (const x of synced) if (x.startsWith(dateOf(i) + '|')) plan.keys.push(x);
    days.splice(0, days.length, ...days.filter((i) => !bad.includes(i)));
  }
  // namesakes with a row each: we do not know whose is whose, they are not written (only one row goes to the active)
  const group = (m: { alts?: Person[] }) =>
    m.alts
      ? m.alts
          .map((p) => p.id)
          .sort((a, c) => a - c)
          .join(',')
      : '';
  const nGroup = new Map<string, number>();
  for (const { m } of recs) if (m.alts) nGroup.set(group(m), (nGroup.get(group(m)) || 0) + 1);
  let unseen = 0;
  let kept = 0;
  for (const { r, m } of recs) {
    if (m.alts && (m.pid == null || nGroup.get(group(m))! > 1)) {
      m.alts.forEach((p) => seen.add(p.id));
      (plan.ambiguous = plan.ambiguous || []).push(r);
      continue;
    }
    const pid = m.pid;
    if (pid == null || seen.has(pid)) {
      plan.foreign++;
      continue;
    }
    seen.add(pid);
    const x = want.get(pid);
    let ch = false;
    for (const i of days) {
      const raw = cellText((sheet.rows[r] || [])[cols[i]]);
      const cur = readDuties(raw, s.settings);
      const wnt = x?.get(i);
      const duty = Array.isArray(cur) ? cur : null;
      const key = dateOf(i) + '|' + pid;
      if (other && skipped.has(i + '|' + pid)) continue;
      // file of another unit: a cell with its own text (a status, ΕΞ, a number, free text) that is not a duty is never written over
      if (wnt && other && !duty && raw.trim() !== '') {
        kept++;
        continue;
      }
      if (wnt) {
        plan.keys.push(key);
        if (!duty || !cellOk(duty, wnt, (c, w) => ok1(c, w, i, pid))) {
          plan.sets.push({ r, c: cols[i], v: wnt.code });
          ch = true;
        }
      } else if (duty && seenBefore.has(key)) {
        plan.sets.push({ r, c: cols[i], v: null });
        ch = true;
      } // } // the app had it and you deleted it there
      else if (duty && dateOf(i) <= today) unseen++;
    }
    if (ch) plan.changed++;
  }
  if (unseen)
    plan.warn = [
      ...(plan.warn || []),
      (unseen === 1 ? '1 υπηρεσία' : unseen + ' υπηρεσίες') +
        ' του Excel δεν είναι ακόμα στην εφαρμογή και δεν σβήνονται· πάτα «Ανανέωση από Excel» για να περάσουν.',
    ];
  for (const pid of want.keys()) if (!seen.has(pid) && pm.has(pid)) plan.notFound.push(nameOf(pm.get(pid)!));
  const uw = unitWarnings(kept, noCode);
  if (uw.length) plan.warn = [...(plan.warn || []), ...uw];
  return plan;
}
/** The warnings of a write to the file of another unit: cells with their own text that were kept, and services without a code. */
function unitWarnings(kept: number, noCode: Set<string>): string[] {
  return [
    ...(kept
      ? [
          (kept === 1 ? '1 κελί' : kept + ' κελιά') +
            ' του αρχείου έχουν δικό τους κείμενο (κατάσταση, ΕΞ, άδεια…) και δεν γράφτηκε υπηρεσία πάνω τους.',
        ]
      : []),
    ...(noCode.size
      ? [
          'Δεν γράφτηκαν οι υπηρεσίες ' +
            [...noCode].join(', ') +
            ": το αρχείο δεν έχει κωδικό γι' αυτές (δείξε τον στην «Αντιστοίχιση…»).",
        ]
      : []),
  ];
}
const countifTxt = (refs: string[]) => refs.slice(0, 3).join(', ') + (refs.length > 3 ? ' κ.ά.' : '');
