// ΗΚΑΙ, back page: who is Λ/Υ and Δ/Υ on the day («Όργανα υπηρεσίας»).
//
// Purpose: `hkOrganLists`, and `hkOrgans` (the first man of each).
// Does NOT: write a line or a cell (hkaiText.ts, the writers of main do).
// Owner layer: core/hkai (no fs, no Electron, no React); imports core/duty, core/people and core/model.
// Why: moved out of hkaiText.ts so that file stays under 400 lines; hkaiText.ts re-exports it.
// Covering test: test/hkai-auto.test.ts, test/ly-dy-papers.test.ts.
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { dutyBlock } from '../duty/leaveHours';
import { personMap } from '../duty/indexes';
import { postBy, postsOn } from '../duty/posts';
import { fixedOnDay } from '../duty/fixedWeekend';
import { lyKeys, type LyKey } from '../duty/lySeats';
import { blockOn, blocksOf, lyOff } from '../model/settingsAccess';
import { live } from '../people/kinds';
import { soldierOn } from '../people/strengthDay';

/** The permanent person of the seat `key` on the day, when he can serve it. */
function permanentOn(s: AppState, d: ISODate, key: string): number | undefined {
  const f = s.settings.fixed?.[key];
  const man = f ? personMap(s.people).get(f) : undefined;
  if (!f || !man || !fixedOnDay(s, d, key) || !soldierOn(s, man, d)) return undefined;
  return dutyBlock(live(s), d, f, postBy(s, key), s.settings.lists) ? undefined : f;
}

/** True when the seat `key` is a seat of the day: the first seat also counts in a set that has no such service. */
function seatToday(s: AppState, d: ISODate, key: string, first: boolean): boolean {
  if (!first) return postsOn(s.settings, d).some((x) => x.k === key);
  return !(blocksOf(s.settings) || []).some((b) => !blockOn(b, d) && b.posts.some((p) => p.k === key));
}

/**
 * Όργανα υπηρεσίας › Λ/Υ and Δ/Υ: whoever is on a seat of the service on the day (by hand or from the auto-fill), one man
 * once. An empty seat takes its permanent person, when in force and not held by a status.
 * @decision Michael 17/10: the permanent Λ/Υ or Δ/Υ fills an empty post.
 */
export function hkOrganLists(s: AppState, d: ISODate): Record<LyKey, number[]> {
  const g = s.guards[d] || {};
  const of = (k: LyKey): number[] => {
    // Λ/Υ or Δ/Υ inactive or deleted (Michael, 1/12): the line stays empty and the permanent one is not written;
    // whoever was already written on a past day stays
    const off = lyOff(s.settings, k, undefined, d);
    const ids = lyKeys(s.settings, k).map(
      (key) => g[key] ?? (!off && seatToday(s, d, key, key === k) ? permanentOn(s, d, key) : undefined),
    );
    return [...new Set(ids.flatMap((id) => (id != null ? [id] : [])))];
  };
  return { ly: of('ly'), dy: of('dy') };
}

/** The first man of each line of `hkOrganLists`; a line with nobody has no key. */
export function hkOrgans(s: AppState, d: ISODate): Partial<Record<LyKey, number>> {
  const { ly, dy } = hkOrganLists(s, d);
  return { ...(ly.length ? { ly: ly[0] } : {}), ...(dy.length ? { dy: dy[0] } : {}) };
}
