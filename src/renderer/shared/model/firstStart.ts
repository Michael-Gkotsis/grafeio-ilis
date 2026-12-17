// «Πρώτο άνοιγμα»: when the wizard opens by itself, and the context that lets a screen open it.
//
// Purpose: `firstStartDue` (the ONE rule: only a fresh office) and `FirstStartCtx` / `useFirstStart` (the function that
//   opens the wizard from «Ρυθμίσεις › Αρχή»).
// Does NOT: draw the wizard (features/first-start) or hold its dialog (app/FirstStartProvider.tsx does).
// Owner layer: renderer/shared/model. Why: the app layer must decide cheaply, without loading the wizard, and a page
//   must open it without importing a feature (same turn-around as `MapOpenCtx`).
// @decision Michael 15/12 (PB.1a): an office in use never sees the wizard by itself. Fresh = no soldiers, no cadre, the
//   card «Μονάδα και έντυπα» never saved, no `setupDone`, and the office level is the default company with no office
//   above or below and no desks (L3.1b: a desk invitation brings the unit's data, so the wizard never opens on a desk).
// Covering test: test/pb1-first-start.test.ts.
import { createContext, useContext } from 'react';
import { hasDesks, tierOf, type OrgFile } from '../../../core/org';
import type { AppState } from '../../../core/model/state';

/**
 * True when the wizard opens by itself at the start. `org` null (not read yet or unreadable) = never: the app then
 * looks as it always did.
 */
export function firstStartDue(
  state: Pick<AppState, 'people' | 'cadreList' | 'settings'>,
  org: OrgFile | null,
): boolean {
  if (!org) return false;
  // a PC that is a desk of an office (an opened desk invitation) or has desks never starts new: its data came with the invitation
  const defaultLevel =
    tierOf(org.self) === 30 && !org.parent && org.children.length === 0 && !org.desk && !hasDesks(org);
  const fresh = state.people.length === 0 && state.cadreList.length === 0;
  return defaultLevel && fresh && !state.settings.unitSaved && !state.settings.setupDone;
}

/** Opens the wizard; the default does nothing (no provider). */
export const FirstStartCtx = createContext<() => void>(() => {});

/** The function behind the row «Οδηγός πρώτου ανοίγματος». */
export const useFirstStart = () => useContext(FirstStartCtx);
