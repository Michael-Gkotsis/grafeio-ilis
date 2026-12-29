// The settings that name the room of a person: in a total each office has its own room names.
//
// Purpose: `useOfficeRooms` gives, for a person, the settings of his office.
// Does NOT: change anything outside a total (the passed settings are used).
// Owner layer: renderer/pages/strength. Why: the joined state has the settings of this PC only.
// Covering test: test/office-table.test.ts.
import { useMemo } from 'react';
import { officeFinder } from '../../../../core/org';
import type { Settings } from '../../../../shared/domain';
import { useScope, useStore } from '../../../shared/model';

export function useOfficeRooms(own: Settings | undefined) {
  const { state } = useStore();
  const joined = useScope().all ? state.joined : undefined;
  return useMemo(() => {
    if (!joined) return (_pid: number) => own;
    const find = officeFinder(joined);
    const byId = new Map(joined.parts.map((p) => [p.id, p.home.settings]));
    return (pid: number) => byId.get(find.ofPid(pid)) ?? own;
  }, [joined, own]);
}
