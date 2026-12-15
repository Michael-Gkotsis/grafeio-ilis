// The tab «Σ.Ι. και καταστάσεις» of «Υπηρεσίες»: who is placed where, by Σ.Ι. and by status, medical record or penalty.
// Purpose: `SistatTab` draws the line that names the set of services in force, the card of the Σ.Ι. (with the link to
//   the list «Σ.Ι. άοπλων») and the card of the statuses; the cards are the ones of Ρυθμίσεις › Υπηρεσίες (same
//   «Με λόγια / Πίνακας», same dialogs, same commands).
// Does NOT: hold state or write a setting itself (`SiCard` and `StatCard` do).
// Owner layer: renderer/pages/guard (moved from pages/settings by PA.6b, mockups B16 B17 B18, Michael 15/12).
//   Why: «Ποιος μπαίνει πού» is the rule of the seats, so it sits next to them.
// Covering test: test/pa6b-guard-setup.test.ts, test/ux-who-words.test.ts.
import { phaseName } from '../../../../../shared/domain';
import { useStore } from '../../../../shared/model';
import { GoLink } from '../../../../shared/ui';
import { SiCard } from './SiCard';
import { StatCard } from './StatCard';

/** The line over the cards (it says for which set of services the answers are). */
export const sistatLine = (setName: string): string =>
  'Ποιος μπαίνει πού. Ισχύει για το σετ υπηρεσιών ' + setName + '.';

/** The tab. */
export function SistatTab() {
  const { state } = useStore();
  return (
    <div className="stack" data-guard-setup="sistat">
      <p className="note guardsetup__note">{sistatLine(phaseName(state.settings))}</p>
      <SiCard />
      <p className="note guardsetup__note">
        Η λίστα «Σ.Ι. άοπλων» μένει στις Λίστες.{' '}
        <GoLink view="templates" params={{ tab: 'lists' }}>
          Άλλαξε τη λίστα
        </GoLink>
      </p>
      <StatCard />
    </div>
  );
}
