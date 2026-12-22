// The shapes of the commands of the saved views, part of the `Command` union in types.ts.
//
// Purpose: `ViewCmd` = `saveView`, `renameView`, `deleteView`, `copyView` and `takeSharedViews`.
// Does NOT: contain logic or runtime code; the handler is handlers/tableViews.ts.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: new and additive; apart so types.ts stays under 400 lines.
// Covering test: test/tableview-views.test.ts.
import type { SavedView, ViewShare } from '../tableview/savedView';

export type ViewCmd =
  // add a view, or write over the own one with the same id
  | { t: 'saveView'; view: SavedView }
  | { t: 'renameView'; id: string; name: string; share?: ViewShare }
  | { t: 'deleteView'; id: string }
  // an own copy of any view of the list: share «Μόνο εγώ», not from above; `desk` = the desk that makes it
  | { t: 'copyView'; id: string; name: string; desk?: string }
  // the views the office above shares (main only, from its answer): replaces every view that came from that office
  | { t: 'takeSharedViews'; from: { office: string; name: string }; list: SavedView[] };

/** The commands the screen may send while the data of another office is shown (`window.api.viewCmd`). */
export const USER_VIEW_CMDS: readonly ViewCmd['t'][] = ['saveView', 'renameView', 'deleteView', 'copyView'];
