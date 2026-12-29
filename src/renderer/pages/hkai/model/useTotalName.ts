// The name of the total the screen shows, for the line under the title.
//
// Purpose: `useTotalName` gives «Όλη η Μονάδα», or «2ος Λόχος · όλο» for an office and the offices under it.
// Does NOT: give a name for one office (null).
// Owner layer: renderer/pages/hkai.
// Covering test: test/office-table.test.ts.
import { officeInTree } from '../../../../core/org';
import { allName } from '../../../features/org-send';
import { useOrg, useScope } from '../../../shared/model';

export function useTotalName(): string | null {
  const { org } = useOrg();
  const { all, root } = useScope();
  if (!all || !org) return null;
  return root ? (officeInTree(org, root)?.name ?? '') + ' · όλο' : allName(org.self);
}
