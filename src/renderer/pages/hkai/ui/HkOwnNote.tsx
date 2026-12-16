// The line «Η ΗΚΑΙ βγαίνει από το έντυπο «…»» (PC.6d3): shown when a ΗΚΑΙ table of «Έντυπα» comes out instead of the app's ΗΚΑΙ.
//
// Purpose: `HkOwnNote` (an info `NextStep`): «Άλλαξε» opens the wizard in edit mode (`hknew` = the form id) and «Πίσω στην ΗΚΑΙ της
//   εφαρμογής» clears `settings.hkaiOwn` with ONE `setSettings` (one undo). `short` = the line of the day screen, with no buttons
//   but «Άλλαξε».
// Does NOT: show anything when `hkOwnFormOf` gives no form, or change the form itself.
// Owner layer: renderer/pages/hkai. Why: the same line sits on «Στήσιμο» and under the header of the ΗΚΑΙ of the day.
// Covering test: test/pc6d3-ui.test.ts.
import { hkOwnFormOf } from '../../../../core/hkai/hkOwnForm';
import { HK } from '../../../../shared/unit';
import { Writable, useNav, useStore } from '../../../shared/model';
import { Button, NextStep } from '../../../shared/ui';

/** The line, or nothing. */
export function HkOwnNote({ short = false }: { short?: boolean }) {
  const { state, run } = useStore();
  const nav = useNav();
  const form = hkOwnFormOf(state.settings);
  if (!form) return null;
  const back = () =>
    run(
      {
        t: 'setSettings',
        settings: { hkaiOwn: undefined },
        text: 'Η ' + HK() + ' βγαίνει ξανά με το έντυπο της εφαρμογής',
      },
      false,
    );
  return (
    <NextStep
      tone="info"
      title={'Η ' + HK() + ' βγαίνει από το έντυπο «' + form.name + '».'}
      actions={
        <Writable>
          <Button size="sm" variant="outline" onClick={() => nav.set({ hknew: form.id })}>
            Άλλαξε
          </Button>
          {!short && (
            <Button size="sm" variant="outline" onClick={back}>
              {'Πίσω στην ' + HK() + ' της εφαρμογής'}
            </Button>
          )}
        </Writable>
      }
    />
  );
}
