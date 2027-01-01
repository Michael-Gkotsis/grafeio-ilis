// `orgCommon` after the first paint: what differs in the offices below from the common settings sent before.
//
// Purpose: `useCommonDiff(org, settings, rules, ownFields)` = the differences, asked again after a taken package (the org file) and after a
//   change of the own settings, rules or fields; `differsWords` = «διαφέρει: Αργίες, Κανόνες υπηρεσιών» for each office.
// Does NOT: ask at all when nothing was ever sent, or show anything when the read fails.
// Owner layer: renderer/pages/exchange. Covering test: test/levels-common-diff.test.ts.
import { useEffect, useState } from 'react';
import type { Rules } from '../../../../core/model/dutyRules';
import type { OwnField } from '../../../../core/model/ownField';
import type { Settings } from '../../../../core/model/settings';
import type { OrgFile } from '../../../../core/org';
import type { OfficeDiff } from '../../../../shared/ipc/org';

/** The differences; empty while they load, when none exist or when main refused. */
export function useCommonDiff(
  org: OrgFile | null,
  settings: Settings,
  rules: Rules,
  ownFields?: OwnField[],
): OfficeDiff[] {
  const [diffs, setDiffs] = useState<OfficeDiff[]>([]);
  const sent = !!org?.children.some((c) => c.common);
  useEffect(() => {
    if (!sent) return setDiffs([]);
    let live = true;
    const read = async () => {
      try {
        const r = await window.api.orgCommon();
        if (live) setDiffs(r.ok ? r.diffs : []);
      } catch {
        if (live) setDiffs([]);
      }
    };
    const id = setTimeout(() => void read(), 0);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [sent, org, settings, rules, ownFields]);
  return diffs;
}

/** The words of the row, by office id. */
export const differsWords = (diffs: readonly OfficeDiff[]): Record<string, string> =>
  Object.fromEntries(diffs.map((d) => [d.id, 'διαφέρει: ' + d.parts.map((p) => p.name).join(', ')]));
