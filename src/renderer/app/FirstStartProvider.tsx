// «Πρώτο άνοιγμα»: opens the wizard on a fresh office, and when «Ρυθμίσεις › Αρχή» asks for it.
// Purpose: `FirstStartProvider` gives everything below it `useFirstStart` (shared/model/firstStart.ts) and shows the
//   wizard (features/first-start). It decides ONCE per run, when the office file has been read, with `firstStartDue`.
// Does NOT: draw the wizard or write anything. An office in use never loads the wizard code: it is a lazy chunk that
//   is requested only when the dialog is open.
// Owner layer: renderer/app. Why: PB.1a; shared/model and pages must not import a feature, the app layer may.
//   Closing it («×», Esc) keeps it closed for the rest of the run; the next start asks the rule again.
// Covering test: test/pb1-first-start.test.ts (the rule), test/pb1-first-start-ui.test.ts (the steps).
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { FirstStartCtx, firstStartDue, useOrg, useStore } from '../shared/model';

const FirstStartDialog = lazy(async () => ({ default: (await import('../features/first-start')).FirstStartDialog }));
const Bring = lazy(async () => ({ default: (await import('./FirstStartBring')).FirstStartBring }));

/** Mount once inside the store, the office context and the navigation (Shell does). */
export function FirstStartProvider({ children }: { children?: ReactNode }) {
  const { state } = useStore();
  const { org } = useOrg();
  const [open, setOpen] = useState(false);
  const decided = useRef(false);
  useEffect(() => {
    if (decided.current || !org) return;
    decided.current = true;
    if (firstStartDue(state, org)) setOpen(true);
  }, [org, state]);
  const show = useCallback(() => setOpen(true), []);
  return (
    <FirstStartCtx.Provider value={show}>
      {children}
      {open && (
        <Suspense fallback={null}>
          <FirstStartDialog
            onClose={() => setOpen(false)}
            bring={
              <Suspense fallback={null}>
                <Bring />
              </Suspense>
            }
          />
        </Suspense>
      )}
    </FirstStartCtx.Provider>
  );
}
