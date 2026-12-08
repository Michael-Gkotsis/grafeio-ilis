// Which kind of change asks for a refresh of the forms already made.
//
// Purpose: `formsChange` tells, for two states, whether the forms must be refreshed and whether the reason is only the
//   settings (a map, the phase, a restore of the settings...) or also data (duties, people, statuses...).
// Does NOT: schedule or write anything (schedule.ts, run.ts, exports/outs.ts) or read files.
// Owner layer: main (architecture), `features/autowrite`.
// Why: a paper of today was printed and signed; a change of the settings alone must not write it again by itself
//   (Michael, plan sim-fixes-r3 2a, answer Q2; P-200, P-191).
// Covering test: test/forms-settings-only.test.ts.
import type { AppState } from '../../../shared/domain';

// The forms use neither these keys nor «βγήκε στις…»: a change of only these never makes them again.
const NOT_IN_FORMS: ReadonlySet<keyof AppState> = new Set<keyof AppState>([
  'printed',
  'caps',
  'lastExpire',
  'notes',
  'imer',
  'hd',
  'dutyHand', // duties by hand count in the order only, never in a form (main #420)
]);

/**
 * What a change from `prev` to `next` means for the made forms.
 * @returns 'none' when the forms do not change; 'settings' when only `settings` (among the keys the forms use)
 *   changed; 'data' when any other key the forms use changed (with or without `settings`).
 */
export function formsChange(prev: AppState, next: AppState): 'none' | 'settings' | 'data' {
  const changed = (Object.keys(next) as (keyof AppState)[]).filter((k) => !NOT_IN_FORMS.has(k) && prev[k] !== next[k]);
  if (!changed.length) return 'none';
  return changed.every((k) => k === 'settings') ? 'settings' : 'data';
}
