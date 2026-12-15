// The «Καταστάσεις» screen: everything that is a person's status, in five tabs.
// Purpose: `StatusesPage` draws the header, the tabs «Ιατρικά · Ποινές · Άδειες · Αιτήσεις · Κινήσεις» with their counts, and the
//   widget of the open tab.
// Does NOT: list or edit anything itself (widgets/status-lists and widgets/requests do), or know ΗΚΑΙ or the
//   Ημερήσια Διαταγή (they have their own menu items).
// Owner layer: renderer/pages/statuses. Why: the ΗΚΑΙ screen carried these tabs; the ΗΚΑΙ is now only the report
//   (Michael 9/11, direction B). The route id stays `records`, so Alt+6 still opens it.
// Covering test: test/statuses-page.test.ts.
import { useMemo } from 'react';
import { personMap } from '../../../../shared/rules';
import { useNowMin } from '../../../shared/lib/clock';
import { useNav, useStore } from '../../../shared/model';
import { PageHeader, Tabs, useMedia } from '../../../shared/ui';
import { pickTab, shownTabs } from '../../../shared/lib/shown';
import { LeavesTab, RecordList } from '../../../widgets/status-lists';
import { MovesTab } from '../../../widgets/moves-list';
import { RequestsTab } from '../../../widgets/requests';
import { STATUS_TITLE, statusCounts, statusTab, statusTabItems, type StatusTab } from '../model/view';

/** The widget of the open tab. Each keeps its own sub-tabs in its own route param (`recTab`, `punTab`, `leaveTab`, `movePhase`). */
function tabBody(tab: StatusTab) {
  if (tab === 'pun') return <RecordList mode="pun" />;
  if (tab === 'leave') return <LeavesTab />;
  if (tab === 'req') return <RequestsTab />;
  if (tab === 'kin') return <MovesTab />;
  return <RecordList mode="med" />;
}

/**
 * The hub. The open tab is the route param `stTab`; the menu rows open it.
 * @decision Michael 15/12 (mockups B1–B7, PA.1): on a desktop the side menu has a row for each kind, so the page shows the
 *   title of that kind and no row of five tabs; the phone has no such menu and keeps «Καταστάσεις» with its tabs.
 */
export function StatusesPage() {
  const { state, today } = useStore();
  const nav = useNav();
  const now = useNowMin();
  const pm = useMemo(() => personMap(state.people), [state.people]);
  const counts = useMemo(
    () => statusCounts(state, pm, today, now),
    [state.statuses, state.requests, state.settings.lists, pm, today, now],
  );
  // a hidden tab (Ρυθμίσεις › Οθόνες και καρτέλες) opens the first shown one
  const tab = pickTab(state.settings, 'records', statusTab(nav.params.stTab)) as StatusTab;
  const phone = useMedia('(max-width: 767px)');
  return (
    <div>
      {phone ? (
        <>
          <PageHeader title="Καταστάσεις" sub="Ιατρικά, ποινές, άδειες και αιτήσεις όλων, σε ένα μέρος" />
          <div className="statuses__tabs">
            <Tabs
              value={tab}
              onChange={(v) => nav.set({ stTab: v })}
              items={shownTabs(state.settings, 'records', statusTabItems(counts))}
            />
          </div>
        </>
      ) : (
        <PageHeader title={STATUS_TITLE[tab]} />
      )}
      {tabBody(tab)}
    </div>
  );
}
