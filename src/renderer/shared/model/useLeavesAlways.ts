// «Γράφε τις πάντα»: turns the section «Άδειες στο 3. Άδειες» of the ΗΚΑΙ on for all days.
//
// Purpose: `useLeavesAlways` returns `always()`, one undoable `setSettings` (the same path as the switches of
//   «Ενότητες της ΗΚΑΙ») and a toast. Used by the ΗΚΑΙ screen and by the screen «Χάρτης…» of the ΗΚΑΙ.
// Does NOT: change the choice of one day (`setHkaiLv`) or draw anything.
// Owner layer: renderer/shared/model. Why: two screens need the same action, and features may not import pages.
// Covering test: test/hkai-leaves-closed.test.ts.
import { dm } from '../../../shared/dates';
import { hkToggle } from '../../../shared/domain';
import { HK } from '../../../shared/unit';
import { useToast } from '../ui';
import { useStore } from './store';

/** @returns `always`: true when the setting was saved. */
export function useLeavesAlways() {
  const { state, run } = useStore();
  const toast = useToast();
  const always = async (): Promise<boolean> => {
    const text = HK() + ', άνοιξε: άδειες στο 3. άδειες';
    const ok = await run(
      { t: 'setSettings', settings: { hkai: hkToggle(state.settings.hkai || {}, 'lv', true) }, text },
      false,
    );
    if (ok) toast({ text: 'Οι άδειες γράφονται πάντα στο «3. Άδειες»' });
    return !!ok;
  };
  return { always };
}

/**
 * «Γράψε τις σήμερα» from the export result: the leaves of ONE day go on the back page (`setHkaiLv`, one undo, as the
 * switch above the preview of the ΗΚΑΙ). The made file is refreshed by the automatic rewrite.
 * @returns the function `(date) => saved`
 */
export function useLeavesToday() {
  const { run } = useStore();
  const toast = useToast();
  return async (date: string): Promise<boolean> => {
    const ok = await run({ t: 'setHkaiLv', date, on: true }, false);
    if (ok) toast({ text: 'Οι άδειες γράφονται στο «3. Άδειες» της ' + dm(date) });
    return !!ok;
  };
}
