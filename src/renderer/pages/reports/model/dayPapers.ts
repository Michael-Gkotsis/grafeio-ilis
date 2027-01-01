// Έντυπα › «Τα χαρτιά της μέρας»: one row for each paper of the day, with its state in words, and the banner above them.
// Purpose: `dayPapers` (the rows: ΦΡΟΥΡΑ of tomorrow, ΗΚΑΙ of today, Ημερήσια Διαταγή of tomorrow, Εξοδούχοι of today and
//   the user's own daily forms), `dayBanner` (how many want something) and `DayPaper`.
// Does NOT: make a file, open a screen (the row carries `go` and the screen calls `nav.go`) or draw anything. The checks
//   are the ones of the export (`preflight`) and of the «Τα χαρτιά της μέρας» dialog (`repCheck`): no new rule here.
// Owner layer: renderer/pages/reports. Why: the old row of five buttons said nothing about the state of a paper
//   (Έντυπα redesign, plan section 5, UX v2 rule R3: the screen says what is next).
// Covering test: test/reports-list-view.test.ts.
import { paperNow, paperState, type PaperRec, type PaperState as MadeState } from '../../../../core/forms/paperState';
import type { ExportKind } from '../../../../shared/api';
import { dayWord, dm, type ISODate } from '../../../../shared/dates';
import type { AppState } from '../../../../shared/domain';
import { hdDefaultDay, hdDocOf, hdGaps } from '../../../../shared/hd';
import { preflight, type Check } from '../../../../shared/preflight';
import type { Report } from '../../../../shared/reports';
import { postsOn } from '../../../../shared/rules';
import { HK, weekOfficer } from '../../../../shared/unit';
import { isShown } from '../../../shared/lib/shown';
import { dayItems, repCheck } from '../../../features/day-forms';

/** The state of a paper: ready, wants something from the user, or cannot come out. */
export type PaperTone = 'ok' | 'warn' | 'bad';

/** One row of the tab. A paper of the app has `go` (the screen that makes it); an own form has `rep`. */
export interface DayPaper {
  key: string;
  /** «ΦΡΟΥΡΑ, για αύριο 06/12». */
  title: string;
  /** Where it comes out from. */
  say: string;
  tone: PaperTone;
  /** «Έτοιμο», «2 κενές θέσεις», «Λείπει: Δ/Ν». */
  badge: string;
  /** The sentence of the banner while the paper is not ready. */
  want?: string;
  btn: string;
  go?: [view: string, params: Record<string, unknown>];
  rep?: Report;
  /** The same state every screen shows: «Δεν βγήκε», «Βγήκε 07:35», «Τυπώθηκε 07:35», «Άλλαξε μετά την εκτύπωση». */
  paper?: MadeState;
  /** The made file, for «Τύπωσε ξανά» (only when the paper was made). */
  file?: string;
}

interface PaperState {
  tone: PaperTone;
  badge: string;
}

const READY: PaperState = { tone: 'ok', badge: 'Έτοιμο' };

/** The state the checks of an export give: ✕ = cannot come out, a ⚠ the user must see, else ready. */
function checkState(checks: Check[]): PaperState {
  if (checks.some((c) => c.level === 'err')) return { tone: 'bad', badge: 'Δεν μπορεί να βγει' };
  const must = checks.filter((c) => !c.info).length;
  return must ? { tone: 'warn', badge: 'Δες ' + must + (must === 1 ? ' σημείο' : ' σημεία') } : READY;
}

/** ΦΡΟΥΡΑ: the empty seats are said first, they are the next job; else the state of the checks. */
function frouraState(state: AppState, date: ISODate, checks: Check[]): PaperState {
  const base = checkState(checks);
  if (base.tone === 'bad') return base;
  const seats = postsOn(state.settings, date);
  const taken = state.guards[date] || {};
  const empty = seats.filter((x) => !taken[x.k]).length;
  if (seats.length && empty === seats.length) return { tone: 'warn', badge: 'Καμία υπηρεσία ακόμα' };
  if (empty) return { tone: 'warn', badge: empty === 1 ? '1 κενή θέση' : empty + ' κενές θέσεις' };
  return base;
}

/** Ημερήσια Διαταγή: the fields the user writes and are empty. */
function hdState(state: AppState, date: ISODate): PaperState {
  const gaps = hdGaps(hdDocOf(state, date), weekOfficer(state.settings));
  if (!gaps.length) return READY;
  return { tone: 'warn', badge: gaps.length === 1 ? 'Λείπει: ' + gaps[0] : 'Λείπουν ' + gaps.length + ' πεδία' };
}

const lowerFirst = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
const forDay = (d: ISODate, today: ISODate) => ', για ' + dayWord(d, today) + ' ' + dm(d);
const wantOf = (name: string, st: PaperState) =>
  st.tone === 'ok' ? undefined : name + ': ' + lowerFirst(st.badge) + '.';

