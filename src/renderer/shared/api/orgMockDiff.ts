// Browser mode: one made-up difference of the common settings for the first office below, so the row and its window show.
// Purpose: `mockDiffs`, `mockSent` (what main notes after a send). Does NOT: compare anything (core/org/commonDiff.ts). Owner layer: renderer/shared/api (dev only).
import type { OrgFile } from '../../../core/org';
import { commonParts, type CommonPayload } from '../../../core/org/common';
import { withCommonSent } from '../../../core/org/commonDiff';
import type { Command } from '../../../shared/commands';
import type { OfficeDiff } from '../../../shared/ipc/org';

/** Nothing once it was left so. */
export function mockDiffs(org: OrgFile): OfficeDiff[] {
  const c = org.children.find((x) => x.common);
  if (!c || c.common?.holidays?.left) return [];
  const lines = [{ what: 'Αργία 30/12/2026', ours: 'Εορτή', theirs: '—' }];
  return [{ id: c.id, parts: [{ part: 'holidays', name: 'Αργίες', mark: 'δοκιμή', lines }] }];
}

/** The office file after an order: common settings are noted as sent, any other order changes nothing. */
export function mockSent(org: OrgFile, childId: string, cmd: Command): OrgFile {
  if (cmd.t !== 'takeCommon') return org;
  const sent = cmd as CommonPayload;
  const keys = sent.fields?.map((f) => f.key);
  return withCommonSent(org, childId, commonParts(sent), 'mock-order', keys);
}
