// State of the view «Ανά τύπο» of «Μητρώο όπλων»: the chosen type, the open racks and how many rows of a rack are drawn.
// Purpose: `useTypeRegister(rows, rackWord, autoOpen)` counts the types once per change of the rows (`useMemo`), groups the
//   chosen type by rack and gives the rows that are really drawn (for the ↑/↓ keys).
// Does NOT: draw anything or filter (useRegistryRows.ts gives the filtered rows) or write.
// Owner layer: renderer/pages/weapons/model. Why: with 488+ weapons on an Atom PC only the rows of the open racks of ONE type
//   are drawn, and each rack draws at most `CHUNK` rows until the user asks for more.
// Covering test: test/pr233-type-register.test.ts.
import { useCallback, useMemo, useState } from 'react';
import type { AssetRow } from '../../../../core/assets/assets';
import { activeType, drawnRows, rackGroups, typeStats, type RackGroup, type TypeStat } from './typeRegister';

/** Rows of a rack drawn at first; «Δείξε κι άλλα» adds the same number. */
export const CHUNK = 25;

/** The view state of «Ανά τύπο». */
export interface TypeRegister {
  stats: TypeStat[];
  /** The shown type (`null`: no rows). */
  type: string | null;
  setType: (key: string) => void;
  groups: RackGroup[];
  isOpen: (g: RackGroup) => boolean;
  toggle: (g: RackGroup) => void;
  limitOf: (g: RackGroup) => number;
  more: (g: RackGroup) => void;
  /** The rows drawn now, in order. */
  drawn: AssetRow[];
}

/** The hook. `autoOpen`: every rack starts open (a search is active, so there are few rows). */
export function useTypeRegister(rows: AssetRow[], rackWord: string, autoOpen: boolean): TypeRegister {
  const [chosen, setChosen] = useState<string | null>(null);
  // `true` / `false` = the user opened / closed that rack; missing = the default (first rack, or all with `autoOpen`)
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [extra, setExtra] = useState<Record<string, number>>({});
  const stats = useMemo(() => typeStats(rows), [rows]);
  const type = activeType(stats, chosen);
  const groups = useMemo(() => rackGroups(rows, type, rackWord), [rows, type, rackWord]);
  const idOf = (g: RackGroup) => type + '|' + g.key;
  const isOpen = (g: RackGroup) => open[idOf(g)] ?? (autoOpen || g === groups[0]);
  const limitOf = (g: RackGroup) => CHUNK + (extra[idOf(g)] || 0);
  const drawn = useMemo(() => drawnRows(groups, isOpen, limitOf), [groups, open, extra, autoOpen, type]);
  const toggle = useCallback(
    (g: RackGroup) => setOpen((o) => ({ ...o, [idOf(g)]: !(o[idOf(g)] ?? (autoOpen || g === groups[0])) })),
    [type, autoOpen, groups],
  );
  const more = useCallback((g: RackGroup) => setExtra((e) => ({ ...e, [idOf(g)]: (e[idOf(g)] || 0) + CHUNK })), [type]);
  return { stats, type, setType: setChosen, groups, isOpen, toggle, limitOf, more, drawn };
}
