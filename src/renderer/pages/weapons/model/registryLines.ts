// The lines of the register list: the bands (a rack, or a category) and the rows of the open ones.
// Purpose: pure functions `byCategory` (the groups of «Υλικό»), `materialNote` and `linesOf` (what the virtual list
//   draws, in order).
// Does NOT: filter, sort or hold which band is open (useTypeRegister.ts `useFold`).
// Owner layer: renderer/pages/weapons/model. Why: new look, step 4: one list for weapons and material.
// Covering test: test/weapons-register-lines.test.ts.
import type { AssetRow } from '../../../../core/assets/assets';

/** One band and its rows. */
export interface RegGroup {
  key: string;
  title: string;
  rows: AssetRow[];
}

/** One line of the list. */
export type RegLine<G extends RegGroup = RegGroup> =
  | { t: 'band'; g: G; open: boolean; note: string }
  | { t: 'row'; r: AssetRow };

/** One group for each category, in the order of the rows (they come sorted by category). */
export function byCategory(rows: AssetRow[]): RegGroup[] {
  const m = new Map<string, RegGroup>();
  for (const r of rows) {
    const g = m.get(r.a.cat);
    if (g) g.rows.push(r);
    else m.set(r.a.cat, { key: r.a.cat, title: r.cat?.name || 'Χωρίς κατηγορία', rows: [r] });
  }
  return [...m.values()];
}

/** «6 είδη, 4 χρεωμένα, 1 προς επισκευή»: the numbers after the name of a category. */
export function materialNote(rows: AssetRow[]): string {
  const held = rows.filter((r) => r.a.holder).length;
  const repair = rows.filter((r) => r.a.state === 'repair' || r.a.state === 'immobile').length;
  return [
    rows.length + (rows.length === 1 ? ' είδος' : ' είδη'),
    held ? held + (held === 1 ? ' χρεωμένο' : ' χρεωμένα') : '',
    repair ? repair + ' προς επισκευή' : '',
  ]
    .filter(Boolean)
    .join(', ');
}

/** Each band, then its rows when it is open. */
export function linesOf<G extends RegGroup>(
  groups: G[],
  isOpen: (g: G) => boolean,
  note: (g: G) => string,
): RegLine<G>[] {
  return groups.flatMap((g): RegLine<G>[] => {
    const open = isOpen(g);
    const band: RegLine<G> = { t: 'band', g, open, note: note(g) };
    return open ? [band, ...g.rows.map((r): RegLine<G> => ({ t: 'row', r }))] : [band];
  });
}
