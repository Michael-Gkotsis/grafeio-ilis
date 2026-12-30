// The words of the office that is shown and of the offices below, as hooks.
//
// Purpose: `useShownOffice`, `useShownUnit` («Ίλη» / «Μονάδα» of the office on the screen), `useOfficeKinds` (the unit kinds
//   of offices below), `useOfficeNoun` (one office) and `useBelowWords` («ίλες», «λόχοι», «γραφεία»).
// Does NOT: choose a Greek word (core/org/officeWord.ts and shared/lib/officeWords.ts do).
// Owner layer: renderer/shared/model. Why: `UNIT()` is the kind of the settings in force, but a higher office, or the
//   view of one office below, is not what those settings say.
// Covering test: test/level-words.test.ts.
import { useCallback, useMemo } from 'react';
import { officeInTree, officeWords, tierOf, type OfficeWords, type Tiered } from '../../../core/org';
import { unitKindOf, UNIT } from '../../../core/model/unit';
import type { UnitKind } from '../../../core/model/settings';
import { shownUnit, type ShownUnit } from '../lib/officeWords';
import { useOrg } from './org';
import { useScope } from './scope';
import { useStore } from './store';

/** The office on the screen: one office below, the head of «<office> · όλο», else the own office (null with no org file). */
export function useShownOffice(): Tiered | null {
  const { org } = useOrg();
  const { office, all, root } = useScope();
  if (office) return office;
  return (org && all && root ? officeInTree(org, root) : org?.self) ?? null;
}

/** «Ίλη», «Όλη η Μονάδα»… for the office on the screen. Screen texts only. */
export const useShownUnit = (): ShownUnit => shownUnit(UNIT(), useShownOffice());

/** The reader of the unit kinds of offices below, from the copies at hand. */
function useKindsReader(): (offices: readonly { id: string }[]) => UnitKind[] {
  const { state } = useStore();
  const { allState, own } = useScope();
  const { org } = useOrg();
  const parts = (state.joined ?? allState?.joined)?.parts;
  const mine = unitKindOf((own?.state ?? state).settings);
  return useCallback(
    (offices) => {
      const ids = new Set(offices.map((o) => o.id));
      const kinds = (parts ?? []).flatMap((p) => (ids.has(p.id) ? [unitKindOf(p.home.settings)] : []));
      if (kinds.length) return kinds;
      return org && tierOf(org.self) === 40 ? [mine] : [];
    },
    [parts, org, mine],
  );
}

/**
 * The unit kinds of these offices, from their copies. With no copy of them at hand, a unit (tier 40) gives the kind
 * of its own settings: an Επιλαρχία has ίλες, a Τάγμα has λόχους.
 */
export function useOfficeKinds(offices: readonly { id: string }[]): UnitKind[] {
  const read = useKindsReader();
  return useMemo(() => read(offices), [read, offices]);
}

/** «Ίλη», «Λόχος», «Μονάδα»: the noun of ONE office below, to start a line of a list of offices. */
export function useOfficeNoun(): (office: Tiered & { id: string }) => string {
  const read = useKindsReader();
  return useCallback(
    (office) => {
      const one = officeWords([office], read([office])).one;
      return one.charAt(0).toUpperCase() + one.slice(1);
    },
    [read],
  );
}

/** The word for these offices below in all its forms. */
export function useBelowWords(offices: readonly (Tiered & { id: string })[]): OfficeWords {
  return officeWords(offices, useOfficeKinds(offices));
}
