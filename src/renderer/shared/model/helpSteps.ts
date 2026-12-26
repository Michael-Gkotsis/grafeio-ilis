// The steps card of «Βοήθεια»: any screen asks the shell to show the steps of a job over the screens.
// Purpose: `HelpStepsCtx` and `useHelpSteps` (`show(taskId)`, `close()`).
// Does NOT: draw the card (features/help-steps) or hold its state (app/HelpStepsProvider.tsx).
// Owner layer: renderer/shared/model. Why: a page must not import the app layer; a context turns the call around.
// Covering test: test/help-screen.test.ts.
import { createContext, useContext } from 'react';

/** What the card can be asked. */
export interface HelpSteps {
  show: (taskId: string) => void;
  close: () => void;
}

/** The default does nothing (no provider). */
export const HelpStepsCtx = createContext<HelpSteps>({ show: () => {}, close: () => {} });

/** The functions behind «Άνοιξε: …» of a job. */
export const useHelpSteps = () => useContext(HelpStepsCtx);
