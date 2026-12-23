// What happens when something asks to open a closed screen («Ρυθμίσεις › Λειτουργίες»).
// Purpose: `useHiddenScreen()` returns the callback the router calls instead of opening a hidden screen. In the own
//   office nothing happens and no message shows (a key, an old link: the app stays where it is); in the view of another
//   office a message says that the screen does not show there.
// Does NOT: decide what is hidden (shared/lib/shown.ts) or move to the screen (useRouter.ts).
// Owner layer: renderer/app. Why: a closed function is not named (@decision Michael 23/12).
// Covering test: test/closed-palette.test.ts.
import { useCallback, useRef } from 'react';
import { useScope } from '../shared/model';
import { useToast } from '../ui';
import { screenName } from './routes';
import type { ScreenId } from './screenId';

/** The router's `onHidden`: stable. */
export function useHiddenScreen(): (view: ScreenId) => void {
  const toast = useToast();
  const { office, all } = useScope();
  const away = office !== null || all !== null;
  const latest = useRef({ toast, away });
  latest.current = { toast, away };
  return useCallback((view: ScreenId) => {
    // a child office shows only a few screens: nothing to switch on, the own office has them
    if (latest.current.away)
      latest.current.toast({
        text: 'Η οθόνη «' + screenName(view) + '» δεν φαίνεται όταν βλέπεις άλλο γραφείο.',
      });
  }, []);
}
