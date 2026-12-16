// The page «ΗΚΑΙ › Στήσιμο» (PC.6a): everything that stays the same from day to day, in five tabs, over the day's ΗΚΑΙ.
// Purpose: `HkSetupPage` is what the screen draws while the route parameter `hkset` is set: the line «‹ Στην ΗΚΑΙ της μέρας»,
//   the title, the tabs (the parameter is the tab, so a link or Ctrl+K opens the right one) and the cards of the open tab.
//   «Καταστάσεις» is new (`StatesTab`); «Στήλες», «Γραμμές», «Μπροστά σελίδα» and «Πίσω σελίδα» are lists of the parts of the
//   page (PC.6c); «Γραμμές» holds the cards that were in the folding card of the screen, unchanged inside.
// Does NOT: save anything (every card saves with its own command) or show anything in a read-only office.
// Owner layer: renderer/pages/hkai. Why: Michael 15/12 (mockup C12, Q19): «Στήσιμο» is a page of the ΗΚΑΙ, like Υπηρεσίες › Ρύθμιση.
// Covering test: test/pc6a-setup-page.test.ts.
import { HkRowsCard } from '../../../../features/hk-rows';
import { requestLeave } from '../../../../shared/lib/pending';
import { Writable, useNav, useStore } from '../../../../shared/model';
import { BackLine, Button, PageHeader, Tabs } from '../../../../shared/ui';
import { HK } from '../../../../../shared/unit';
import { HK_SET_TABS, setTabOf, setTitle } from '../../model/setupView';
import { cadreTotal } from '../../model/view';
import { CadreCard } from '../CadreCard';
import { HkOwnNote } from '../HkOwnNote';
import { BackTab } from './BackTab';
import { ColsTab } from './ColsTab';
import { FrontTab } from './FrontTab';
import { StatesTab } from './StatesTab';

/** The cards of one tab. */
function TabBody({ tab }: { tab: string }) {
  const { state } = useStore();
  if (tab === 'cols') return <ColsTab />;
  if (tab === 'rows')
    return (
      <div className="stack">
        <CadreCard warn={!cadreTotal(state)} />
        <HkRowsCard />
      </div>
    );
  if (tab === 'front') return <FrontTab />;
  if (tab === 'back') return <BackTab />;
  return <StatesTab />;
}

/** The page; the tab is the route parameter `hkset`. */
export function HkSetupPage() {
  const nav = useNav();
  const tab = setTabOf(nav.params.hkset);
  const leave = () => requestLeave(() => nav.set({ hkset: undefined }));
  return (
    <div className="hkai hkset" data-hkai-setup="">
      <BackLine steps={[{ label: 'Στην ' + HK() + ' της μέρας', onClick: leave }]} />
      <HkOwnNote />
      <PageHeader title={setTitle()} sub={'Ό,τι μένει ίδιο κάθε μέρα. Η ' + HK() + ' κάθε μέρας βγαίνει με αυτά.'} />
      <Writable>
        <Button size="sm" variant="outline" onClick={() => nav.set({ hknew: '1' })}>
          {'Νέα ' + HK() + ' από το μηδέν…'}
        </Button>
      </Writable>
      <div className="hkai__tabs">
        <Tabs
          value={tab}
          onChange={(v: string) => requestLeave(() => nav.set({ hkset: v }))}
          items={HK_SET_TABS.map(([value, label]) => ({ value, label }))}
        />
      </div>
      <Writable>
        <TabBody tab={tab} />
      </Writable>
    </div>
  );
}
