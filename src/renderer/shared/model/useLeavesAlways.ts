// «Γράφε τις πάντα»: turns the section «Άδειες στο 3. Άδειες» of the ΗΚΑΙ on for all days.
//
// Purpose: `useLeavesAlways` returns `always()`, one undoable `setSettings` (the same path as the switches of
//   «Ενότητες της ΗΚΑΙ») and a toast. Used by the ΗΚΑΙ screen and by the screen «Χάρτης…» of the ΗΚΑΙ.
// Does NOT: change the choice of one day (`setHkaiLv`) or draw anything.
// Owner layer: renderer/shared/model. Why: two screens need the same action, and features may not import pages.
// Covering test: test/hkai-leaves-closed.test.ts.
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
