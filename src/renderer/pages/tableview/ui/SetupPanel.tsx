// The four questions of the left panel («Ποιους», «Τι», «Πότε», «Εμφάνιση»), and the panels of «Περισσότερα».
//
// Purpose: `SetupPanel` = the tab row (arrow keys) and the body of the open tab; «Φίλτρα», «Ταξινόμηση» and
//   «Σύγκριση» are panels of their own.
// Does NOT: keep the changes (model/useSetup.ts) or ask for the table. The four bodies take only the table
//   (model/hand.ts), so a guide can show them one after the other.
// Owner layer: renderer/pages/tableview.
// Why: one place, at the left of the table; a change shows in the table beside it at once.
// Covering test: test/tableview-setup.test.ts.
import { type KeyboardEvent, useRef } from 'react';
import type { SetupKey, TableviewModel } from '../model/useTableview';
import { handOf } from '../model/hand';
import type { Shown } from '../model/useTable';
import { Panel } from './Panel';
import { CompareTab } from './setup/CompareTab';
import { ColsTab } from './setup/ColsTab';
import { FiltersTab } from './setup/FiltersTab';
import { LookTab } from './setup/LookTab';
import { PeriodTab } from './setup/PeriodTab';
import { RowsTab } from './setup/RowsTab';
import { SortTab } from './setup/SortTab';

const TABS: { id: SetupKey; label: string }[] = [
  { id: 'rows', label: 'Ποιους' },
  { id: 'cols', label: 'Τι' },
  { id: 'period', label: 'Πότε' },
  { id: 'view', label: 'Εμφάνιση' },
];

/** The titles of the panels that have no tab row. */
const ALONE: Partial<Record<SetupKey, string>> = { filters: 'Φίλτρα', sort: 'Ταξινόμηση', compare: 'Σύγκριση' };

const STEP: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };

/** Props of `SetupPanel`. */
export interface SetupPanelProps {
  tab: SetupKey;
  /** Opened by «+ Στήλη» / «+ Γραμμή». */
  add?: boolean;
  m: TableviewModel;
  shown: Shown | null;
}

function TabRow({ tab, open }: { tab: SetupKey; open: (id: SetupKey) => void }) {
  const row = useRef<HTMLDivElement>(null);
  const onKeyDown = (e: KeyboardEvent) => {
    const step = STEP[e.key];
    if (!step) return;
    e.preventDefault();
    const at = (TABS.findIndex((t) => t.id === tab) + step + TABS.length) % TABS.length;
    open(TABS[at].id);
    row.current?.querySelectorAll<HTMLElement>('[role="tab"]')[at].focus();
  };
  return (
    <div className="tv__tabs" role="tablist" aria-label="Τι ρυθμίζεις" ref={row}>
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          id={'tv-tab-' + t.id}
          className="tv__tab"
          aria-selected={t.id === tab}
          tabIndex={t.id === tab ? 0 : -1}
          onClick={() => open(t.id)}
          onKeyDown={onKeyDown}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** The body of one of the four questions. */
function Question({ tab, m, shown }: SetupPanelProps) {
  const hand = handOf(m, shown);
  // why the key: what is open or typed in a tab belongs to one view and one row kind
  const key = m.view.id + m.def.row.by;
  if (tab === 'rows') return <RowsTab key={key} hand={hand} onEditRow={(id) => m.open({ k: 'ownRow', id })} />;
  if (tab === 'cols') return <ColsTab key={key} hand={hand} onOwn={(id) => m.open({ k: 'own', id })} />;
  if (tab === 'view') return <LookTab key={key} hand={hand} chart={m.chart} viewId={m.view.id} />;
  return <PeriodTab key={key} hand={hand} />;
}

/** The panel. */
export function SetupPanel(props: SetupPanelProps) {
  const { tab, add, m, shown } = props;
  const alone = ALONE[tab];
  if (alone)
    return (
      <Panel title={alone} className="tv__panel--setup" onClose={m.close}>
        {tab === 'compare' && <CompareTab key={m.view.id} m={m} />}
        {tab === 'filters' && <FiltersTab key={m.view.id + m.def.row.by} m={m} shown={shown} />}
        {tab === 'sort' && <SortTab key={m.view.id + m.def.row.by} m={m} />}
      </Panel>
    );
  return (
    <Panel
      title={add ? 'Πρόσθεσε ' + (m.def.turned ? 'γραμμή' : 'στήλη') : 'Ρύθμιση του πίνακα'}
      className="tv__panel--setup"
      onClose={m.close}
      tabs={<TabRow tab={tab} open={(id) => m.open({ k: 'setup', tab: id })} />}
    >
      <div role="tabpanel" aria-labelledby={'tv-tab-' + tab}>
        <Question {...props} />
      </div>
    </Panel>
  );
}
