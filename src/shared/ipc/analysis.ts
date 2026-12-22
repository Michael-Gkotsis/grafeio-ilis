// The «Αναλύσεις» part of the IPC contract: the Excel file of a table, and the scope a table is asked for.
//
// Purpose: `AnalysisScope`, `AnalysisSheet` and `AnalysisApi` (part of `Api`).
// Does NOT: run anything (main/features/analysis does) or ask a table (tableview.ts).
// Owner layer: shared/ipc (architecture).
// Why: the table page sends its own texts to be written to Excel; the scope type is shared with its two questions.
// Covering test: test/excel-analysis.test.ts, test/ipc-contract.test.ts.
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
  /** Lines under the title row that a reader needs (the filters, the moment of the data). */
  notes?: string[];
  /** Excel number formats, one per cell of `rows` ('' = general); `totalFormats` the same for `total`. */
  formats?: string[][];
  totalFormats?: string[];
  /** The sheet «ΤΙ ΣΗΜΑΙΝΕΙ» after the tables: one row of ΣΤΗΛΗ, ΤΙ ΣΗΜΑΙΝΕΙ, ΠΩΣ ΜΕΤΡΙΕΤΑΙ, ΔΕΝ ΜΕΤΡΑ each. */
  meanings?: string[][];
}

export interface AnalysisApi {
  /**
   * «Αποθήκευση σε Excel» of a table: a NEW file, one sheet per part, written from the tables the screen sends
   * and opened when written. Writes no data of any office, so the read-only guard lets it pass.
   * With `print`, the file goes to a temp folder, opens in the print window of the app and is removed when it closes.
   */
  exportAnalysis(title: string, parts: AnalysisSheet[], date: ISODate, print?: boolean): Promise<{ ok: true; file: string; warnings: string[] } | (Fail & { locked?: boolean })>;
}
