// The numbers of many offices on a form: what is asked, what comes back.
//
// Purpose: `OfficeQuestion` / `OfficeAsk` (one table to run on the offices), `OfficeAnswers` (plain data that main makes
//   and the worker gets), `OfficeSource` (how the pure code asks), `sourceOf` and `askKey`.
// Does NOT: read a copy or run a table (main/features/reports/officeAnswers.ts does).
// Owner layer: core/reports (pure). Why: `resolveForm` is pure and sync, the copies are read in main; so main first lists
//   the questions (officeAsks.ts), answers them, and the same code then finds each answer by its key.
// Covering test: test/rec-offices.test.ts.
import type { ChildOffice } from '../org/types';
import type { TableDef, TableResult, When } from '../tableview/types';

/** One table to run on the offices: `scope` as the office switch says it, `ids` = only these offices (missing = all). */
export interface OfficeQuestion {
  scope: 'ALL' | `sub:${string}`;
  ids?: string[];
  def: TableDef;
  when: When;
  /** The rows of a table of records: only offices whose rows can be read are asked. */
  rows?: true;
}
export interface OfficeAsk extends OfficeQuestion {
  key: string;
}
/** One office of the tree: `depth` 0 = the own office, 1 = right below. `why` = its rows cannot be read. */
export interface OfficeSeen {
  id: string;
  /** As the lists write it: «2η Διμοιρία (1ος Λόχος)». */
  name: string;
  /** The entry of the tree, for a sentence («Για τον 3ο Λόχο …»). */
  office: ChildOffice;
  depth: number;
  self?: true;
  /** The day of its newest data ('YYYY-MM-DD'). */
  at?: string;
  /** The time of that day ('HH:MM'). */
  time?: string;
  why?: 'noPack' | 'noApp';
}
export interface OfficeAnswers {
  /** In the order of the tree, the own office first. */
  offices: OfficeSeen[];
  /** By `askKey`. */
  by: Record<string, TableResult>;
  /** This computer is a desk that is not the main one: the copies are not here. */
  away?: true;
}
export interface OfficeSource {
  offices: OfficeSeen[];
  /** True while the questions are only listed: no answer is used. */
  recording?: true;
  away?: true;
  /** The answer, or null when nobody answered this question. */
  table: (q: OfficeQuestion) => TableResult | null;
}

/** The one line of a desk that is not the main one, on the paper and on the screen. */
export const DESK_LINE = 'Τα στοιχεία των γραφείων είναι στο κύριο γραφείο. Βγάλε το έντυπο από εκεί.';

/** The same question gives the same key: the day of the paper is in it, the moment of the press is not. */
export const askKey = (q: OfficeQuestion): string =>
  JSON.stringify([q.scope, q.ids ?? null, q.def, q.when.paper ?? q.when.today, !!q.rows]);

/** The source over the answers main made. */
export const sourceOf = (a: OfficeAnswers): OfficeSource => ({
  offices: a.offices,
  ...(a.away ? { away: true as const } : {}),
  table: (q) => a.by[askKey(q)] ?? null,
});
