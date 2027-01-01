// The papers each desk made or printed (kv «paperLog»), so the other desks can say «Τυπώθηκε 07:35 · 1ο Γραφείο».
//
// Purpose: `readPaperLog` (never throws), `notePaper` (the list after a paper was made or printed; null = nothing new),
//   `otherPapers` (the records of the OTHER desks as `PaperRec`), `loggedMade` (`madeDays` with the log added).
// Does NOT: write the database (main/features/exports/paperLog.ts), know React, or compare files: a file of another desk is
//   not here, so «Άλλαξε» comes only from the seats of a duty paper.
// Owner layer: core (pure). Why: one record per desk, kind and day, and only the desk itself writes and prunes its records,
//   so two desks never change the same record.
// Covering test: test/paper-log.test.ts.
import { addDays, type ISODate } from '../lib/dates';
import type { Guards } from '../model/dutyRules';
import type { ExportKind } from '../model/exportKind';
import { noteMade, type MadeDays } from './madeDays';
import { seatsChangedCount, type PrintedSeats } from './paperSeats';
import type { PaperRec } from './paperState';

/** One desk's paper of one kind and day. `made` / `printed` are local 'YYYY-MM-DDTHH:MM'. */
export interface PaperLogRec {
  id: string;
  desk: string;
  kind: ExportKind;
  /** First day the file covers (ISODate). */
  day: string;
  made?: string;
  printed?: string;
  /** Hash of the content that was printed. */
  hash?: string;
  /** Duty papers: the seats as printed. */
  seats?: PrintedSeats;
}

/** The days a record is kept after its day. */
export const LOG_KEEP = 14;

const KINDS: readonly string[] = ['froura', 'frouraPsk', 'hkai', 'outs', 'outsPsk'];

/** True for a paper of a day (the kinds that are logged). */
export const isLogged = (kind: ExportKind): boolean => KINDS.includes(kind);

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v: unknown): v is string => typeof v === 'string' && !!v;

/** A stored list, junk dropped. */
export function readPaperLog(v: unknown): PaperLogRec[] {
  if (!Array.isArray(v)) return [];
  return v.filter(
    (x): x is PaperLogRec =>
      isObj(x) &&
      text(x.id) &&
      text(x.desk) &&
      text(x.day) &&
      text(x.kind) &&
      KINDS.includes(x.kind) &&
      (text(x.made) || text(x.printed)) &&
      (x.seats === undefined || isObj(x.seats)),
  );
}

/** What happened to a paper of this desk. */
export interface PaperEvent {
  desk: string;
  kind: ExportKind;
  day: string;
  at: string;
  /** Present = printed (else made). */
  print?: { hash?: string; seats?: PrintedSeats };
}

/**
 * The list after the event, with the old records of this desk dropped. Null when there is nothing new: a paper made again
 * says nothing (the first `made` stays), and so does the same print in the same minute.
 */
export function notePaper(list: readonly PaperLogRec[], e: PaperEvent, today: ISODate): PaperLogRec[] | null {
  if (!isLogged(e.kind)) return null;
  const id = `${e.desk}:${e.kind}:${e.day}`;
  const was = list.find((r) => r.id === id);
  const base = was ?? { id, desk: e.desk, kind: e.kind, day: e.day };
  const next: PaperLogRec = e.print ? { ...base, printed: e.at, ...e.print } : { ...base, made: base.made ?? e.at };
  if (was && JSON.stringify(was) === JSON.stringify(next)) return null;
  const from = addDays(today, -LOG_KEEP);
  const kept = list.filter((r) => r.id !== id && (r.desk !== e.desk || r.day >= from));
  return [...kept, next];
}

const hm = (at: string): string => at.slice(11, 16);

function asPaper(r: PaperLogRec, by: string, guards: Guards): PaperRec {
  const seats = r.printed ? seatsChangedCount(r.seats, guards) : undefined;
  const made = r.made ?? r.printed ?? '';
  return {
    kind: r.kind,
    date: r.day,
    at: hm(made),
    madeDay: made.slice(0, 10),
    ...(r.printed && { printedAt: hm(r.printed), printedDay: r.printed.slice(0, 10) }),
    // only what the seats say for sure: any other change is not known on this PC
    ...(seats && { changed: true, seatsChanged: seats }),
    by,
  };
}

/** A printed record after every made one, then by time: `paperOf` takes the last. */
const order = (r: PaperLogRec): string => (r.printed ? '1' + r.printed : '0' + r.made);

/** The papers of the other desks of `names` (id → name), each with its desk's name. */
export function otherPapers(
  list: readonly PaperLogRec[] | undefined,
  self: string,
  names: Record<string, string>,
  guards: Guards,
): PaperRec[] {
  return (list ?? [])
    .filter((r) => r.desk !== self && names[r.desk])
    .sort((a, b) => order(a).localeCompare(order(b)))
    .map((r) => asPaper(r, names[r.desk], guards));
}

/** `madeDays` of this PC with the days any desk made a ΗΚΑΙ or Εξοδούχοι paper for. */
export function loggedMade(own: MadeDays | undefined, list: readonly PaperLogRec[] | undefined): MadeDays | undefined {
  return (list ?? []).reduce((m, r) => noteMade(m, r.kind, r.day as ISODate) ?? m, own);
}
