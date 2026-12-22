// The part of the IPC contract of the page «Αναλύσεις»: one table, the list behind one number and the own saved views.
//
// Purpose: `TableviewApi` (part of `Api`, through `OrgApi`).
// Does NOT: run anything (main/features/tableview does) or hold the engine (core/tableview).
// Owner layer: shared/ipc (architecture).
// Why: the question runs on the worker thread; the answer is plain data with a Greek error when it fails.
// Covering test: test/tableview-ipc.test.ts, test/ipc-contract.test.ts.
import type { SavedView } from '../../core/tableview/savedView';
import type { TableDef, TableResult, When, WhoResult } from '../../core/tableview/types';
import type { ViewCmd } from '../../core/commands/viewCmds';
import type { AnalysisScope } from './analysis';

export interface TableviewApi {
  /**
   * The table of `def` over `scope` at the moment `when` (the app clock of the screen). Only reads, so the read-only
   * guard lets it pass.
   */
  tableRun(scope: AnalysisScope, def: TableDef, when: When): Promise<TableResult>;
  /** The list behind the number of row `row` and column `col` of that table. Only reads. */
  tableWho(scope: AnalysisScope, def: TableDef, row: string, col: string, when: When): Promise<WhoResult>;
  /**
   * A command on the OWN saved views while the data of another office is shown (the read-only guard blocks `run`, and lets
   * this pass: main takes only the four view commands). Answers with the own views after it.
   */
  viewCmd(cmd: ViewCmd): Promise<{ ok: true; text: string; views: SavedView[] } | { ok: false; error: string }>;
}
