// The choices of the register list: the weapon type of the strip and which bands are folded.
// Purpose: `useTypeRegister(rows, rackWord, autoOpen)` counts the types once per change of the rows (`useMemo`) and groups
//   the chosen type (or all) by rack; `useFold` keeps which groups are open and gives the rows that are really shown (for
//   the ↑/↓ keys). The material tab uses `useFold` with its categories.
// Does NOT: draw anything or filter (useRegistryRows.ts gives the filtered rows) or write.
// Owner layer: renderer/pages/weapons/model. Why: the rows of a folded rack are not in the list at all, and the list is
//   virtual, so 500 weapons stay light on an Atom PC.
// Covering test: test/pr233-type-register.test.ts, test/pr233-register-view.test.ts.
import { useCallback, useMemo, useState } from 'react';
import type { AssetRow } from '../../../../core/assets/assets';
import { activeType, drawnRows, rackGroups, typeStats, type RackGroup, type TypeStat } from './typeRegister';

/** Which groups are open, and the rows of the open ones. */
export interface Fold<G> {
  isOpen: (g: G) => boolean;
  toggle: (g: G) => void;
  drawn: AssetRow[];
}

/**
 * @param scope changes when the groups belong to another choice (a press is remembered for each choice apart)
 * @param startOpen a group starts open when this says so; the user's press wins after that
 */
export function useFold<G extends { key: string; rows: AssetRow[] }>(
  groups: G[],
  scope: string,
  startOpen: (g: G) => boolean,
): Fold<G> {
  // `true` / `false` = the user opened / closed that group; missing = the default
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const isOpen = (g: G) => open[scope + '|' + g.key] ?? startOpen(g);
  const toggle = useCallback(
    (g: G) => setOpen((o) => ({ ...o, [scope + '|' + g.key]: !(o[scope + '|' + g.key] ?? startOpen(g)) })),
    [scope, groups],
  );
  return { isOpen, toggle, drawn: drawnRows(groups, isOpen) };
}

/** The view state of the weapons list. */
export interface TypeRegister extends Fold<RackGroup> {
  stats: TypeStat[];
  /** The shown type (`null`: no rows). */
  type: string | null;
  setType: (key: string) => void;
  groups: RackGroup[];
}

/** The hook. `autoOpen`: every rack starts open (a search is active, so there are few rows). */
export function useTypeRegister(rows: AssetRow[], rackWord: string, autoOpen: boolean): TypeRegister {
  const [chosen, setChosen] = useState<string | null>(null);
  const stats = useMemo(() => typeStats(rows), [rows]);
  const type = activeType(stats, chosen);
  const groups = useMemo(() => rackGroups(rows, type, rackWord), [rows, type, rackWord]);
  const fold = useFold(groups, type + '|' + autoOpen, (g) => autoOpen || g === groups[0]);
  return { stats, type, setType: setChosen, groups, ...fold };
}
