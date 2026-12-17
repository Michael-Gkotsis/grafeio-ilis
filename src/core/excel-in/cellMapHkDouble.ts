// The same ΗΚΑΙ row counted in two rows of the unit's form («Η ίδια κατηγορία μετριέται σε δύο γραμμές», P-215).
//
// Purpose: `hkDouble` finds the ΗΚΑΙ rows (keys of `RowRule.keys`) that two count cells of the SAME sheet column and the
//   same column rule both count; the people would be in the form twice and its totals would be too high.
// Does NOT: read a file, look at formulas (a total row with a formula is no count cell), or judge two rows whose limits
//   (`who`, `origins`, `ranks`) cannot hold the same person.
// Owner layer: core/excel-in (pure).
// Why: the save gate only asked for rows with NO cell; a wrong heading kept ticked next to the right one counted two
//   Ανθυπίλαρχοι in two rows and the paper said 198 for a unit of 196 (P-215, Michael 7/12).
// Covering test: test/pr2-map-checks.test.ts.
import type { Settings } from '../model/settings';
import { guestKeyLabel } from '../esso/guestSplit';
import { hkRowLabel } from '../model/unit';
import { liveCol, type RowRule } from './hkRules';
import { hkColsOf } from '../people/hkRows';
import { refRC } from './cellMapShift';
import type { MapSlot } from './cellMapTypes';

/** An ΗΚΑΙ row that is counted in two sheet rows of one column. */
export interface HkDoubled {
  /** The ΗΚΑΙ row key. */
  key: string;
  /** The name the user reads. */
  label: string;
  /** The two cells (the first two found), top to bottom. */
  refs: string[];
}

type CountSlot = MapSlot & { t: 'count' };

/** True when the two limits can never hold the same person. */
const apart = (a: RowRule, b: RowRule): boolean => {
  const none = (x?: string[], y?: string[]) => !!x && !!y && !x.some((v) => y.includes(v));
  return (!!a.who && !!b.who && a.who !== b.who) || none(a.origins, b.origins) || none(a.ranks, b.ranks);
};

/**
 * The rows counted twice in a column. Cells are grouped by sheet, column letter and column rule (`liveCol`); inside a
 * group two cells in different sheet rows that share a row key and whose limits can meet are a double count.
 * @param slots the cells of the map (other kinds are ignored)
 * @returns one entry per row key, in the order of the first cell found
 */
export function hkDouble(slots: MapSlot[], settings: Settings): HkDoubled[] {
  const own = hkColsOf(settings.lists);
  const groups = slots
    .filter((slot): slot is CountSlot => slot.t === 'count')
    .reduce((map, slot) => {
      const at = refRC(slot.ref);
      const id = (slot.sheet || '') + '|' + at.c + '|' + JSON.stringify(liveCol(slot.col, own));
      return map.set(id, [...(map.get(id) || []), slot]);
    }, new Map<string, CountSlot[]>());
  const found = [...groups.values()].flatMap((cells) =>
    cells.flatMap((a, i) =>
      cells
        .slice(i + 1)
        .flatMap((b) =>
          refRC(a.ref).r === refRC(b.ref).r || apart(a.row, b.row)
            ? []
            : a.row.keys
                .filter((key) => b.row.keys.includes(key))
                .map((key): HkDoubled => ({ key, label: guestKeyLabel(key) ?? hkRowLabel(key, settings), refs: [a.ref, b.ref] })),
        ),
    ),
  );
  // one entry per row key, the first two cells found
  return found.filter((x, i) => found.findIndex((y) => y.key === x.key) === i);
}
