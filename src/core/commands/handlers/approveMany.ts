// Handler: «Έγκριση επιλεγμένων» of the «Αιτήσεις» (PR 2.6, P-106 a).
//
// Purpose: `handleApproveMany` (the command `approveMany`): approves many requests in ONE command = ONE undo. Each one
//   is the command `decideRequest` with `ok: true` (a leave request becomes a leave with the same checks).
// Does NOT: ask the user (the screen shows the duties and the overlaps before it) or write anything of its own: the
//   state, the text and the files are the ones of the single decisions put together.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: six soldiers with the same leave days took the same approval six times, with six undos.
// A request that cannot be approved now (already answered, its man is gone) is left out and named in the text («Δεν έγιναν: …»); when
// none can be approved the command fails and nothing changes.
// Covering test: test/pr26-requests-many.test.ts.
import { shortName } from '../../model/person';
import type { AppState } from '../../model/state';
import type { CommandOf, Ctx, Result } from '../types';
import { run } from '../run';

/**
 * Handler of the command `approveMany`. `top`: the new leaves show in the grids where they overlap another leave.
 * @see test/pr26-requests-many.test.ts
 */
export function handleApproveMany(s: AppState, c: CommandOf<'approveMany'>, ctx: Ctx): Result {
  if (!c.ids.length) throw new Error('Διάλεξε αιτήσεις');
  const ids = [...new Set(c.ids)];
  const left: string[] = [];
  const files = new Set<string>();
  let state = s;
  let done = 0;
  let firstError = '';
  for (const id of ids) {
    try {
      const free = c.free?.[id];
      const r = run(state, { t: 'decideRequest', id, ok: true, ...(c.top ? { top: true } : {}), ...(c.fromTime ? { fromTime: c.fromTime } : {}), ...(free ? { free } : {}) }, ctx);
      state = r.state;
      for (const f of r.files) files.add(f);
      done++;
    } catch (e) {
      const req = state.requests.find((x) => x.id === id);
      const who = req ? state.people.find((p) => p.id === req.pid) : undefined;
      left.push(who ? shortName(who) : id);
      firstError ||= e instanceof Error ? e.message : String(e);
    }
  }
  if (!done) throw new Error(firstError || 'Δεν εγκρίθηκε καμία αίτηση');
  return {
    state,
    text:
      (done === 1 ? 'Εγκρίθηκε 1 αίτηση' : 'Εγκρίθηκαν ' + done + ' αιτήσεις') +
      (left.length ? '. Δεν έγιναν: ' + left.join(', ') : ''),
    files: [...files],
  };
}
