// ΗΚΑΙ, back page: who is Λ/Υ and Δ/Υ on the day («Όργανα υπηρεσίας»).
//
// Purpose: `hkOrgans`.
// Does NOT: write a line or a cell (hkaiText.ts, the writers of main do).
// Owner layer: core/hkai (no fs, no Electron, no React); imports core/duty, core/people and core/model.
// Why: moved out of hkaiText.ts so that file stays under 400 lines; hkaiText.ts re-exports it.
// Covering test: test/hkai-auto.test.ts.
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { dutyBlock } from '../duty/leaveHours';
import { personMap } from '../duty/indexes';
import { postBy } from '../duty/posts';
import { fixedOnDay } from '../duty/fixedWeekend';
import { lyOff } from '../model/settingsAccess';
import { live } from '../people/kinds';
import { soldierOn } from '../people/strengthDay';

/**
 * Όργανα υπηρεσίας › Λ/Υ and Δ/Υ: whoever is in the post on the day (by hand or from the auto-fill). If the post is
 * empty, the permanent Λ/Υ or Δ/Υ, when in force and not held by a status.
 * @decision Michael 17/10: the permanent Λ/Υ or Δ/Υ fills an empty post.
 */
export function hkOrgans(s: AppState, d: ISODate): { ly?: number; dy?: number } {
  const g = s.guards[d] || {};
  const pm = personMap(s.people);
  const out: { ly?: number; dy?: number } = {};
  for (const k of ['ly', 'dy'] as const) {
    // Λ/Υ or Δ/Υ inactive or deleted (Michael, 1/12): the line stays empty and the permanent one is not written;
    // whoever was already written on a past day stays
    if (lyOff(s.settings, k)) {
      if (g[k] != null) out[k] = g[k];
      continue;
    }
    const f = s.settings.fixed?.[k];
    const post = postBy(s, k);
    const id =
      g[k] ??
      (f && fixedOnDay(s, d, k) && pm.get(f) && soldierOn(s, pm.get(f)!, d) && !dutyBlock(live(s), d, f, post, s.settings.lists)
        ? f
        : undefined);
    if (id != null) out[k] = id;
  }
  return out;
}
