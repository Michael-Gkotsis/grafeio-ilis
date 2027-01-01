// The «Ρυθμίσεις» screen: a menu of 7 groups on the left (and the overview), the sections of the open group as tabs.
// Purpose: `TemplatesScreen` (the name the routes and tests have always used), one section at a time, chosen by the
//   `tab` route parameter. Changing section with unsaved changes asks first (`requestLeave`).
// Does NOT: hold state (the open section is the route parameter) or draw a card (ui/sections/*).
// Owner layer: renderer/pages/settings. Why: moved verbatim from screens/settings.ts (Phase 6, S4); the markup, keys
//   and
//   text nodes are exactly what the htm version rendered. The section body is a plain function.
// Covering test: test/screens-settings-guide.test.ts, test/ux-names.test.ts, test/status-fix.test.ts.
import type { ReactNode } from 'react';
import { UpdatesCard } from '../../../features/update';
import { requestLeave } from '../../../shared/lib/pending';
import { useNav, useStore } from '../../../shared/model';
import { useCardJump } from '../../../shared/model/useCardJump';
import { BackLine, PageHeader, Tabs } from '../../../shared/ui';
import { isUnit } from '../../../../shared/mode';
import { HOME_SECTION, sectionLabel, sectionOf } from '../model/screenView';
import { headerText, shownGroupLabel, shownGroups, shownSectionLabel } from '../model/settingsShown';
import { useSettingsSearch } from '../model/useSettingsSearch';
import { AppearanceCard } from './sections/AppearanceCard';
import { OfficeLevelCard } from './sections/OfficeLevelCard';
import { AutoOutCard } from './sections/AutoOutCard';
import { BackupsCard } from './sections/BackupsCard';
import { BrandCard } from './sections/BrandCard';
import { ClockCard } from './sections/ClockCard';
import { DutyMoved } from './sections/DutyMoved';
import { EssoCards } from './sections/EssoCards';
import { FileNamesCard } from './sections/FileNamesCard';
import { FoldersCard } from './sections/FoldersCard';
import { HeadsSection } from './heads/HeadsSection';
import { HkMoved } from './sections/HkMoved';
import { ImportCard } from './sections/ImportCard';
import { ListsCard } from './sections/ListsCard';
import { RoomsCard } from './sections/RoomsCard';
import { CadreDutyMoved } from './sections/CadreDutyMoved';
import { AssetsCard } from './sections/AssetsCard';
import { CadreLeaveCard } from './sections/CadreLeaveCard';
import { CadreLeaveRulesCard } from './sections/CadreLeaveRulesCard';
import { BorderCard } from './sections/BorderCard';
import { CentreCard } from './sections/CentreCard';
import { SettingsCard } from './sections/SettingsCard';
import { SigsCard } from './sections/SigsCard';
import { SourcesView } from './sections/SourcesView';
import { templatesTab } from './sections/templatesTab';
import { XlLookCard } from './sections/XlLookCard';
import { TodaySection } from './sections/today/TodaySection';
import { ScreensCard } from './screens/ScreensCard';
import { settingShown } from '../../../shared/lib/sectionRules';
import { SettingsHome, countText, settingsTotal } from './SettingsHome';
import { SettingsResults, SettingsSearchBox } from './SettingsSearch';

