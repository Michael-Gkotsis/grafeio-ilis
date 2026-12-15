// The «Ρυθμίσεις» screen: a menu of 7 groups on the left (and the overview), the sections of the open group as tabs.
// Purpose: `TemplatesScreen` (the name the routes and tests have always used), one section at a time, chosen by the
//   `tab` route parameter. Changing section with unsaved changes asks first (`requestLeave`).
// Does NOT: hold state (the open section is the route parameter) or draw a card (ui/sections/*).
// Owner layer: renderer/pages/settings. Why: moved verbatim from screens/settings.ts (Phase 6, S4); the markup, keys
//   and
//   text nodes are exactly what the htm version rendered. The section body is a plain function.
// Covering test: test/screens-settings-guide.test.ts, test/ux-names.test.ts, test/status-fix.test.ts.
import type { ReactNode } from 'react';
import { HkColsCard, HkRowsCard, TypeColsCard } from '../../../features/hk-rows';
import { UpdatesCard } from '../../../features/update';
import { requestLeave } from '../../../shared/lib/pending';
import { useNav, useStore } from '../../../shared/model';
import { BackLine, PageHeader, Tabs } from '../../../shared/ui';
import { isUnit } from '../../../../shared/mode';
import { HOME_SECTION, SET_GROUPS, groupLabel, groupOf, sectionLabel, sectionOf } from '../model/screenView';
import { useSettingsSearch } from '../model/useSettingsSearch';
import { AppearanceCard } from './sections/AppearanceCard';
import { OfficeLevelCard } from './sections/OfficeLevelCard';
import { AutoOutCard } from './sections/AutoOutCard';
import { BackupsCard } from './sections/BackupsCard';
import { BrandCard } from './sections/BrandCard';
import { ClockCard } from './sections/ClockCard';
import { DutySection } from './sections/DutySection';
import { EssoCards } from './sections/EssoCards';
import { FileNamesCard } from './sections/FileNamesCard';
import { FoldersCard } from './sections/FoldersCard';
import { HeadsSection } from './heads/HeadsSection';
import { ImportCard } from './sections/ImportCard';
import { ListsCard } from './sections/ListsCard';
import { RoomsCard } from './sections/RoomsCard';
import { CadreDutyMoved } from './sections/CadreDutyMoved';
import { AssetsCard } from './sections/AssetsCard';
import { CadreLeaveCard } from './sections/CadreLeaveCard';
import { SettingsCard } from './sections/SettingsCard';
import { SigsCard } from './sections/SigsCard';
import { SourcesView } from './sections/SourcesView';
import { templatesTab } from './sections/templatesTab';
import { XlLookCard } from './sections/XlLookCard';
import { ScreensCard } from './screens/ScreensCard';
import { settingShown } from '../../../shared/lib/shown';
import { SettingsHome, countText, settingsTotal } from './SettingsHome';
import { SettingsResults, SettingsSearchBox } from './SettingsSearch';

/** The body of one section; an unknown key is already `home`, and the last branch is «Πρότυπα εφαρμογής». */
function sectionBody(tab: string, templates: ReactNode) {
  return tab === 'unit' ? (
    <div className="stack">
      <SettingsCard />
      <OfficeLevelCard />
      <CadreLeaveCard />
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
      <HkRowsCard />
      <HkColsCard />
      <TypeColsCard />
    </div>
  ) : tab === 'rooms' ? (
    <RoomsCard />
  ) : tab === 'duty' ? (
    <DutySection />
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
  ) : (
    templates
  );
}

/** «Ρυθμίσεις»: 7 groups on the left, the sections of the open group as tabs, then the open section. */
export function TemplatesScreen() {
  const { boot, state } = useStore();
  const nav = useNav();
  // a section that serves only a hidden part hides with it (Ρυθμίσεις › Οθόνες και καρτέλες): the overview opens
  const want = sectionOf(nav.params.tab);
  const tab = settingShown(state.settings, want) ? want : HOME_SECTION;
  const home = tab === HOME_SECTION;
  const group = groupOf(tab);
  const sections = group.sections.filter((k) => settingShown(state.settings, k));
  // built on every render, used or not, exactly as before (the elements are only created, never mounted)
  const templates = templatesTab(boot);
  const search = useSettingsSearch(tab, nav.params.dsub);
  const open = (section: string, dsub?: string) =>
    requestLeave(() => {
      search.setQ('');
      nav.set({ tab: section, dsub });
    });
  return (
    <div>
      <PageHeader
        title="Ρυθμίσεις"
        sub="Η μονάδα, οι υπηρεσίες, οι λίστες, τα αρχεία Excel και τα έντυπα που συμπληρώνει η εφαρμογή."
      >
        <SettingsSearchBox s={search} />
        {home && !search.on && <span className="settings__total">{countText(settingsTotal())}</span>}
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
          {SET_GROUPS.map((g) => (
            <button
              key={g.key}
              type="button"
              className="settings__navitem"
              aria-current={!home && group.key === g.key ? 'page' : undefined}
              // a click on the open group «Υπηρεσίες» also leaves a page of its hub (UX v2 full test: it stayed on «Αργίες»)
              onClick={() =>
                home || group.key !== g.key || (g.key === 'duty' && nav.params.dsub)
                  ? open(g.sections[0] as string)
                  : search.setQ('')
              }
            >
              {groupLabel(g)}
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
                    items={sections.map((value) => ({ value, label: sectionLabel(value, isUnit(state.settings)) }))}
                  />
                </div>
              )}
              {!home && tab === 'cadreDuty' && (
                <BackLine
                  steps={[
                    { label: 'Ρυθμίσεις', onClick: () => open(HOME_SECTION) },
                    { label: 'Υπηρεσίες', onClick: () => open('duty') },
                    { label: sectionLabel(tab) },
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
