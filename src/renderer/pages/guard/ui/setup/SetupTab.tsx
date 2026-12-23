// The tab «Ρύθμιση» of «Υπηρεσίες»: the rows of the old hub of Ρυθμίσεις › Υπηρεσίες, and the part a row opens.
// Purpose: `SetupTab` draws the rows (a sentence, «Τώρα: …» and «Άνοιξε ›») or, when the route parameter `gset` names a
//   part, the line «‹ Υπηρεσίες › Ρύθμιση › part» over that part: the services of the unit, the rules, the hours or the
//   holidays. At the bottom a note says where these settings were and a link opens «Υπηρεσίες στελεχών».
// Does NOT: change a setting (every row only opens; the cards save with their own commands) or hold state.
// Owner layer: renderer/pages/guard (moved from pages/settings by PA.6b, mockups B16 B17 B18, Michael 15/12).
//   Why: the setup of the duties lives next to the seats; leaving with unsaved changes asks first (`requestLeave`).
// Covering test: test/pa6b-guard-setup.test.ts, test/ux-duty-hub.test.ts.
import { requestLeave } from '../../../../shared/lib/pending';
import { settingShown } from '../../../../shared/lib/sectionRules';
import { useNav, useStore } from '../../../../shared/model';
import { BackLine, GoLink, SettingList, SettingRow } from '../../../../shared/ui';
import { HUB_ROWS, hubNow, hubText } from '../../model/setup/dutyHub';
import { BlocksCard } from './BlocksCard';
import { HolidaysCard } from './HolidaysCard';
import { RulesPage } from './RulesPage';

/** The parts a row opens, [route value of `gset`, label of the last step of the line]. */
export const SETUP_PARTS: [string, string][] = [
  ['blocks', 'Οι υπηρεσίες της μονάδας'],
  ['rules', 'Κανόνες υπηρεσιών'],
  ['order', 'Κανόνες υπηρεσιών'],
  ['hours', 'Ώρες'],
  ['hol', 'Αργίες'],
];

/** Props of {@link SetupTab}. */
export interface SetupTabProps {
  /** Open another tab of the screen (`posts`, `who`, `skips`, `check`, `sistat`). */
  onTab: (tab: string) => void;
  /** Open the dialog of the permanent Λ/Υ-Δ/Υ. */
  onFixed: () => void;
}

/** The sentence under the rows: where these settings were before. */
const MOVED_NOTE =
  'Όλα αυτά ήταν στις Ρυθμίσεις › Υπηρεσίες. Τώρα είναι εδώ, δίπλα στις θέσεις. Η αναζήτηση των Ρυθμίσεων τα βρίσκει ακόμα.';

/** The rows of the tab. */
function Rows({ onTab }: { onTab: (tab: string) => void }) {
  const nav = useNav();
  const { state } = useStore();
  const rows = HUB_ROWS.filter((r) => !('gtab' in r.go)).filter(
    (r) => !('view' in r.go) || settingShown(state.settings, 'cadreDuty'),
  );
  return (
    <SettingList>
      <SettingRow
        title="Οδηγός υπηρεσιών"
        text="Νέο σετ υπηρεσιών ή πολλές νέες υπηρεσίες με τη σειρά, με έλεγχο του εντύπου στο τέλος."
        action="Άνοιξε ›"
        onClick={() => nav.set({ svcwiz: '1' })}
      />
      {rows.map((r) => {
        const words = hubText(r, state.settings);
        return (
          words && (
            <SettingRow
              key={r.key}
              title={words.title}
              text={words.text}
              now={hubNow(r.key, state)}
              onClick={() =>
                requestLeave(() => {
                  if ('gset' in r.go) nav.set({ gset: r.go.gset });
                  else if ('view' in r.go) nav.go(r.go.view, r.go.params);
                  else onTab(r.go.gtab);
                })
              }
            />
          )
        );
      })}
    </SettingList>
  );
}

/** The tab «Ρύθμιση». */
export function SetupTab({ onTab, onFixed }: SetupTabProps) {
  const nav = useNav();
  const { state } = useStore();
  const part = SETUP_PARTS.find(([k]) => k === nav.params.gset);
  const toList = () => nav.set({ gset: undefined });
  if (!part) {
    return (
      <div className="stack" data-guard-setup="rows">
        <Rows onTab={onTab} />
        <p className="note guardsetup__note">{MOVED_NOTE}</p>
        {settingShown(state.settings, 'cadreDuty') && (
          <p className="note guardsetup__note">
            <GoLink view="cadre" params={{ cview: 'duty', cpart: 'groups' }}>
              Υπηρεσίες στελεχών ›
            </GoLink>
          </p>
        )}
      </div>
    );
  }
  const [key, label] = part;
  return (
    <div className="stack" data-guard-setup={key}>
      <BackLine
        steps={[
          { label: 'Υπηρεσίες', onClick: () => requestLeave(() => onTab('posts')) },
          { label: 'Ρύθμιση', onClick: () => requestLeave(toList) },
          { label },
        ]}
      />
      {key === 'blocks' ? (
        <BlocksCard />
      ) : key === 'hol' ? (
        <HolidaysCard />
      ) : (
        <RulesPage key={key} first={key} onBack={toList} onTab={onTab} onFixed={onFixed} />
      )}
    </div>
  );
}
