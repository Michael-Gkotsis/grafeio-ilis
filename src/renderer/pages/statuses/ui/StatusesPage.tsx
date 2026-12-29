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
import { pickShownTab, sidesOf, tabShown } from '../../../shared/lib/functions';
import { OfficeRow } from '../../../widgets/office-row';
import { RequestsTab } from '../../../widgets/requests';
import { statusOfficeCounts } from '../model/officeCounts';
import { STATUS_TITLE, phoneSub, statusCounts, statusTab, statusTabItems, type StatusTab } from '../model/view';
import { whoShown } from '../model/whoView';
import { WhoBody } from './WhoBody';
import { WhoSwitch } from './WhoSwitch';

/**
 * The widget of the open tab. Each keeps its own sub-tabs in its own route param (`recTab`, `punTab`, `leaveTab`,
 * `movePhase`). Every tab but «Αιτήσεις» (the cadre have no requests) goes through `WhoBody`, which adds the tiles and the cadre.
 */
const tabBody = (tab: StatusTab) => (tab === 'req' ? <RequestsTab /> : <WhoBody page={tab} />);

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
  // a hidden tab (Ρυθμίσεις › Λειτουργίες) opens the first shown one
  const tab = pickShownTab(state.settings, 'records', statusTab(nav.params.stTab)) as StatusTab;
  const sides = sidesOf(state.settings);
  const tabs = statusTabItems(counts).filter((t) => tabShown(state.settings, 'records', t.value));
  const phone = useMedia('(max-width: 767px)');
  const shownWho = whoShown(sides, nav.params.stWho);
  const count = useMemo(() => statusOfficeCounts(tab, shownWho, today, now), [tab, shownWho, today, now]);
  // PA.2: «Στρατιώτες / Στελέχη / Όλοι» at the top right of the head (route param `stWho`, nothing saved)
  const who =
    tab === 'req' || sides !== 'all' ? null : (
      <div className="page-head__acts">
        <WhoSwitch
          who={shownWho}
          onPick={(w) => nav.set({ stWho: w === 's' ? undefined : w })}
        />
      </div>
    );
  return (
    <div>
      {phone ? (
        <>
          <PageHeader title="Καταστάσεις" sub={phoneSub(tabs.map((t) => t.value))} />
          {who && <div className="stwho__phone">{who}</div>}
          <div className="statuses__tabs">
            <Tabs value={tab} onChange={(v) => nav.set({ stTab: v })} items={tabs} />
          </div>
        </>
      ) : (
        <PageHeader title={STATUS_TITLE[tab]}>{who}</PageHeader>
      )}
      <OfficeRow count={count} />
      {tabBody(tab)}
    </div>
  );
}
