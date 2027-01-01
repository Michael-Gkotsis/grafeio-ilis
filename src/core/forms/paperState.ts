// The state of one paper of a day: «Δεν βγήκε», «Βγήκε 07:35», «Τυπώθηκε 07:35», «Άλλαξε μετά την εκτύπωση».
//
// Purpose: `paperState` turns what main remembers about a made file (when it was written, when it was printed, whether
//   its content changed after the print) into ONE state with its words; `paperOf` finds the made file of a day.
//   The duty screen, the ΗΚΑΙ screen, «Σήμερα» and «Έντυπα» all read it, so they never disagree (PR 2.8).
// Does NOT: write, print or read a file, or know React. It never compares bytes: main sets `changed`.
// Owner layer: core (pure). Why: P-076 P-097 P-125 P-147: a duty changed after the paper was printed and no screen said
//   so; «Υπηρεσίες αύριο · Έγινε» came from a paper of another kind.
// Covering test: test/pr28-paper-state.test.ts.
import { dm, pskDays, type ISODate } from '../lib/dates';
import type { ExportKind } from '../model/exportKind';

/** What main remembers about a made file (the fields of `FormOut` that this rule reads). */
export interface PaperRec {
  kind?: ExportKind;
  /** First day the file covers (ISODate). */
  date: string;
  /** «HH:MM» the file was written. */
  at: string;
  /** ISODate the file was written (a record from an older version has none). */
  madeDay?: string;
  /** «HH:MM» of the last print of this file. */
  printedAt?: string;
  /** ISODate of the last print. */
  printedDay?: string;
  /** True when the content of the file changed after that print. */
  changed?: boolean;
  /** Duty papers only: how many seats differ from the printed ones (`seatsChangedCount`); missing = not known. */
  seatsChanged?: number;
  /** The desk that made or printed it, when it is not this PC (core/forms/paperLog.ts). */
  by?: string;
}

/** The four states, in the order a paper goes through them. */
export type PaperMark = 'none' | 'made' | 'printed' | 'changed';

/** The state with its words; `again` = the button «Τύπωσε ξανά» is offered. */
export interface PaperState {
  mark: PaperMark;
  /** «Δεν βγήκε», «Βγήκε 07:35», «Τυπώθηκε 07:35», «Άλλαξε μετά την εκτύπωση». */
  text: string;
  /** `ok` = nothing to do, `warn` = the paper on the desk is old, `muted` = not made. */
  tone: 'muted' | 'ok' | 'warn';
  again: boolean;
}

/** «07:35» for today, «15/12 07:35» for another day, so a stamp always names its day. */
export const stampText = (day: string | undefined, at: string, today: ISODate): string =>
  day && day !== today ? dm(day as ISODate) + ' ' + at : at;

/**
 * The state of a paper.
 * @param rec - the made file, or nothing when it was never made
 * @param today - ISODate of today (a stamp of another day shows its date)
 */
export function paperState(rec: PaperRec | undefined, today: ISODate): PaperState {
  if (!rec) return { mark: 'none', text: 'Δεν βγήκε', tone: 'muted', again: false };
  const by = rec.by ? ' · ' + rec.by : '';
  if (rec.printedAt && rec.changed)
    return { mark: 'changed', text: 'Άλλαξε μετά την εκτύπωση' + by, tone: 'warn', again: !rec.by };
  if (rec.printedAt)
    return {
      mark: 'printed',
      text: 'Τυπώθηκε ' + stampText(rec.printedDay, rec.printedAt, today) + by,
      tone: 'ok',
      again: false,
    };
  return { mark: 'made', text: 'Βγήκε ' + stampText(rec.madeDay, rec.at, today) + by, tone: 'ok', again: false };
}

/** The kinds whose file covers a day of the given kind: a ΠΣΚ file covers its three days. */
const covers = (rec: PaperRec, kind: ExportKind, date: ISODate): boolean => {
  const k = rec.kind;
  if (!k) return false;
  const psk = (kind === 'froura' && k === 'frouraPsk') || (kind === 'outs' && k === 'outsPsk');
  if (k === kind) return rec.date === date;
  return psk && pskDays(rec.date as ISODate).includes(date);
};

/**
 * The made file of one kind for one day: `froura` finds the duty paper of that day (or the ΠΣΚ paper that covers it),
 * never the month paper or another kind (P-125, P-147). When two files cover the day the newest one wins.
 */
export function paperOf<T extends PaperRec>(recs: T[], kind: ExportKind, date: ISODate): T | undefined {
  return recs.filter((r) => covers(r, kind, date)).pop();
}

/**
 * The paper of a day for an office with desks: this PC's own file, else the record of another desk. An own file that was
 * never printed gives way to the print of another desk: the printed paper is the one in use.
 */
export function paperNow<T extends PaperRec>(own: T[], others: PaperRec[], kind: ExportKind, date: ISODate): T | PaperRec | undefined {
  const mine = paperOf(own, kind, date);
  const other = mine?.printedAt ? undefined : paperOf(others, kind, date);
  return mine && !other?.printedAt ? mine : other;
}

/** The words of «Σήμερα» when a printed paper changed: «Το χαρτί της ΦΡΟΥΡΑΣ που τύπωσες 07:35 άλλαξε». */
export const changedLine = (name: string, rec: PaperRec, today: ISODate): string =>
  'Το χαρτί της ' +
  name +
  ' που τύπωσες ' +
  stampText(rec.printedDay, rec.printedAt || rec.at, today) +
  ' άλλαξε' +
  seatsWord(rec.seatsChanged);

/** « (1 θέση)» / « (2 θέσεις)»; nothing when the count is missing or 0 (a name changed, not a seat). */
const seatsWord = (n: number | undefined): string => (n && n >= 1 ? ' (' + n + (n === 1 ? ' θέση)' : ' θέσεις)') : '');
