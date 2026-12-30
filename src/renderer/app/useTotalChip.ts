// The chip of the top bar in a total: soldiers and cadre of all its offices, the same number as «Σύνολο» Δύναμη.
//
// Purpose: `useTotalChip()`.
// Does NOT: count anybody (shared/model/totalData.tsx does) or draw (TopBar.tsx).
// Owner layer: renderer/app. Why: before, the bar said the soldiers only and the table soldiers and cadre.
// Outside a total it gives undefined, and the bar stays as it is.
// Covering test: test/unit-today.test.ts.
import type { UnitKind } from '../../core/model/settings';
import { officeInTree, tierOf, tierRow, totalRow } from '../../core/org';
import { splitTotal, noSplitNames } from '../pages/unit-today';
import { useOfficeKinds, useOrg, useTotalData } from '../shared/model';

const KIND_PAPER: Partial<Record<UnitKind, string>> = { ili: 'ΙΛΗ', pyr: 'ΠΥΡΟΒΟΛΑΡΧΙΑ' };

export interface TotalChip {
  n: number;
  /** The level of the office on top: «ΜΟΝΑΔΑ», «ΤΑΞΙΑΡΧΙΑ». */
  word: string;
  tip: string;
}

/** @returns undefined outside a total; null while the numbers are read */
export function useTotalChip(): TotalChip | null | undefined {
  const data = useTotalData();
  const { org } = useOrg();
  const top = org && (data?.root ? officeInTree(org, data.root) : org.self);
  // a company at the top of «… · όλο» is a «ΙΛΗ» by its own copy, not by its level
  const kinds = useOfficeKinds(top ? [{ id: top.id }] : []);
  if (!data) return undefined;
  const total = data.lines && totalRow(data.lines);
  const split = splitTotal(data.split);
  if (!top || !total || !split) return null;
  const without = noSplitNames(data.lines!);
  return {
    n: total.total,
    word: (tierOf(top) === 30 && KIND_PAPER[kinds[0]]) || tierRow(top).paper,
    tip:
      split.soldiers +
      ' στρατιώτες, ' +
      split.cadre +
      ' στελέχη' +
      (without.length ? ' · χωρίς: ' + without.join(', ') : ''),
  };
}