// the papers of the app: the screen that makes each one, and the words of its button
const APP: Record<string, { say: string; btn: () => string; view: string; param: string }> = {
  froura: {
    say: 'Βγαίνει από την οθόνη «Υπηρεσίες».',
    btn: () => 'Άνοιξε τις Υπηρεσίες',
    view: 'guard',
    param: 'guardDate',
  },
  hkai: { say: 'Βγαίνει από τη δική της οθόνη.', btn: () => 'Άνοιξε την ' + HK(), view: 'hkai', param: 'hkaiDate' },
  outs: {
    say: 'Βγαίνει από την οθόνη «Εξοδούχοι».',
    btn: () => 'Άνοιξε τους Εξοδούχους',
    view: 'outs',
    param: 'outDate',
  },
};

/**
 * The rows of the tab, in the order the day needs them. `today` and `tomorrow` are ISODates (local time).
 * @decision Michael 5/12 (Έντυπα redesign, picture 19): each paper says its state and has the button of its screen.
 */
export function dayPapers(
  state: AppState,
  today: ISODate,
  tomorrow: ISODate,
  made: (PaperRec & { file?: string })[] = [],
  others: PaperRec[] = [],
): DayPaper[] {
  const rows: DayPaper[] = dayItems(state, today, tomorrow)
    .filter((it) => it.kind !== 'hd') // its own row comes below, with the `go` of its screen
    .map((it) => {
    if (it.rep) {
      const st = checkState(repCheck(state, it.rep, it.date));
      return {
        key: 'rep:' + it.rep.id,
        title: it.name,
        say: 'Δικό σου έντυπο. Το έβαλες εσύ στα χαρτιά της μέρας.',
        ...st,
        want: wantOf(it.name, st),
        btn: 'Βγάλε',
        rep: it.rep,
      };
    }
    const checks = preflight(it.kind as ExportKind, state, it.date);
    const st = it.kind === 'froura' ? frouraState(state, it.date, checks) : checkState(checks);
    const app = APP[it.kind];
    const rec: (PaperRec & { file?: string }) | undefined = paperNow(made, others, it.kind as ExportKind, it.date);
    return {
      paper: paperState(rec, today),
      ...(rec?.file ? { file: rec.file } : {}),
      key: it.kind,
      title: it.name + forDay(it.date, today),
      say: app.say,
      ...st,
      want: wantOf(it.name, st),
      btn: app.btn(),
      go: [app.view, { [app.param]: it.date }],
    };
  });
  if (!isShown(state.settings, 'hd')) return rows;
  const hdDay = hdDefaultDay(today);
  const hd = hdState(state, hdDay);
  const hdRow: DayPaper = {
    key: 'hd',
    title: 'Ημερήσια Διαταγή' + forDay(hdDay, today),
    say: 'Βγαίνει από την οθόνη «Ημερήσια Διαταγή».',
    ...hd,
    want: wantOf('Ημερήσια Διαταγή', hd),
    btn: 'Άνοιξε την Ημερήσια Διαταγή',
    go: ['hd', { hdDate: hdDay }],
  };
  // the order of the old row of buttons: ΦΡΟΥΡΑ, ΗΚΑΙ, Ημερήσια Διαταγή, Εξοδούχοι, then the own forms
  const at = rows.findIndex((x) => x.key === 'hkai') + 1;
  return [...rows.slice(0, at), hdRow, ...rows.slice(at)];
}

/** The banner above the rows: how many papers want something, and what (up to three sentences). */
export function dayBanner(rows: DayPaper[]): { tone: 'ok' | 'warn'; title: string; sub: string; btn: string } {
  const wants = rows.flatMap((x) => (x.want ? [x.want] : []));
  const all = rows.length;
  if (all === 1 && !wants.length)
    return { tone: 'ok', title: 'Το χαρτί της μέρας είναι έτοιμο.', sub: 'Το βγάζεις από εδώ.', btn: 'Βγάλ’ το…' };
  if (!wants.length)
    return {
      tone: 'ok',
      title: 'Και τα ' + all + ' χαρτιά της μέρας είναι έτοιμα.',
      sub: 'Τα βγάζεις όλα μαζί, ή το καθένα από την οθόνη του.',
      btn: 'Βγάλε τα όλα μαζί…',
    };
  return {
    tone: 'warn',
    title:
      wants.length +
      ' από τα ' +
      all +
      ' χαρτιά της μέρας ' +
      (wants.length === 1 ? 'θέλει' : 'θέλουν') +
      ' κάτι από εσένα.',
    sub: wants.slice(0, 3).join(' ') + (wants.length > 3 ? ' Και ' + (wants.length - 3) + ' ακόμα.' : ''),
    btn: 'Βγάλε όσα είναι έτοιμα…',
  };
}
