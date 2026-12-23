// The block «Θητεία και απόλυση» of the soldier card, tab «Διοικητικά» (G2 part 5, mockup 6): rows, words and the draft of «Άλλαξε».
//
// Purpose: `dischargeBlock` (Κατάταξη, Θητεία, the exact Απόλυση with its lines, or the month «Απόλυση περίπου»),
//   `serveDraft` / `servePerson` (the window: enlistment day, months of service, a day typed by hand with its reason).
// Does NOT: draw anything (ui/DischargeBlock.tsx), count days (core/leaves/discharge.ts) or save (the window runs ONE `updatePerson`).
// Owner layer: renderer/widgets/person-sheet (pure, tested).
// Why: Michael 17/12: the clerk reads the day he is discharged and why, and may correct it by hand.
// Covering test: test/leave-discharge-ui.test.ts.
import { dayOrd, dmy, dow, type ISODate } from '../../../../core/lib/dates';
import { dischargeDay } from '../../../../core/leaves/discharge';
import { enlistOf, serveMonths } from '../../../../core/leaves/service';
import { LEAVE_SET_NAME, leaveSetOf } from '../../../../core/leaves/sets';
import type { Person } from '../../../../core/model/person';
import type { ServeMonths } from '../../../../core/model/serve';
import type { AppState } from '../../../../core/model/state';
import { dischargeLabel, essoKeyOf, essoMonthsOf, personDischarge } from '../../../../core/people/unitMode';

type Core = Pick<AppState, 'statuses' | 'people' | 'settings'>;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** What the block draws. */
export interface DischargeData {
  /** «16/01/2026» or «16/01/2026 (από την ΕΣΣΟ 2027 Α΄)»; '' when it is not known. */
  enlist: string;
  /** «9 μήνες»; '' for an ΕΠΟΠ or ΟΒΑ, who has no months of θητεία. */
  serve: string;
  /** The exact day with its words, or null when it cannot be told (then `approx` is the month). */
  day: { text: string; left: string; why: string[]; hand: boolean } | null;
  /** «Απόλυση περίπου» (month and year, the old line); '' when none. */
  approx: string;
  /** «ΕΠΟΠ: δεν απολύεται με ΕΣΣΟ»; '' for a conscript. */
  none: string;
}

/** «σε 12 μέρες», «αύριο», «σήμερα», «πριν 3 μέρες». */
export function leftWords(on: ISODate, today: ISODate): string {
  const n = dayOrd(on) - dayOrd(today);
  if (n === 0) return 'σήμερα';
  if (n === 1) return 'αύριο';
  return n > 0 ? 'σε ' + n + ' μέρες' : 'πριν ' + -n + (n === -1 ? ' μέρα' : ' μέρες');
}

/** The rows of the block for `p` on `today`. */
export function dischargeBlock(s: Core, p: Person, today: ISODate): DischargeData {
  const set = leaveSetOf(p, s.settings.lists);
  const con = set === 'con';
  const e = con ? enlistOf(p, s) : p.enlist || null; // the ΕΣΣΟ of an ΕΠΟΠ or ΟΒΑ is the one of his old θητεία
  const series = essoKeyOf(p);
  const d = dischargeDay(s, p);
  const month = d || !con ? null : personDischarge(p, essoMonthsOf(s.settings));
  return {
    enlist: e ? dmy(e) + (!p.enlist && series ? ' (από την ΕΣΣΟ ' + series + ')' : '') : '',
    serve: con ? serveMonths(p) + ' μήνες' : '',
    day: d
      ? { text: dow(d.on) + ' ' + dmy(d.on), left: leftWords(d.on, today), why: d.why, hand: !!p.dischargeFix?.on }
      : null,
    approx: month ? dischargeLabel(month) : '',
    none: con ? '' : LEAVE_SET_NAME[set] + ': δεν απολύεται με ΕΣΣΟ',
  };
}

/** The boxes of the window «Άλλαξε». */
export interface ServeDraft {
  /** ISODate or '' (= the first day of his ΕΣΣΟ). */
  enlist: ISODate | '';
  serve: ServeMonths;
  /** The day typed by hand (ISODate) or ''. */
  hand: ISODate | '';
  why: string;
}

/** The draft of a card. */
export const serveDraft = (p: Person): ServeDraft => ({
  enlist: p.enlist && ISO.test(p.enlist) ? p.enlist : '',
  serve: serveMonths(p),
  hand: p.dischargeFix?.on ?? '',
  why: p.dischargeFix?.why ?? '',
});

/** The card a draft makes (the empty fields are taken out), or the Greek reason it is not ready. */
export function servePerson(p: Person, d: ServeDraft): { ok: true; person: Person } | { ok: false; error: string } {
  if (d.enlist && !ISO.test(d.enlist)) return { ok: false, error: 'Η ημερομηνία κατάταξης δεν είναι σωστή' };
  if (d.hand && !ISO.test(d.hand)) return { ok: false, error: 'Η μέρα απόλυσης δεν είναι σωστή' };
  if (d.hand && !d.why.trim()) return { ok: false, error: 'Γράψε γιατί βάζεις τη μέρα απόλυσης με το χέρι' };
  const q: Person = { ...p };
  if (d.enlist) q.enlist = d.enlist;
  else delete q.enlist;
  if (d.serve === 12) delete q.serve;
  else q.serve = d.serve;
  const days = p.dischargeFix?.days;
  const fix = {
    ...(d.hand ? { on: d.hand } : {}),
    ...(days ? { days } : {}),
    ...(d.hand || days ? { why: d.why.trim() || p.dischargeFix?.why || '' } : {}),
  };
  if (fix.why === '') delete (fix as { why?: string }).why;
  if (Object.keys(fix).length) q.dischargeFix = fix;
  else delete q.dischargeFix;
  return { ok: true, person: q };
}
