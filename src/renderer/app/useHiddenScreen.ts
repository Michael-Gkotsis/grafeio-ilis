// What happens when something asks to open a screen hidden in «Ρυθμίσεις › Οθόνες και καρτέλες».
// Purpose: `useHiddenScreen()` returns the callback the router calls instead of opening a hidden screen: a message
//   with the button «Άνοιξε τη», which shows the screen again (one `setSettings`, with undo).
// Does NOT: decide what is hidden (shared/lib/shown.ts) or move to the screen (useRouter.ts).
// Owner layer: renderer/app. Why: ported from main #421 (`hidRef` in app.ts); kept out of Shell for its size.
// Covering test: test/shown.test.ts.
import { useCallback, useRef } from 'react';
import { hideNext } from '../shared/lib/shown';
import { useStore } from './store';
import { useScope } from '../shared/model';
import { useToast } from '../ui';
import { screenName } from './routes';
import type { ScreenId } from './screenId';

/** The router's `onHidden`: stable, and it reads the latest settings when the button is pressed. */
export function useHiddenScreen(): (view: ScreenId) => void {
  const { state, run } = useStore();
  const toast = useToast();
  const { office, all } = useScope();
  const away = office !== null || all !== null;
  const latest = useRef({ settings: state.settings, run, toast, away });
  latest.current = { settings: state.settings, run, toast, away };
  return useCallback((view: ScreenId) => {
    const name = screenName(view);
    // a child office shows only a few screens: nothing to switch on, the own office has them
    if (latest.current.away) {
      latest.current.toast({ text: 'Η οθόνη «' + name + '» δεν φαίνεται όταν βλέπεις άλλο γραφείο.' });
      return;
    }
    latest.current.toast({
      text: 'Η οθόνη «' + name + '» είναι κρυφή. Ρυθμίσεις › Οθόνες και καρτέλες',
      actions: [
        {
          label: 'Άνοιξε τη',
          fn: () => {
            const t = 'εμφάνιση οθόνης «' + name + '»';
            const { settings, run: runNow } = latest.current;
            runNow({ t: 'setSettings', settings: { hide: hideNext(settings, view, false) }, text: t }, t);
          },
        },
      ],
    });
  }, []);
}
