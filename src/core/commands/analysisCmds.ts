// The shapes of the analysis commands, part of the `Command` union in types.ts.
//
// Purpose: `AnalysisCmd` = `saveAnalysis`, `deleteAnalysis`, `renameAnalysis`, `copyAnalysis` (kept analyses of
//   «Αναλύσεις», kv «analyses») and `saveDef`, `deleteDef`, `moveDef` (L25.10: measures and tiles, kv «anaDefs»), kept apart so types.ts stays under 400 lines.
// Does NOT: contain logic or runtime code; the handler is handlers/analyses.ts.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: new and additive; the union and the other `t` values are unchanged.
// Covering test: test/analytics-saved.test.ts.
import type { AnaDef, TileDef } from '../analytics/defs';
import type { SavedAnalysis } from '../analytics/types';

/** Save (add, or replace the one with the same id), delete, rename, or copy another office's analysis as own. */
export type AnalysisCmd =
  | { t: 'saveAnalysis'; a: SavedAnalysis }
  | { t: 'deleteAnalysis'; id: string }
  | { t: 'renameAnalysis'; id: string; name: string; share?: SavedAnalysis['share'] }
  // L3.9: `desk` = the desk that makes the copy (missing = 'main'). `takeSharedAnalyses` = the analyses an office above shares
  // (main only, from its answer): replaces every entry that came from that office; never masked by the desk guard.
  | { t: 'copyAnalysis'; from: SavedAnalysis; name: string; desk?: string }
  | { t: 'takeSharedAnalyses'; from: { office: string; name: string }; list: SavedAnalysis[] }
  // L25.10: own measures and tiles. `moveDef` moves a tile one place up or down among the tiles (`order`).
  | { t: 'saveDef'; def: AnaDef }
  | { t: 'deleteDef'; id: string }
  | { t: 'moveDef'; id: string; dir: 'up' | 'down' }
  // L25.12: the followed measures of «Τα μεγέθη μου» as ONE change: `tiles` is the WHOLE new list of tiles with `big`
  // (in order); `note` is the Greek line of the history («Παρακολούθηση: Διαθέσιμοι»).
  | { t: 'setFollow'; tiles: TileDef[]; note: string }
  // L25.12b: the small tiles of the row above the cards as ONE change: `tiles` is the WHOLE new row (no `big`, in order).
  | { t: 'setTile'; tiles: TileDef[]; note: string };
