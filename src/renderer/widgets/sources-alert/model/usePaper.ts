// The state of the paper of one kind and day, for any screen.
// Purpose: `usePaper` reads the made files (`useSourceStatus`) and answers with `paperState` of core: the same words on
//   the duty screen, the ΗΚΑΙ screen, «Σήμερα» and «Έντυπα» (PR 2.8).
// Does NOT: decide the words (core/forms/paperState.ts) or print (the button of `PaperNote` calls `printFile`).
// Owner layer: renderer/widgets/sources-alert. Why: the status of the files already lives here.
// Covering test: test/pr28-paper-state.test.ts, test/pr28-paper-screens.test.ts.
import { paperNow, paperState, type PaperRec, type PaperState } from '../../../../core/forms/paperState';
import type { ExportKind } from '../../../../shared/api';
import { useOtherPapers, useStore } from '../../../shared/model';
import { useSourceStatus } from './useSourceStatus';

/** What `usePaper` answers: the made file (when there is one) and its state. */
export interface PaperNow {
  rec?: PaperRec & { file: string };
  state: PaperState;
}

/**
 * The state of the paper of `kind` for `date` (ISODate).
 * @param kind - `froura`, `hkai`, `outs`… (a ΠΣΚ file covers its three days)
 */
export function usePaper(kind: ExportKind, date: string): PaperNow {
  const { today } = useStore();
  const { forms } = useSourceStatus();
  const others = useOtherPapers();
  // a record of another desk has no file here, so it never gives «Τύπωσε ξανά»
  const rec = paperNow(forms, others, kind, date) as (PaperRec & { file: string }) | undefined;
  return { rec, state: paperState(rec, today) };
}
