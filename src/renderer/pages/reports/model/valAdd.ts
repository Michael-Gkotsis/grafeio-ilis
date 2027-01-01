// Έντυπα › «Πίνακας με αριθμούς», the list «Πρόσθεσε αριθμό»: the measures as chips and what a press does.
//
// Purpose: `addGroups` (the chips of a search, long families folded), `pressChip`, `FOLD`.
// Does NOT: draw the list (ui/values/ValueAdd.tsx), count a measure or mark a row for older versions (the editor does).
// Owner layer: renderer/pages/reports (pure). Why: a chip is «on» exactly when a row of the table is that one measure
//   with nothing else, and a press never takes out a row that has the user's own text.
// Covering test: test/reports-val-add.test.ts.
import type { AppState } from '../../../../shared/domain';
import { hasFilter, isMan, metricGroups, type ValueTable, type VRow } from '../../../../shared/values';
import { upperKey } from '../../../../shared/text';
import { groupTitle, metricLabel, metricShown } from './repShown';
import { MAX_ROWS } from './valRows';

/** How many chips of one family show before «Δείξε και τα άλλα N». */
export const FOLD = 8;

/** One measure of the list. */
export interface AddChip {
  id: string;
  name: string;
  /** A row of the table is this measure alone. */
  pressed: boolean;
  /** Pressed, but every such row has the user's own text, so a press takes nothing out. */
  kept: boolean;
}

/** The chips of one group; `more` = how many are folded away. */
export interface AddGroup {
  key: string;
  title: string;
  chips: AddChip[];
  more: number;
}

// one measure with its sign «+», no «Μόνο κάποιοι…» and no percentage
const isPlain = (r: VRow, id: string): boolean =>
  !isMan(r) &&
  r.expr.length === 1 &&
  r.expr[0].sign === '+' &&
  r.expr[0].metric === id &&
  !hasFilter(r.expr[0].filter) &&
  !r.percentOf?.length;

// the measures of one family differ only after the last «:» (a service, a kind, a rank)
const familyOf = (id: string): string => {
  const cut = id.lastIndexOf(':');
  return cut > 1 ? id.slice(0, cut + 1) : '';
};

// the first FOLD of each family, and every pressed one
function folded(chips: AddChip[]): AddChip[] {
  const seen = new Map<string, number>();
  return chips.filter((c) => {
    const family = familyOf(c.id);
    if (!family) return true;
    const n = (seen.get(family) || 0) + 1;
    seen.set(family, n);
    return n <= FOLD || c.pressed;
  });
}

/**
 * The groups of the list for table `t`: the measures of the open functions whose name, help or group holds `q`
 * (accents and capitals do not count). `open`: the keys of the groups the user unfolded; a search folds nothing.
 */
export function addGroups(s: AppState, t: ValueTable, q: string, open: readonly string[]): AddGroup[] {
  const st = s.settings;
  const find = upperKey(q.trim());
  return metricGroups(s).flatMap((g) => {
    const title = groupTitle(st, g.group);
    const chips = g.items.flatMap((m): AddChip[] => {
      const rows = t.rows.filter((r) => isPlain(r, m.id));
      if (!rows.length && !metricShown(st, m.id)) return [];
      const name = metricLabel(st, m.id, m.label);
      if (find && ![name, title, m.tip || ''].some((x) => upperKey(x).includes(find))) return [];
      return [{ id: m.id, name, pressed: !!rows.length, kept: !!rows.length && !rows.some((r) => r.label === name) }];
    });
    if (!chips.length) return [];
    const shown = find || open.includes(g.group) ? chips : folded(chips);
    return [{ key: g.group, title, chips: shown, more: chips.length - shown.length }];
  });
}

/** What a press did: the new table, the row it added (-1 = it took one out) and the words for it. */
export interface Pressed {
  t: ValueTable;
  at: number;
  said: string;
}

/**
 * A press on a chip: adds a row with this measure and its name, or takes out the row that still has that name.
 * null = nothing to do (the table is full, or the row has the user's own text).
 */
export function pressChip(t: ValueTable, chip: AddChip): Pressed | null {
  if (chip.pressed) {
    const at = t.rows.findIndex((r) => isPlain(r, chip.id) && r.label === chip.name);
    if (at < 0) return null;
    return {
      t: { ...t, rows: t.rows.filter((_, i) => i !== at) },
      at: -1,
      said: 'Βγήκε η γραμμή «' + chip.name + '».',
    };
  }
  if (t.rows.length >= MAX_ROWS) return null;
  const row: VRow = { label: chip.name, expr: [{ sign: '+', metric: chip.id }] };
  return { t: { ...t, rows: [...t.rows, row] }, at: t.rows.length, said: 'Μπήκε η γραμμή «' + chip.name + '».' };
}
