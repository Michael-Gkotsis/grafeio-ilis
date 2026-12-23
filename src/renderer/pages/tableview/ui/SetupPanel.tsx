// «Ρύθμιση του πίνακα»: the five tabs of the one side panel.
//
// Purpose: `SetupPanel` = the tab row (arrow keys) and the body of the open tab.
// Does NOT: keep the changes (model/useSetup.ts) or ask for the table.
// Owner layer: renderer/pages/tableview.
// Why: one place for rows, columns, filters, order and period; a change shows in the table beside it at once.
// Covering test: test/tableview-setup.test.ts.
import { type KeyboardEvent, useRef } from 'react';
import { MAX_OWN_ROWS } from '../../../../core/tableview';
import { Button } from '../../../shared/ui';
import type { SetupKey, TableviewModel } from '../model/useTableview';
import type { Shown } from '../model/useTable';
import { Panel } from './Panel';
import { CompareTab } from './setup/CompareTab';
import { ColsTab } from './setup/ColsTab';
import { FiltersTab } from './setup/FiltersTab';
import { PeriodTab } from './setup/PeriodTab';
import { RowsTab } from './setup/RowsTab';
import { SortTab } from './setup/SortTab';

const TABS: { id: SetupKey; label: string }[] = [
  { id: 'rows', label: 'Γραμμές' },
  { id: 'cols', label: 'Στήλες' },
  { id: 'filters', label: 'Φίλτρα' },
  { id: 'sort', label: 'Ταξινόμηση' },
  { id: 'period', label: 'Περίοδος' },
];

const STEP: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };

/** Props of `SetupPanel`. */
export interface SetupPanelProps {
  tab: SetupKey;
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

/** The button under a tab that makes something of the user's own. */
function footOf(m: TableviewModel, tab: SetupKey) {
  if (tab === 'cols') return <Button onClick={() => m.open({ k: 'own' })}>+ Δική μου στήλη</Button>;
  if (tab !== 'rows' || m.def.cmp) return false;
  const full = (m.def.ownRows?.length ?? 0) >= MAX_OWN_ROWS;
  const word = m.def.turned ? 'στήλη' : 'γραμμή';
  return (
    <Button
      onClick={() => m.open({ k: 'ownRow' })}
      disabled={full}
      why={full ? 'Ως ' + MAX_OWN_ROWS + ' δικές σου ' + (m.def.turned ? 'στήλες' : 'γραμμές') : ''}
    >
      {'+ Δική μου ' + word}
    </Button>
  );
}

/** The panel. */
export function SetupPanel({ tab, m, shown }: SetupPanelProps) {
  const body = () => {
    // why the key: what is open or typed in a tab belongs to one view and one row kind
    const key = m.view.id + m.def.row.by;
    if (tab === 'cols') return <ColsTab key={key} m={m} />;
    if (tab === 'rows') return <RowsTab key={key} m={m} />;
    if (tab === 'filters') return <FiltersTab key={key} m={m} shown={shown} />;
    if (tab === 'sort') return <SortTab key={key} m={m} />;
    return <PeriodTab key={key} m={m} shown={shown} />;
  };
  // the comparison is its own panel: it has no tab row
  if (tab === 'compare')
    return (
      <Panel title="Σύγκριση" className="tv__panel--setup" onClose={m.close}>
        <CompareTab key={m.view.id} m={m} />
      </Panel>
    );
  return (
    <Panel
      title="Ρύθμιση του πίνακα"
      className="tv__panel--setup"
      onClose={m.close}
      tabs={<TabRow tab={tab} open={(id) => m.open({ k: 'setup', tab: id })} />}
      foot={footOf(m, tab)}
    >
      <div role="tabpanel" aria-labelledby={'tv-tab-' + tab}>
        {body()}
      </div>
    </Panel>
  );
}
