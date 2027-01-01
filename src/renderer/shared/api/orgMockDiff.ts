// Browser mode: one made-up difference of the common settings for the first office below, so the row and its window show.
// Purpose: `mockDiffs`. Does NOT: compare anything (core/org/commonDiff.ts). Owner layer: renderer/shared/api (dev only).
import type { OrgFile } from '../../../core/org';
import type { OfficeDiff } from '../../../shared/ipc/org';

/** Nothing once it was left so. */
export function mockDiffs(org: OrgFile): OfficeDiff[] {
  const c = org.children.find((x) => x.common);
  if (!c || c.common?.holidays?.left) return [];
  const lines = [{ what: 'Αργία 30/12/2026', ours: 'Εορτή', theirs: '—' }];
  return [{ id: c.id, parts: [{ part: 'holidays', name: 'Αργίες', mark: 'δοκιμή', lines }] }];
}
