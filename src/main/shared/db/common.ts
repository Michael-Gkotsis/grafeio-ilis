// The compare of the common settings with the copies of the offices below, for the worker.
//
// Purpose: `commonDiffsOf` = for each child with something due (`commonDue`), its copy and what differs from `ours`.
// Does NOT: write a copy or org.json, or decide what differs (core/org/commonDiff.ts). A copy that cannot be read gives nothing.
// Owner layer: main (architecture), `shared/db`. No Electron.
// Covering test: test/levels-common-diff.test.ts.
import type { ChildOffice } from '../../../core/org';
import type { CommonData } from '../../../core/org/common';
import { commonDiff, commonDue } from '../../../core/org/commonDiff';
import type { OfficeDiff } from '../../../shared/ipc/org';
import { loadMirror } from './mirror';

/** One copy at a time; only the offices that differ are in the answer. */
export async function commonDiffsOf(
  dataDir: string,
  wasm: string,
  children: ChildOffice[],
  ours: CommonData,
): Promise<OfficeDiff[]> {
  const out: OfficeDiff[] = [];
  for (const child of children) {
    if (!commonDue(child).length) continue;
    try {
      const theirs = await loadMirror(dataDir, wasm, child.id);
      const parts = theirs ? commonDiff(child, theirs, ours) : [];
      if (parts.length) out.push({ id: child.id, parts });
    } catch (e) {
      console.error('org: σύγκριση κοινών ρυθμίσεων', e);
    }
  }
  return out;
}
