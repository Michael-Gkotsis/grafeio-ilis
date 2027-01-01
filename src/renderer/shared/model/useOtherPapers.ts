// The papers the OTHER desks of this office made or printed, as the screens read them.
//
// Purpose: `useOtherPapers`.
// Does NOT: decide the words (core/forms/paperState.ts) or write the log (main).
// Owner layer: renderer/shared/model. Why: the screens that show the state of a paper use this PC's record first and these
//   second. An office with no desks, and a copy shown read only, get an empty list.
// Covering test: test/paper-log.test.ts.
import { useMemo } from 'react';
import { otherPapers } from '../../../core/forms/paperLog';
import type { PaperRec } from '../../../core/forms/paperState';
import { desksOf, hasDesks, selfDesk } from '../../../core/org';
import { useOrg } from './org';
import { useReadOnly } from './Writable';
import { useStore } from './store';

const NONE: PaperRec[] = [];

/** The records of the other desks, each with `by` = the desk's name. */
export function useOtherPapers(): PaperRec[] {
  const { org } = useOrg();
  const { state } = useStore();
  const ro = useReadOnly();
  return useMemo(() => {
    if (ro || !org || !hasDesks(org)) return NONE;
    const names = Object.fromEntries(desksOf(org).map((d) => [d.id, d.name]));
    return otherPapers(state.paperLog, selfDesk(org), names, state.guards);
  }, [ro, org, state.paperLog, state.guards]);
}
