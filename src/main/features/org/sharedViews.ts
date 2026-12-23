// Saved views of the table page that go down to the offices below and come up from the office above.
//
// Purpose: `viewsDown` (what this office writes in every answer: its 'down' views), `takeViewsFor` (the company puts the
//   views of the office above into its state with the command `takeSharedViews`) and `heldViews` (what it keeps from there).
// Does NOT: write files (receipts.ts), judge desks (the command is never masked: the higher office wins) or send a message to
//   the window (it tells it with `push`).
// Owner layer: main (architecture), `features/org`.
// Covering test: test/levels-share-views.test.ts.
import { NO_NEW_VIEWS, sharedOf } from '../../../core/org/viewsShared';
import { downList } from '../../../core/tableview/viewShare';
import type { Command } from '../../../shared/commands';
import type { SavedView } from '../../../core/tableview/savedView';
import { store } from '../../app/state';
import { runCmd } from '../commands';
import { push } from './deskApply';

/** The views this office shares with the offices below: the field of every answer it writes (an empty list says «unshare»). */
export const viewsDown = (): SavedView[] => downList(store.state.tableViews);

/** What this office keeps from the office `office`. */
export const heldViews = (office: string): readonly SavedView[] => sharedOf(store.state.tableViews ?? [], office);

/** `AnswerEnv.views` of the app: runs `takeSharedViews`; «nothing new» is quiet. */
export function takeViewsFor(
  from: { office: string; name: string },
  list: SavedView[],
): { ok: true } | { ok: false; error: string } {
  const r = runCmd({ t: 'takeSharedViews', from, list } as Command);
  if (!r.ok) return r.error === NO_NEW_VIEWS ? { ok: true } : r;
  push();
  return { ok: true };
}
