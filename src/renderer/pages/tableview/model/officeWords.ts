// The one word for the offices below: «Λόχοι», «Μονάδες», «Διμοιρίες», or «Γραφεία» when their levels differ.
//
// Purpose: `officeWordsOf`, `useOfficeWords`: the bar, the heading, the panel and the chart say the same word.
// Does NOT: count offices (core/tableview puts its own nouns on an answer, `officeWords`).
// Owner layer: renderer/pages/tableview.
// Why: the bar said «Γραφεία» while the panel said «Λόχοι».
// Covering test: test/tableview-office-words.test.ts.
import { belowTier, commonRow, tierOf, tierRow, type Tiered } from '../../../../core/org/tiers';
import { isSub, subRoot } from '../../../../core/org';
import type { OrgFile } from '../../../../core/org';
import type { TableDef } from '../../../../core/tableview';
import { useOrg, useScope } from '../../../shared/model';

/** The noun of the offices below in the forms a label needs; `Many` and `One` start a label. */
export interface OfficeWords {
  one: string;
  One: string;
  many: string;
  Many: string;
  /** «τον …», without the article: «λόχο». */
  acc: string;
  genMany: string;
}

const cap = (w: string): string => w.charAt(0).toUpperCase() + w.slice(1);

const made = (one: string, many: string, acc: string, genMany: string): OfficeWords => ({
  one,
  One: cap(one),
  many,
  Many: cap(many),
  acc,
  genMany,
});

export const ANY_OFFICE = made('γραφείο', 'γραφεία', 'γραφείο', 'γραφείων');

/** The offices of the first lines: the direct offices, or those under the office of a `sub:` scope. */
function firstLines(org: OrgFile, scope: string): Tiered[] {
  if (!isSub(scope)) return org.children;
  const root = subRoot(scope);
  return (org.below ?? []).filter((o) => o.up === root);
}

/**
 * @param scope - whose numbers: 'ALL', `sub:<id>` or one office
 * With no offices below, the word of the tier below the own office.
 */
export function officeWordsOf(org: OrgFile | null | undefined, scope: string): OfficeWords {
  if (!org) return ANY_OFFICE;
  const lines = firstLines(org, scope);
  const below = belowTier(tierOf(org.self));
  const row = lines.length ? commonRow(lines) : tierRow(below ?? 30);
  return row ? made(row.lower.one, row.lower.many, row.lower.acc, row.lower.genMany) : ANY_OFFICE;
}

/** `words` for a title of `def`: a comparison with the own office in it compares «γραφεία». */
export function wordsFor(def: TableDef, words: OfficeWords, selfId?: string): OfficeWords {
  const mine = def.cmp?.by === 'office' && !!selfId && def.cmp.ids.includes(selfId);
  return mine ? ANY_OFFICE : words;
}

/** The word of the offices below the own office or the part of the tree that is shown. */
export function useOfficeWords(): OfficeWords {
  const { org } = useOrg();
  const { all, root } = useScope();
  return officeWordsOf(org, all && root ? 'sub:' + root : 'ALL');
}
