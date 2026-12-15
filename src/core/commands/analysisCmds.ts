// The shapes of the four analysis commands, part of the `Command` union in types.ts.
//
// Purpose: `AnalysisCmd` = `saveAnalysis`, `deleteAnalysis`, `renameAnalysis`, `copyAnalysis` (kept analyses of
//   «Αναλύσεις», kv «analyses»), kept apart so types.ts stays under 400 lines.
// Does NOT: contain logic or runtime code; the handler is handlers/analyses.ts.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: new and additive; the union and the other `t` values are unchanged.
// Covering test: test/analytics-saved.test.ts.
import type { SavedAnalysis } from '../analytics/types';

/** Save (add, or replace the one with the same id), delete, rename, or copy another office's analysis as own. */
export type AnalysisCmd =
  | { t: 'saveAnalysis'; a: SavedAnalysis }
  | { t: 'deleteAnalysis'; id: string }
  | { t: 'renameAnalysis'; id: string; name: string }
  | { t: 'copyAnalysis'; from: SavedAnalysis; name: string };
