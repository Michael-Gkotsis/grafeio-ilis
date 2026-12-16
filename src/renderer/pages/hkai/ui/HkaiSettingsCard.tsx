// The folding card «Ρυθμίσεις της ΗΚΑΙ»: the three cards that do not change from day to day, in one place.
// Purpose: `HkaiSettingsCard` holds «Στελέχη ανά βαθμό», «Κεφαλίδα της ΗΚΑΙ» and «Ενότητες της ΗΚΑΙ», unchanged inside.
//   Closed it shows one line for each (per-rank counts, the header lines, how many sections are open) and «Ισχύουν για
//   κάθε μέρα.»; it starts open only when no cadre is entered yet (the warning of «Στελέχη ανά βαθμό»).
// Does NOT: save anything (the inner cards do) or remember the fold (local state: each visit starts again).
// Owner layer: renderer/pages/hkai. Why: U13, so the work of the day is not pushed down by cards that stay the same.
// Covering test: test/screens-main.test.ts, test/hkai-view.test.ts.
import { useEffect, useRef, useState } from 'react';
import { HkHeadCard } from '../../../features/hk-rows';
import { useNav, useStore } from '../../../shared/model';
import { Card } from '../../../shared/ui';
import { HK } from '../../../../shared/unit';
import { cadreRankText, hkHeadText, hkSectionsCount } from '../model/view';
import { CadreCard } from './CadreCard';
import { HkaiSectionsCard } from './HkaiSectionsCard';

/** The card; `warn` = no cadre entered yet (starts open, and `CadreCard` shows its warning). */
export function HkaiSettingsCard({ warn }: { warn: boolean }) {
  const { state } = useStore();
  const nav = useNav();
  const [open, setOpen] = useState(warn || !!nav.params.hkset);
  const top = useRef<HTMLDivElement>(null);
  // «Ρυθμίσεις ΗΚΑΙ…» of the menu and the settings search open this card here (P-065); the mark is taken off at once
  useEffect(() => {
    if (!nav.params.hkset) return;
    nav.set({ hkset: undefined });
    setOpen(true);
    top.current?.scrollIntoView?.({ block: 'start' });
  }, [nav.params.hkset]); // eslint-disable-line react-hooks/exhaustive-deps
  const [on, all] = hkSectionsCount(state.settings);
  return (
    <div ref={top}>
      <Card
        title={'Ρυθμίσεις της ' + HK()}
        open={open}
        onToggle={() => setOpen(!open)}
        summary={
          <>
            <div>
              Στελέχη ανά βαθμό: <b>{cadreRankText(state)}</b>
            </div>
            <div>
              Κεφαλίδα: <b>{hkHeadText(state.settings)}</b>
            </div>
            <div>
              Ενότητες: <b>{on + ' από ' + all + ' ανοιχτές'}</b>
            </div>
            <div>Ισχύουν για κάθε μέρα.</div>
          </>
        }
      >
        <div className="hkai__inner">
          <CadreCard warn={warn} />
          <HkHeadCard />
          <HkaiSectionsCard />
        </div>
      </Card>
    </div>
  );
}
