// State of the view «Ανά τύπο» of «Οχήματα»: the shown kind, the open groups and how many rows of a group are drawn.
// Purpose: `useTypeVehicles` counts the kinds once per change of the rows (`useMemo`), groups the shown kind and gives the rows
//   that are really drawn (for the ↑/↓ keys).
// Does NOT: draw anything, filter (useVehicles.tsx gives the filtered rows) or write.
// Owner layer: renderer/pages/vehicles/model. Why: only the groups that are open, of ONE kind, are drawn; each draws at most
//   `CHUNK` rows until the user asks for more (weak PC).
// Covering test: test/pr234-type-vehicles.test.ts.
import { useCallback, useMemo, useState } from 'react';
import type { AssetRow } from '../../../../core/assets/assets';
import type { ISODate } from '../../../../core/lib/dates';
import type { AssetCat } from '../../../../core/model/assets';
import {
  activeKind,
  drawnVehicles,
  vehicleGroups,
  vehicleKinds,
  type VehicleGroup,
  type VehicleKind,
} from './typeVehicles';

/** Rows of a group drawn at first; «Δείξε κι άλλα» adds the same number. */
export const CHUNK = 25;

/** The view state of «Ανά τύπο». */
export interface TypeVehicles {
  kinds: VehicleKind[];
  /** The shown kind (`null`: no kinds). */
  kind: string | null;
  groups: VehicleGroup[];
  isOpen: (g: VehicleGroup) => boolean;
  toggle: (g: VehicleGroup) => void;
  limitOf: (g: VehicleGroup) => number;
  more: (g: VehicleGroup) => void;
  /** The rows drawn now, in order. */
  drawn: AssetRow[];
}

/** The hook. `chosen` = the kind the user pressed (`''` = none yet). Every group starts open. */
export function useTypeVehicles(
  rows: AssetRow[],
  cats: AssetCat[],
  chosen: string,
  today: ISODate,
  warn: number,
): TypeVehicles {
  // `false` = the user closed that group; missing = open
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const [extra, setExtra] = useState<Record<string, number>>({});
  const kinds = useMemo(() => vehicleKinds(rows, cats, today, warn), [rows, cats, today, warn]);
  const kind = activeKind(kinds, chosen);
  const groups = useMemo(() => vehicleGroups(rows, kind, today, warn), [rows, kind, today, warn]);
  const idOf = (g: VehicleGroup) => kind + '|' + g.key;
  const isOpen = (g: VehicleGroup) => !closed[idOf(g)];
  const limitOf = (g: VehicleGroup) => CHUNK + (extra[idOf(g)] || 0);
  const drawn = useMemo(() => drawnVehicles(groups, isOpen, limitOf), [groups, closed, extra, kind]);
  const toggle = useCallback(
    (g: VehicleGroup) => setClosed((c) => ({ ...c, [kind + '|' + g.key]: !c[kind + '|' + g.key] })),
    [kind],
  );
  const more = useCallback(
    (g: VehicleGroup) => setExtra((e) => ({ ...e, [kind + '|' + g.key]: (e[kind + '|' + g.key] || 0) + CHUNK })),
    [kind],
  );
  return { kinds, kind, groups, isOpen, toggle, limitOf, more, drawn };
}
