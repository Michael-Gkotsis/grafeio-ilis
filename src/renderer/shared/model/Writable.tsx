// The one helper of a read-only office: `useReadOnly()` and `<Writable>` (Office levels PR 1.4; the opt-in `order`, L3.5c).
//
// Purpose: while a child office is shown, a button that changes data or makes a paper leaves the screen. A screen wraps it in
//   `<Writable>…</Writable>`, or asks `useReadOnly()`; nothing else knows about the scope.
//   L3.5c: a button whose ONLY effect is a command through the store may say `<Writable order>` (or `useReadOnly('order')`): it
//   stays in the view of ONE office below, where the store turns the command into an order (app/scopeStore.ts). Never in
//   «Όλη η Μονάδα» (no one office to order) and never for a button that calls another `window.api` method (the guard blocks it).
//   Decision: the opt-in is an argument of the same hook (one function, one word), not a second hook.
// Does NOT: block the call (the guard in the preload does) or say why (the dock and the banner show `READ_ONLY`).
// Owner layer: renderer/shared/model. Why: one place, so a new screen cannot forget a button in a different way.
// Covering test: test/levels-scope.test.ts, test/levels-scope-orders.test.ts.
import type { ReactNode } from 'react';
import { useScope } from './scope';

/**
 * True while a child office or all offices together are shown (their data are copies that never change here).
 * With `'order'`: false also in the view of one office below, where a command becomes an order.
 */
export const useReadOnly = (mode?: 'order'): boolean => {
  const { office, all, below } = useScope();
  if (all !== null) return true;
  if (office === null) return false;
  // L5.5: an office two or more steps down cannot be ordered: it stays plain read only
  return mode !== 'order' || !!below;
};

/** Draws its children only when the office shown is the own office; with `order` also in the view of one office below. */
export function Writable({ children, order }: { children: ReactNode; order?: boolean }) {
  return useReadOnly(order ? 'order' : undefined) ? null : <>{children}</>;
}
