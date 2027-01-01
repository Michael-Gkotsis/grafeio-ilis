// State of the list of «Οχήματα»: the closed bands and how many rows of a band are drawn.
// Purpose: `useVehicleList` makes the bands once per change of the rows (`useMemo`) and gives the rows that are really drawn
//   (for the ↑/↓ keys).
// Does NOT: draw anything, filter (useVehicles.tsx gives the filtered rows) or write.
// Owner layer: renderer/pages/vehicles. Why: a band draws at most `CHUNK` rows until the user asks for more (weak PC).
// Covering test: test/pr234-type-vehicles.test.ts.
import { useCallback, useMemo, useState } from 'react';
import type { AssetRow } from '../../../../core/assets/assets';
import { drawnVehicles, vehicleBands, type BandInput, type VehicleBand } from './vehicleList';

/** Rows of a band drawn at first; «Δείξε κι άλλα» adds the same number. */
export const CHUNK = 60;

/** The view state of the list. */
export interface VehicleList {
  bands: VehicleBand[];
  isOpen: (b: VehicleBand) => boolean;
  toggle: (b: VehicleBand) => void;
  limitOf: (b: VehicleBand) => number;
  more: (b: VehicleBand) => void;
  /** The rows drawn now, in order. */
  drawn: AssetRow[];
}

/** The hook. Every band starts open. */
export function useVehicleList({ shown, all, cats, kind, narrowed, today, warn }: BandInput): VehicleList {
  // `true` = the user closed that band; missing = open
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const [extra, setExtra] = useState<Record<string, number>>({});
  const bands = useMemo(
    () => vehicleBands({ shown, all, cats, kind, narrowed, today, warn }),
    [shown, all, cats, kind, narrowed, today, warn],
  );
  const isOpen = (b: VehicleBand) => !closed[b.key];
  const limitOf = (b: VehicleBand) => CHUNK + (extra[b.key] || 0);
  const drawn = useMemo(() => drawnVehicles(bands, isOpen, limitOf), [bands, closed, extra]);
  const toggle = useCallback((b: VehicleBand) => setClosed((c) => ({ ...c, [b.key]: !c[b.key] })), []);
  const more = useCallback((b: VehicleBand) => setExtra((e) => ({ ...e, [b.key]: (e[b.key] || 0) + CHUNK })), []);
  return { bands, isOpen, toggle, limitOf, more, drawn };
}
