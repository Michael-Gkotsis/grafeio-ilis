// The «Αναλύσεις» part of the IPC contract: one question, answered on the worker thread.
//
// Purpose: `AnalysisScope` and `AnalysisApi` (part of `Api`).
// Does NOT: run anything (main/features/analysis does) or hold the engine (core/analytics).
// Owner layer: shared/ipc (architecture).
// Why: the Atom PC is 6-10 times slower than a development PC, so a question never runs in the window thread. The
//   answer is the plain `Result` of `runQuery`: `{ ok: true, ...table } | { ok: false, error }` with a Greek error.
// Covering test: test/analysis-ipc.test.ts, test/ipc-contract.test.ts.
import type { Finding, StateRule } from '../../core/analytics/findingTypes';
import type { RuleSet } from '../../core/analytics/ruleDefs';
import type { Query, Result } from '../../core/analytics/types';
import type { ISODate } from '../dates';
import type { Fail } from './results';

/** `'own'` = this office, `'ALL'` = «Όλη η Μονάδα» (the joined copies), else the id of an office below. */
export type AnalysisScope = 'own' | 'ALL' | (string & {});

/** One sheet of «Αποθήκευση σε Excel»: the table the screen shows, and the PNG (base64, no prefix) of its chart when there is one. */
export interface AnalysisSheet {
  title: string;
  heads: string[];
  rows: (string | number)[][];
  total?: (string | number)[];
  png?: string;
  /** The days of the numbers in words («01/10/2026 – 31/12/2026»), on the second row; missing = the day of the file. */
  span?: string;
  /** Excel number formats of the numbers, by column of the sheet (0 = the first); null = none. */
  colFormats?: (string | null)[];
  /** The same by row of `rows`, for a turned table. */
  rowFormats?: (string | null)[];
}

/** The answer of `analysisFindings`: the findings of one rule (none = nothing to say), or a Greek error. */
export type FindingsResult = { ok: true; findings: Finding[] } | { ok: false; error: string };

export interface AnalysisApi {
  /**
   * Answers `query` over the data of `scope`. An office below is read from its copy (never written); an office with no
   * copy answers `{ ok: false, error }`. Only reads, so the read-only guard lets it pass.
   */
  analysisRun(scope: AnalysisScope, query: Query): Promise<Result>;
  /**
   * L25.16, «Η εικόνα της Ίλης»: the findings of ONE state rule over the data of `scope` for the day `today`, with the
   * numbers in force `set`. «Όλη η Μονάδα» has no state of its own, so it answers no findings. Only reads.
   */
  analysisFindings(scope: AnalysisScope, rule: StateRule, set: RuleSet, today: ISODate): Promise<FindingsResult>;
  /**
   * «Αποθήκευση σε Excel» of a ready analysis: a NEW file, one sheet per part, written from the tables the screen sends
   * and opened when written. Writes no data of any office, so the read-only guard lets it pass.
   */
  exportAnalysis(title: string, parts: AnalysisSheet[], date: ISODate): Promise<{ ok: true; file: string; warnings: string[] } | (Fail & { locked?: boolean })>;
}
