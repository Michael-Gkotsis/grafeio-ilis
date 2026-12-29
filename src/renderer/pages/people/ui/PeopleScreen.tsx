// «Δυναμολόγιο»: three tabs, the soldiers list, the «Ημερολόγιο κωλυομένων» and the «Ημερολόγιο μήνα» (main #434).
// Purpose: `PeopleScreen`, route `people`; the tab is the route param `ptab` (`imer`, `cal` or the list).
// Does NOT: hold the list state (model/usePeople.ts), the rules (model/view.ts) or the rows (ui/PersonRow.tsx).
// Owner layer: renderer/pages/people. Why: moved verbatim from screens/people.ts (Phase 6); htm became TSX with the same
//   markup, text nodes, keys and hook order.
// Covering test: test/screens-main.test.ts, test/layout-fit.test.ts, test/ux-names.test.ts, test/notes.test.ts,
//   test/people-page-view.test.ts.
import { strengthOn } from '../../../../core/duty/indexes';
import { useNav, useStore } from '../../../shared/model';
import { Tabs } from '../../../shared/ui';
import { pickTab, shownTabs } from '../../../shared/lib/shown';
import { StrengthOfficeRow } from '../../../widgets/office-row';
import { ImerTab } from './ImerTab';
import { MonthCalView } from './MonthCalView';
import { PeopleList } from './PeopleList';

/** The «Δυναμολόγιο» page. */
export function PeopleScreen() {
  const { state, today } = useStore();
  const nav = useNav();
  // a hidden tab (Ρυθμίσεις › Λειτουργίες) opens the first shown one
  const tab = pickTab(
    state.settings,
    'people',
    nav.params.ptab === 'imer' || nav.params.ptab === 'cal' ? nav.params.ptab : 'list',
  );
  return (
    <div>
      <StrengthOfficeRow date={today} />
      <div style={{ marginBottom: '14px' }}>
        <Tabs
          value={tab}
          onChange={(v: string) => nav.set({ ptab: v === 'imer' || v === 'cal' ? v : undefined })}
          items={shownTabs(state.settings, 'people', [
            { value: 'list', label: 'Λίστα (' + strengthOn(state, today).length + ')' },
            { value: 'imer', label: 'Ημερολόγιο κωλυομένων' },
            { value: 'cal', label: 'Ημερολόγιο μήνα' },
          ])}
        />
      </div>
      {tab === 'imer' ? <ImerTab /> : tab === 'cal' ? <MonthCalView /> : <PeopleList />}
    </div>
  );
}
