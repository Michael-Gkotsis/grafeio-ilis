// The provider of the steps card: which job it shows, on which side, folded or not.
// Purpose: `HelpStepsProvider` gives everything below it `useHelpSteps` and draws the card while a job is shown.
// Does NOT: draw the card itself (features/help-steps, loaded when the first card opens) or save anything: the card is
//   gone at the next start of the app.
// Owner layer: renderer/app. Why: the card stays while the screen changes, so it lives above the screens.
// Covering test: test/help-screen.test.ts.
import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react';
import { HelpStepsCtx, type Nav, NavCtx } from '../shared/model';

const StepsCard = lazy(async () => ({ default: (await import('../features/help-steps')).StepsCard }));

/**
 * Mount once under the toast provider (Shell does). It gives `NavCtx` too, so the card and the screens see the same
 * navigation.
 */
export function HelpStepsProvider({ nav, children }: { nav: Nav; children?: ReactNode }) {
  const [taskId, setTaskId] = useState<string | null>(null);
  const [left, setLeft] = useState(false);
  const [folded, setFolded] = useState(false);
  const api = useMemo(
    () => ({
      show: (id: string) => {
        setFolded(false);
        setTaskId(id);
      },
      close: () => setTaskId(null),
    }),
    [],
  );
  return (
    <NavCtx.Provider value={nav}>
      <HelpStepsCtx.Provider value={api}>
        {children}
        {taskId && (
          <Suspense fallback={null}>
            <StepsCard
              taskId={taskId}
              left={left}
              folded={folded}
              onFold={() => setFolded((v) => !v)}
              onSide={() => setLeft((v) => !v)}
              onClose={api.close}
            />
          </Suspense>
        )}
      </HelpStepsCtx.Provider>
    </NavCtx.Provider>
  );
}
