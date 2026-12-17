// The unit's seats held by company soldiers: what the unit writes down in each answer, and what a company does with them (L4.4).
//
// Purpose: `extFor` (the field `ext` of the answer for one child, from the LIVE unit state and the index of the child in
//   `org.children`) and `takeExtFor` (the company: the command `takeExt`, quiet when nothing is new).
// Does NOT: write files (receipts.ts), decide when to answer (service.ts `extWaiting`), judge desks (the command is never masked:
//   the higher office wins) or send a message to the window (it tells it with `push`).
// Owner layer: main (architecture), `features/org`.
// Why: the unit never writes in a company's copy. The state read here is `store.state`, which never holds the pool overlay.
// Covering test: test/levels-ext-seats.test.ts.
import { NO_NEW_EXT, extToChild, extWindow, withSlots, type ExtPayload, type OrgFile } from '../../../core/org';
import type { Command } from '../../../shared/commands';
import { today } from '../../../shared/dates';
import { store } from '../../app/state';
import { runCmd } from '../commands';
import { push } from './deskApply';
import type { ExtOf } from './receipts';

/** The `ExtOf` of `org`: every seat of the unit held by a soldier of the child and of the offices below it, today's month back to 60 days ahead. Never for a unit with no name. */
export function extFor(org: OrgFile): ExtOf {
  return (childId) => {
    const { from, to } = extWindow(today());
    return extToChild(withSlots(org), store.state, childId, from, to); // L5.6: also the offices below the child, and the rows forwarded from above
  };
}

/** `AnswerEnv.ext` of the app: runs `takeExt`; «nothing new» is quiet. */
export function takeExtFor(
  from: { id: string; name: string },
  ext: ExtPayload,
): { ok: true; text?: string } | { ok: false; error: string } {
  const r = runCmd({ t: 'takeExt', from: from.id, fromName: from.name, ext } as Command);
  if (!r.ok) return r.error === NO_NEW_EXT ? { ok: true } : r;
  push();
  return { ok: true, text: r.text }; // L5.7: the take line says what came
}
