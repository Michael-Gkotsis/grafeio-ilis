// Kept analyses that go down to the offices below and come up from the office above (L3.9).
//
// Purpose: `analysesDown` (what this office writes in every answer: its 'down' analyses), `takeAnalysesFor` (the company puts the
//   analyses of the office above into its state with the command `takeSharedAnalyses`) and `heldFrom` (what it keeps from there).
// Does NOT: write files (receipts.ts), judge desks (the command is never masked: the higher office wins) or send a message to
//   the window (it tells it with `push`).
// Owner layer: main (architecture), `features/org`.
// Covering test: test/levels-share-analyses.test.ts.
import { downList, NO_NEW_SHARED, sharedOf } from '../../../core/analytics/share';
import type { SavedAnalysis } from '../../../core/analytics/types';
import type { Command } from '../../../shared/commands';
import { store } from '../../app/state';
import { runCmd } from '../commands';
import { push } from './deskApply';

/** The analyses this office shares with the offices below: the field of every answer it writes (an empty list says «unshare»). */
export const analysesDown = (): SavedAnalysis[] => downList(store.state.analyses);

/** What this office keeps from the office `office`. */
export const heldFrom = (office: string): readonly SavedAnalysis[] => sharedOf(store.state.analyses ?? [], office);

/** `AnswerEnv.analyses` of the app: runs `takeSharedAnalyses`; «nothing new» is quiet. */
export function takeAnalysesFor(
  from: { office: string; name: string },
  list: SavedAnalysis[],
): { ok: true } | { ok: false; error: string } {
  const r = runCmd({ t: 'takeSharedAnalyses', from, list } as Command);
  if (!r.ok) return r.error === NO_NEW_SHARED ? { ok: true } : r;
  push();
  return { ok: true };
}
