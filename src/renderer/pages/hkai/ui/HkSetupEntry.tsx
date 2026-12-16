// The small entry to «ΗΚΑΙ › Στήσιμο» on the day view, and the note when no cadre is entered.
// Purpose: `HkSetupEntry` replaces the folding card «Ρυθμίσεις της ΗΚΑΙ»: one quiet line with the per-rank cadre, the header
//   lines and the open sections, and the button «Στήσιμο της ΗΚΑΙ…» (route parameter `hkset`). With no cadre entered
//   yet (`warn`) a `NextStep` says so and its button opens the tab «Γραμμές».
// Does NOT: hold a setting or a fold (the settings are on the page) or change anything.
// Owner layer: renderer/pages/hkai. Why: PC.6a (Michael 15/12, Q19): the work of the day is not pushed down by cards that stay the same.
// Covering test: test/pc6a-setup-page.test.ts, test/screens-main.test.ts.
import { Writable, useNav, useStore } from '../../../shared/model';
import { Button, NextStep } from '../../../shared/ui';
import { HK } from '../../../../shared/unit';
import { cadreRankText, hkHeadText, hkSectionsCount } from '../model/view';

/** The line and, when `warn`, the banner. */
export function HkSetupEntry({ warn }: { warn: boolean }) {
  const { state } = useStore();
  const nav = useNav();
  const [on, all] = hkSectionsCount(state.settings);
  return (
    <Writable>
      {warn && (
        <NextStep
          tone="warn"
          title="Δεν έχουν μπει ακόμα τα στελέχη ανά βαθμό"
          actions={<Button onClick={() => nav.set({ hkset: 'rows' })}>Γράψε τα στελέχη</Button>}
        >
          Γράψε πόσοι είναι σε κάθε βαθμό, ή πέρασέ τα με ονόματα στην καρτέλα «Στελέχη».
        </NextStep>
      )}
      <div className="hkai__setup-entry">
        <p className="note hkai__setup-line">
          Στελέχη: <b>{cadreRankText(state)}</b> · Κεφαλίδα: <b>{hkHeadText(state.settings)}</b> · Ενότητες:{' '}
          <b>{on + ' από ' + all + ' ανοιχτές'}</b>. Ισχύουν για κάθε μέρα.
        </p>
        <Button size="sm" variant="outline" onClick={() => nav.set({ hkset: 'st' })}>
          Στήσιμο της {HK()}…
        </Button>
      </div>
    </Writable>
  );
}
