// A command run on the unit state with the pools of the offices below laid over it (L4.2, Phase 4).
//
// Purpose: `runOnPools` runs `run` on `withBelow(prev, pools)` and gives back a result whose state holds only the unit's own
//   people, statuses, duty log and caps (`stripBelow`), so the duty commands can place a company soldier in a unit seat.
// Does NOT: write anything, know the desk guards, or change a command that is not a pure duty command.
// Owner layer: main (architecture), `features/commands`.
// Why: every non-duty command must behave exactly as today, so a command that touched people, statuses, the duty log or
//   caps on the overlay is run AGAIN on the plain state. With no pools `run` runs once on `prev` (a company = today's code).
// Covering test: test/levels-pool-main.test.ts.
import { stripBelow, withBelow, type PoolOffice } from '../../../core/org';
import type { AppState } from '../../../shared/domain';

/** What `run` gives back: at least the new state. */
interface WithState {
  state: AppState;
}

/** @see the file header. `run` must be a pure function of the state it gets (a fresh context is made at each call). */
export function runOnPools<R extends WithState>(
  prev: AppState,
  pools: readonly PoolOffice[],
  run: (s: AppState) => R,
): R {
  if (pools.length === 0) return run(prev);
  const over = withBelow(prev, pools);
  const r = run(over);
  if (r.state === over) return { ...r, state: prev };
  const own = stripBelow(prev, over, r.state);
  return own ? { ...r, state: own } : run(prev);
}
