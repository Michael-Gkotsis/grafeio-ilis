// Does the own office of a higher office have people of its own?
//
// Purpose: `ownCounts`.
// Does NOT: count anybody (core/duty/hkaiCount.ts) or join states (merge.ts).
// Owner layer: core/org (no fs, no Electron, no React).
// Why: the totals of «Όλη η Μονάδα» take the own office in only when it has something to add, so an office with no people
//   of its own sees the totals it saw before.
// Covering tests: test/levels-joined-state.test.ts, test/levels-own-line.test.ts.
import type { AppState } from '../model/state';

/** True with an active soldier, an active cadre member, or a number over 0 in `settings.cadre`. */
export const ownCounts = (s: AppState): boolean =>
  s.people.some((p) => p.active) ||
  (s.cadreList ?? []).some((c) => c.active) ||
  Object.values(s.settings.cadre).some((n) => n > 0);
