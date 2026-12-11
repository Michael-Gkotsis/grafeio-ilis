// The services maps a new set of services takes from the set it is a copy of.
//
// Purpose: `mapsForCopy` gives the extra entries of `settings.cellMaps` for a copy of a set of services («Σετ υπηρεσιών»):
//   the maps of the unit's form that belong to the original set, written again for the copy.
// Does NOT: read or check a map (core/excel-in/cellMapRead.ts does), change the seats (the copy keeps the seat keys of the
//   original, so a saved seat cell is the same seat in the copy), or touch the maps of the original.
// Owner layer: core/commands (pure).
// Why: a services map belongs to one phase (`cellMapFor`); a copy had no map and the export stopped (P-192).
//   Additive: only entries of the same stored shape are added, an older version reads them as maps of that phase.
// Covering test: test/pr216-set-map.test.ts.
import type { Phase } from '../model/duty';
import type { StoredCellMap } from '../model/cellMapStore';

/**
 * The services maps of `from`, one new entry for each, for the new set `to`. Entries that cannot be read as a map are
 * left alone (they stay in the settings untouched).
 * @param maps the stored `settings.cellMaps`
 * @param newId a fresh id text, called once for each map
 * @returns the maps to add after the existing ones (empty when `from` has none)
 */
export function mapsForCopy(
  maps: readonly StoredCellMap[] | undefined,
  from: Phase,
  to: Phase,
  newId: () => string,
): StoredCellMap[] {
  return (Array.isArray(maps) ? maps : []).flatMap((m) =>
    m && m.kind === 'services' && m.phase === from
      ? [
          {
            ...m,
            id:
              'm' +
              newId()
                .replace(/[^a-z0-9]/gi, '')
                .slice(0, 8),
            phase: to,
          },
        ]
      : [],
  );
}
