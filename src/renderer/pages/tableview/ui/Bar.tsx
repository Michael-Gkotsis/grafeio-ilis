// The bar above the table: «Πίνακας | Γράφημα», then who, what, when, and «Περισσότερα».
//
// Purpose: `Bar`. Each button says what is set now; a filter or an order that is on has its own button too.
// Does NOT: change the table itself (turning it is the corner button of the table, ui/TurnButton.tsx).
// Owner layer: renderer/pages/tableview.
// Why: the table can be read without opening anything.
// Covering test: test/tableview-setup.test.ts.
import { useRef } from 'react';
import { countWhy } from '../../../../core/tableview';
import { sidesOf } from '../../../shared/lib/functions';
import { useStore } from '../../../shared/model';
import { Button, MoreMenu } from '../../../shared/ui';
import { filterWords, rowWords, sortWords } from '../model/barWords';
import { useOfficeWords } from '../model/officeWords';
import { countConds } from '../../../features/table-conds';
import { COUNT_WORDS } from '../model/countWords';
import { periodLabel } from '../model/period';
import { PER_WORDS } from '../model/splitGrid';
import type { SetupKey, TableviewModel } from '../model/useTableview';
import type { Shown } from '../model/useTable';
import { ChartSwitch } from './chart/ChartSwitch';

interface Entry {
  tab: SetupKey;
  label: string;
  value: string;
  /** A second button that opens the same tab has a name of its own. */
  key?: 'count';
}

/** The buttons of the bar. When the table is turned, the words of who and what change places. */
function useEntries(m: TableviewModel): Entry[] {
  const office = useOfficeWords();
  const { state, today } = useStore();
  const { def } = m;
  const turned = !!def.turned;
  const who: Entry = {
    tab: 'rows',
    label: turned ? 'Στήλες' : 'Γραμμές',
    value: rowWords(def, m.allOffices, state, office),
  };
  const what: Entry = { tab: 'cols', label: turned ? 'Γραμμές' : 'Στήλες', value: String(def.cols.length) };
  const count: Entry = { tab: 'cols', label: 'Μετράνε', value: COUNT_WORDS[def.count ?? 'soldiers'], key: 'count' };
  const countable = sidesOf(state.settings) === 'all' && !countWhy(def);
  const when: Entry = {
    tab: 'period',
    label: 'Πότε',
    value: periodLabel(def.period, today) + (def.split ? ' · ' + PER_WORDS[def.split.step] : ''),
  };
  // periods are in the headings of a comparison of periods
  return [
    who,
    what,
    ...(countable ? [count] : []),
    ...(def.cmp?.by === 'period' ? [] : [when]),
    ...(countConds(def) ? [{ tab: 'filters' as const, label: 'Φίλτρα', value: filterWords(def) }] : []),
    // a comparison has its own order
    ...(def.sort && !def.cmp
      ? [{ tab: 'sort' as const, label: 'Ταξινόμηση', value: sortWords(state, def, office) }]
      : []),
  ];
}

/** «Περισσότερα»: filters, order and comparison. */
function More({ m }: { m: TableviewModel }) {
  const box = useRef<HTMLSpanElement>(null);
  const openIt = (tab: SetupKey) => () => {
    // why: the menu row goes away, so the focus returns to the button of the menu when the panel closes
    box.current?.querySelector<HTMLElement>('.more__btn')?.focus();
    m.open({ k: 'setup', tab });
  };
  const row = (key: SetupKey, label: string) => ({ key, label, onClick: openIt(key) });
  return (
    <span ref={box} className="tv__moremenu">
      <MoreMenu
        name="Περισσότερα του πίνακα"
        sections={[
          {
            key: 'more',
            rows: [
              row('filters', 'Φίλτρα…'),
              ...(m.def.cmp ? [] : [row('sort', 'Ταξινόμηση…'), row('compare', 'Σύγκριση…')]),
            ],
          },
        ]}
      />
    </span>
  );
}

/** The bar; nothing to set on a unit with no soldiers. */
export function Bar({ m, empty, shown }: { m: TableviewModel; empty: boolean; shown: Shown | null }) {
  const entries = useEntries(m);
  const open = m.panel?.k === 'setup' ? m.panel.tab : null;
  if (empty) return null;
  return (
    <div className="tv__tools">
      <ChartSwitch m={m} shown={shown} />
      {entries.map((e) => {
        // while comparing, the rows are the compared things
        const tab = m.def.cmp && e.tab === 'rows' ? 'compare' : e.tab;
        return (
          <Button
            key={e.key ?? e.tab}
            variant="outline"
            className="tv__tool"
            data-tool={e.key ?? e.tab}
            aria-expanded={e.key ? undefined : open === tab}
            onClick={() => m.toggle(tab)}
          >
            {e.label} <b>{e.value}</b>
            <span className="tv__chev" aria-hidden="true" />
          </Button>
        );
      })}
      <More m={m} />
    </div>
  );
}
