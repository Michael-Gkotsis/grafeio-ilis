// What a status page hands to the list widget it hosts (PA.2).
// Purpose: the type `ListExtras`, the optional prop of `RecordList`, `LeavesTab` and `MovesTab`.
// Does NOT: hold state or decide what the extras are; the page (pages/statuses) builds them.
// Owner layer: renderer/shared/lib. Why: the page draws the tiles «Ενεργές τώρα» and the cadre rows around the list, and a
//   widget may not import a page; both import this type.
// Covering test: test/pa2-who-screen.test.ts.
import type { ReactNode } from 'react';

/** Everything is optional: a widget with no extras draws exactly what it drew before PA.2. */
export interface ListExtras {
  /** Drawn between the inner tabs and the search box. */
  top?: ReactNode;
  /** Drawn after the list. */
  below?: ReactNode;
  /** True = no search box, kind chips or list of soldiers (the cadre rows or a line replace them). */
  hideList?: boolean;
  /** Only the soldiers whose kind label is this one (the list «Ισχύουν τώρα» only); '' or missing = all. */
  kind?: string;
}
