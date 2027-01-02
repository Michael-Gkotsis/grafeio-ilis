// The tab of «Υπηρεσίες», held by the page around the body (L4.3).
//
// Purpose: `GuardTabCtx` (the tab and its setter, given by `GuardScreen`) and `poolTab` (the tabs that read the men of the
//   offices below: «Θέσεις» and «Έλεγχος»).
// Does NOT: hold the state itself (GuardScreen does) or lay the pools over the state (shared/model/PoolStore.tsx).
// Owner layer: renderer/pages/guard. Why: the other tabs set up the unit's OWN men and rules; on the plain state they redraw
//   after a command exactly as fast as before the levels (bench:ui).
// Covering test: test/levels-pool-screens.test.ts.
import { createContext } from 'react';

/** The tab and its setter; null = `useGuardBase` keeps its own (a body drawn alone, tests). */
export const GuardTabCtx = createContext<readonly [string, (tab: string) => void] | null>(null);

/** The tabs that show the seats with the men of the offices below. */
export const poolTab = (tab: string): boolean => tab === 'posts' || tab === 'check' || tab === 'camp';
