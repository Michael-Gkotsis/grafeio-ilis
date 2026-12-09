// The one helper of a read-only office: `useReadOnly()` and `<Writable>` (Office levels PR 1.4).
//
// Purpose: while a child office is shown, a button that changes data or makes a paper leaves the screen. A screen wraps it in
//   `<Writable>…</Writable>`, or asks `useReadOnly()`; nothing else knows about the scope.
// Does NOT: block the call (the guard in the preload does) or say why (the dock and the banner show `READ_ONLY`).
// Owner layer: renderer/shared/model. Why: one place, so a new screen cannot forget a button in a different way.
// Covering test: test/levels-scope.test.ts.
import type { ReactNode } from 'react';
import { useScope } from './scope';

/** True while a child office or all offices together are shown (their data are copies that never change here). */
export const useReadOnly = (): boolean => {
  const { office, all } = useScope();
  return office !== null || all !== null;
};

/** Draws its children only when the office shown is the own office. */
export function Writable({ children }: { children: ReactNode }) {
  return useReadOnly() ? null : <>{children}</>;
}