/** The body of one section; an unknown key is already `home`, and the last branch is «Πρότυπα εφαρμογής». */
function sectionBody(tab: string, templates: ReactNode) {
  return tab === 'unit' ? (
    <div className="stack">
      <SettingsCard />
      <CentreCard />
      <BorderCard />
      <OfficeLevelCard />
      <CadreLeaveCard />
      <CadreLeaveRulesCard />
    </div>
  ) : tab === 'heads' ? (
    <HeadsSection />
  ) : tab === 'brand' ? (
    <BrandCard />
  ) : tab === 'sigs' ? (
    <SigsCard />
  ) : tab === 'hkrows' ? (
    <div className="stack">
      <AutoOutCard />
      <HkMoved />
    </div>
  ) : tab === 'rooms' ? (
    <RoomsCard />
  ) : tab === 'duty' ? (
    <DutyMoved />
  ) : tab === 'cadreDuty' ? (
    <CadreDutyMoved />
  ) : tab === 'assets' ? (
    <AssetsCard />
  ) : tab === 'lists' ? (
    <ListsCard />
  ) : tab === 'import' ? (
    <ImportCard />
  ) : tab === 'files' ? (
    <div className="stack">
      <SourcesView />
      <FoldersCard />
    </div>
  ) : tab === 'names' ? (
    <FileNamesCard />
  ) : tab === 'excel' ? (
    <XlLookCard />
  ) : tab === 'look' ? (
    <AppearanceCard />
  ) : tab === 'backup' ? (
    <BackupsCard />
  ) : tab === 'update' ? (
    <UpdatesCard />
  ) : tab === 'esso' ? (
    <EssoCards />
  ) : tab === 'clock' ? (
    <ClockCard />
  ) : tab === 'screens' ? (
    <ScreensCard />
  ) : tab === 'today' ? (
    <TodaySection />
  ) : (
    templates
  );
}

/** «Ρυθμίσεις»: 7 groups on the left, the sections of the open group as tabs, then the open section. */
export function TemplatesScreen() {
  const { boot, state } = useStore();
  const nav = useNav();
  useCardJump();
  // a section that serves only a hidden part hides with it (Ρυθμίσεις › Λειτουργίες): the overview opens
  const want = sectionOf(nav.params.tab);
  const tab = settingShown(state.settings, want) ? want : HOME_SECTION;
  const home = tab === HOME_SECTION;
  const groups = shownGroups(state.settings);
  const group = groups.find((g) => g.sections.includes(tab)) ?? groups[0]!;
  const sections = group.sections;
  const label = (k: string) => shownSectionLabel(state.settings, k, isUnit(state.settings));
  // built on every render, used or not, exactly as before (the elements are only created, never mounted)
  const templates = templatesTab(boot, state.settings);
  const search = useSettingsSearch(tab);
  const open = (section: string) =>
    requestLeave(() => {
      search.setQ('');
      nav.set({ tab: section });
    });
  return (
    <div>
      <PageHeader title="Ρυθμίσεις" sub={headerText(state.settings)}>
        <SettingsSearchBox s={search} />
        {home && !search.on && <span className="settings__total">{countText(settingsTotal(state.settings))}</span>}
      </PageHeader>
      <div className="settings__grid">
        <nav className="settings__nav" aria-label="Ρυθμίσεις">
          <button
            type="button"
            className="settings__navitem"
            aria-current={home ? 'page' : undefined}
            onClick={() => (home ? search.setQ('') : open(HOME_SECTION))}
          >
            {sectionLabel(HOME_SECTION)}
          </button>
          {groups.map((g) => (
            <button
              key={g.key}
              type="button"
              className="settings__navitem"
              aria-current={!home && group.key === g.key ? 'page' : undefined}
              onClick={() => (home || group.key !== g.key ? open(g.sections[0] as string) : search.setQ(''))}
            >
              {shownGroupLabel(state.settings, g)}
              {g.key === 'duty' && <span className="settings__moved"> · μεταφέρθηκαν</span>}
            </button>
          ))}
        </nav>
        <div className="settings__body" ref={search.bodyRef}>
          {search.on ? (
            <SettingsResults s={search} />
          ) : (
            <>
              {!home && sections.length > 1 && group.key !== 'duty' && (
                <div className="settings__tabs">
                  <Tabs
                    value={tab}
                    onChange={(section) => tab !== section && open(section)}
                    items={sections.map((value) => ({ value, label: label(value) }))}
                  />
                </div>
              )}
              {!home && tab === 'cadreDuty' && (
                <BackLine
                  steps={[
                    { label: 'Ρυθμίσεις', onClick: () => open(HOME_SECTION) },
                    ...(settingShown(state.settings, 'duty')
                      ? [{ label: 'Υπηρεσίες', onClick: () => open('duty') }]
                      : []),
                    { label: label(tab) },
                  ]}
                />
              )}
              {home ? <SettingsHome open={open} /> : sectionBody(tab, templates)}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
