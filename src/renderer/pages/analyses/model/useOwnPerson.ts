// The own person fields of the office shown, as the field lists of «Αναλύσεις» offer them (L3.8, K6).
//
// Purpose: `useOwnPerson` = `ownPersonDefs` of the state on the screen (the copy of an office, or the own state), kept while
//   `ownFields` is the same object.
// Does NOT: judge a source (`ownOf` in words.ts: only a source with a person, never «Όλη η Μονάδα») or read other offices.
// Owner layer: renderer/pages/analyses/model. Covering test: test/levels-own-fields-lists.test.ts.
import { useMemo } from 'react';
import { ownPersonDefs } from '../../../../core/analytics/personOwn';
import type { FieldDef } from '../../../../core/analytics/types';
import { useStore } from '../../../shared/model';

/** The own person fields (not hidden, in order) of the state on the screen. */
export function useOwnPerson(): FieldDef[] {
  const { state } = useStore();
  return useMemo(() => ownPersonDefs(state), [state.ownFields]);
}
