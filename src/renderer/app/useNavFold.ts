// Fold state of the menu group «Καταστάσεις»: measures the column and keeps the user's press (PA.1).
// Purpose: `useNavFold` returns `folded` and `toggle` for the group; the default comes from `fitsWindow`.
// Does NOT: save anything (the fold lives for this run of the app only: no localStorage key) or know the rows (SideNav does).
// Owner layer: renderer/app. Why: the measure needs a DOM node and the window; the rule itself is in navFold.ts.
// Covering test: test/pa1-menu-group.test.ts (the rule); the measure is looked at with `bench:ui` on 1366×698 and 1024×768.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { fitsWindow, foldAfterRoute, isFolded } from './navFold';

/** The fold of the group as the menu draws it. */
export interface NavFold {
  folded: boolean;
  /** A press on the title: folds an open group, opens a folded one, for this run of the app. */
  toggle: () => void;
}

/**
 * @param nav - the `<nav>` column; its `scrollHeight` against its `clientHeight` says if the OPEN menu needs a scroll bar
 * @param inGroup - the route is a page of the group (it opens the group when it changes)
 * @param routeKey - changes with the page the route shows (screen + tab), so the effect runs once for each change
 * @param initial - folded at the first render (a test seam; the shell never passes it)
 * @decision Michael 15/12 (card): open when the whole menu fits without a scroll bar, folded when it does not. The measure is
 *   taken from the real column, so density, letter size, zoom and the 31/34/36/38 px rows all count (a computed
 *   rows × height would not follow them). It is made in a layout effect, before the first paint, so no frame shows the
 *   wrong state. While the group is folded the last measure of the open menu is kept and compared with the new height.
 */
export function useNavFold(
  nav: RefObject<HTMLElement | null>,
  inGroup: boolean,
  routeKey: string,
  initial?: boolean,
): NavFold {
  const [user, setUser] = useState<boolean | null>(initial ?? null);
  const [fits, setFits] = useState(true);
  // the height the open menu needed the last time we saw it open
  const openNeed = useRef(0);
  const folded = isFolded(user, fits, inGroup);
  const foldedRef = useRef(folded);
  foldedRef.current = folded;
  const measure = useCallback(() => {
    const el = nav.current;
    if (!el) return;
    // folded: the open height is not on the screen, so keep the last one; open: read it now
    if (!foldedRef.current || openNeed.current === 0) openNeed.current = el.scrollHeight;
    setFits(fitsWindow({ needed: openNeed.current, available: el.clientHeight }));
  }, [nav]);
  useLayoutEffect(measure, [measure]);
  useEffect(() => {
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure]);
  // a route into the group opens it; also after the first render when the app starts on one of its pages
  useLayoutEffect(() => {
    setUser((before) => foldAfterRoute(before, inGroup));
  }, [routeKey]);
  const toggle = useCallback(() => setUser(!foldedRef.current), []);
  return { folded, toggle };
}
