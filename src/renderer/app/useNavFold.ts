// Fold state of the menu groups that fold («Καταστάσεις», «Χαρτιά και υλικό»): measures the column and keeps the presses.
// Purpose: `useNavFold` returns `folded` and `toggle` for each group; the default comes from `fitsWindow`.
// Does NOT: save anything (the fold lives for this run of the app only: no localStorage key) or know the rows (SideNav does).
// Owner layer: renderer/app. Why: the measure needs a DOM node and the window; the rule itself is in navFold.ts.
// Covering test: test/pa1-menu-group.test.ts (the rule); the measure is looked at with `bench:ui` on 1366×698 and 1024×768.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { fitsWindow, foldAfterRoute, isFolded } from './navFold';

/** The fold of one group as the menu draws it. */
export interface NavFold {
  folded: boolean;
  /** A press on the title: folds an open group, opens a folded one, for this run of the app. */
  toggle: () => void;
}

/**
 * @param nav - the `<nav>` column; its `scrollHeight` against its `clientHeight` says if the OPEN menu needs a scroll bar
 * @param here - for each folding group (by its label): the route is a page of the group (it opens the group when it changes)
 * @param routeKey - changes with the page the route shows (screen + tab), so the effect runs once for each change
 * @param initial - folded at the first render (a test seam; the shell never passes it)
 * @returns the fold of each group of `here`, by the same label
 * @decision Michael 15/12 (card): open when the whole menu fits without a scroll bar, folded when it does not. The measure is
 *   taken from the real column, so density, letter size, zoom and the 31/34/36/38 px rows all count (a computed
 *   rows × height would not follow them). It is made in a layout effect, before the first paint, so no frame shows the
 *   wrong state. «The whole menu» is the menu with EVERY group open, so its height is read only while none is folded and
 *   is kept and compared with the new height after that.
 */
export function useNavFold(
  nav: RefObject<HTMLElement | null>,
  here: Readonly<Record<string, boolean>>,
  routeKey: string,
  initial?: boolean,
): (label: string) => NavFold {
  const [user, setUser] = useState<Readonly<Record<string, boolean | null>>>({});
  const [fits, setFits] = useState(true);
  // the height the whole menu needed the last time we saw every group open
  const openNeed = useRef(0);
  const folded = (label: string) => isFolded(user[label] ?? initial ?? null, fits, here[label]);
  const foldedRef = useRef(folded);
  foldedRef.current = folded;
  const labels = useRef(Object.keys(here));
  const measure = useCallback(() => {
    const el = nav.current;
    if (!el) return;
    // a folded group: the full height is not on the screen, so keep the last one; all open: read it now
    if (openNeed.current === 0 || !labels.current.some((l) => foldedRef.current(l))) openNeed.current = el.scrollHeight;
    setFits(fitsWindow({ needed: openNeed.current, available: el.clientHeight }));
  }, [nav]);
  useLayoutEffect(measure, [measure]);
  useEffect(() => {
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure]);
  // a route into a group opens it; also after the first render when the app starts on one of its pages
  useLayoutEffect(() => {
    setUser((before) => {
      const next = labels.current.map((l) => [l, foldAfterRoute(before[l] ?? initial ?? null, !!here[l])] as const);
      // the same object when nothing changes, so a change of page does not draw the menu a second time
      const changed = next.some(([l, value]) => value !== (before[l] ?? initial ?? null));
      return changed ? Object.fromEntries(next) : before;
    });
  }, [routeKey]);
  return (label) => ({
    folded: folded(label),
    toggle: () => setUser((before) => ({ ...before, [label]: !foldedRef.current(label) })),
  });
}
