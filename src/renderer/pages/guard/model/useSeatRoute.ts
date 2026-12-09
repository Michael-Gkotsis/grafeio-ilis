// «Βρες αντικαταστάτη»: the route param `gseat` opens the picker of that seat once.
// Purpose: `useSeatRoute`: when the screen opens with `{ guardDate, gseat }` (from a declaration or an approved leave),
//   it opens the group of the seat and the picker «Ποιος μπαίνει στη θέση;», then clears the param.
// Does NOT: place anybody (the picker does) or choose the day (`guardDate` does, in useGuardBase).
// Owner layer: renderer/pages/guard. Why: P-057, P-106: the button opened Υπηρεσίες on the right day but not on the seat.
// Covering test: test/pr26-requests-ui.test.ts (the route), test/guard-page-view.test.ts.
import { useEffect } from 'react';
import type { GuardBase } from './useGuardBase';
import type { GuardState } from './useGuardState';

/** @param b the base hooks of the screen @param s the small state of the screen */
export function useSeatRoute(b: GuardBase, s: GuardState): void {
  const { nav, posts } = b;
  const { setFold, setPickK } = s;
  useEffect(() => {
    const k = nav.params.gseat;
    if (!k) return;
    nav.set({ gseat: undefined });
    const post = posts.find((x) => x.k === k);
    if (!post) return;
    setFold((f) => ({ ...f, [post.block]: true }));
    setPickK(k);
  }, [nav.params.gseat, posts]); // eslint-disable-line react-hooks/exhaustive-deps
}
