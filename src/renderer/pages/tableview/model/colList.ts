// The list of columns of the panel: sections, families and the search.
//
// Purpose: `sectionsOf` = the columns under their headings, a family as one item; `shownSections` = the same for the
//   shown columns, in table order; `findCols` = those that match the typed words; `matchRange` = the letters of a name to draw bold.
// Does NOT: keep what is open or ticked (ui/setup/ColsTab.tsx).
// Owner layer: renderer/pages/tableview (pure).
// Covering test: test/tableview-edit.test.ts.
import type { ColDef } from '../../../../core/tableview';
import { normGreek } from '../../../../shared/text';
import { matches } from '../../../shared/ui/dropdown';

/** One column, or a family of columns («Μία στήλη για κάθε υπηρεσία»). */
export type ColItem = { col: ColDef } | { family: { id: string; label: string }; cols: ColDef[] };

/** A heading with its items. */
export interface ColSection {
  name: string;
  /** Every column under the heading, families unfolded. */
  cols: ColDef[];
  items: ColItem[];
}

function itemsOf(cols: ColDef[]): ColItem[] {
  const items: ColItem[] = [];
  const families = new Map<string, ColDef[]>();
  for (const col of cols) {
    if (!col.family) items.push({ col });
    else if (families.has(col.family.id)) families.get(col.family.id)!.push(col);
    else {
      const list = [col];
      families.set(col.family.id, list);
      items.push({ family: col.family, cols: list });
    }
  }
  return items;
}

/** The sections in the order in which the catalogue first names them. */
export function sectionsOf(cols: ColDef[]): ColSection[] {
  const by = new Map<string, ColDef[]>();
  for (const c of cols) {
    if (by.has(c.section)) by.get(c.section)!.push(c);
    else by.set(c.section, [c]);
  }
  return [...by].map(([name, list]) => ({ name, cols: list, items: itemsOf(list) }));
}

/** The shown columns in the order of the table, a family as plain lines: here ▲ ▼ move the line too. */
export function shownSections(cols: ColDef[], order: string[]): ColSection[] {
  const at = (c: ColDef) => order.indexOf(c.id);
  return sectionsOf([...cols].sort((a, b) => at(a) - at(b))).map((s) => ({
    ...s,
    items: s.cols.map((col) => ({ col })),
  }));
}

/**
 * The columns whose name, section or «what it means» holds the words; accents and case do not count. Those whose name
 * holds them come first («αποσπασμένοι» gives «Αποσπασμένοι» before «Ήρθαν από άλλη μονάδα»).
 */
export const findCols = (cols: ColDef[], query: string): ColDef[] => {
  const found = cols.filter(
    (c) => matches(c.name, query) || matches(c.section, query) || matches(c.means, query),
  );
  return [...found].sort((a, b) => Number(!matches(a.name, query)) - Number(!matches(b.name, query)));
};

/** Where the typed words are in the name (start, end), or null. */
export function matchRange(name: string, query: string): [number, number] | null {
  const q = normGreek(query);
  const n = normGreek(name);
  // the letters stand at the same places only when folding did not change the length
  if (!q || n.length !== name.length) return null;
  const at = n.indexOf(q);
  return at < 0 ? null : [at, at + q.length];
}
