// The shapes of «Λήξεις»: one row of the list and what it points at.
//
// Purpose: `EndRow` (one end, with the people, the words, the days of warning and the colour step), `EndWho`, `EndRef`.
// Does NOT: find the ends (ends.ts) or draw them.
// Owner layer: core/ends (no fs, no Electron, no React).
// Why: PE.1 (Michael 15/12): the page, the jobs and the card of «Σήμερα» read the same rows.
// Covering test: test/pe1-ends.test.ts.
import type { ISODate } from '../lib/dates';
import type { EndKind } from '../model/endDays';

/** A soldier (`cadre` false, `id` = his number) or a cadre member (`cadre` true, `id` = his id) of a row. */
export interface EndWho {
  id: number | string;
  cadre: boolean;
  /** «ΣΤΡ ΖΗΤΑ Ζ.»: the rank and the short name. */
  name: string;
  /** His room, soldiers only. */
  room: number | null;
}

/** The record an end comes from: the row buttons use it to open the right window. */
export type EndRef =
  | { t: 'status'; id: string }
  | { t: 'cadreAbs'; id: string }
  | { t: 'move'; pid: number; id: string }
  | { t: 'cadreOut'; cid: string }
  | { t: 'skip'; pid: number; id: string }
  | { t: 'measure'; cid: string; mid: string }
  /** The απαλλαγές a cadre member still has to take. */
  | { t: 'apal'; cid: string }
  /** The end of training of the running ΕΣΣΟ (PB.4a). */
  | { t: 'essoEnd' }
  /** The ΤΑΠ days a soldier still has to be given (G1). */
  | { t: 'tap'; pid: number }
  /** The exact discharge day of a soldier (G2). */
  | { t: 'discharge'; pid: number }
  /** The limit of an απόσπαση or διάθεση; `now` = the man is away today. */
  | { t: 'away'; pid: number; id: string; now: boolean }
  /** The limit of an absence. */
  | { t: 'absence'; pid: number }
  /** The day of an own date field `f` (the people are in the row). */
  | { t: 'own'; f: string };

/** One end: one day, one kind, one item, one or more people. */
export interface EndRow {
  /** Stable id of the row: day, kind, what. */
  key: string;
  /** The last day (ISODate); a late row keeps the day it ended. */
  day: ISODate;
  kind: EndKind;
  /** The item the days of warning are looked up by (the name of the leave kind, the move reason…); '' for a mixed row. */
  item: string;
  /** «Ιατρικό · ΕΥ»: the words of the «Τι» column. */
  what: string;
  /** For a group of ΕΣΣΟ: «ΕΣΣΟ 2025 Γ΄ · 4 στρατιώτες» instead of the names. */
  whoText?: string;
  who: EndWho[];
  refs: EndRef[];
  /** The days of warning of this row (the biggest of the group). */
  warnDays: number;
  /** Days from today to `day`; negative = it ended. */
  daysLeft: number;
  /** 0 = not in the warning yet, 1 = its first day … 5 = the last day, and every late row. */
  step: 0 | 1 | 2 | 3 | 4 | 5;
  /** It ended and wants an answer (a secondment with no return written). */
  late: boolean;
  /** `what` is the whole «Τι» text: the screen adds no kind word before it. */
  plain?: true;
  /** A total of several offices: the office the row belongs to (officeEnds.ts). */
  office?: { id: string; name: string };
}
