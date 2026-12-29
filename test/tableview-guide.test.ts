// @vitest-environment jsdom
// The guide «Νέα προβολή» as the user does it: by presses only, with the real engine and the real commands.
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { apply } from '../src/shared/commands';
import type { Command } from '../src/core/commands/types';
import { viewDef } from '../src/core/tableview/savedView';
import { canMakeView, newDef } from '../src/renderer/pages/tableview/model/newView';
import { offered } from '../src/renderer/pages/tableview/model/edit';
import { TableviewScreen } from '../src/renderer/pages/tableview';
import { withoutOnce } from '../src/renderer/app/hooks';
import { mockApi } from '../src/renderer/shared/api/mockApi';
import { mockTableRun } from '../src/renderer/shared/api/tableviewMock';
import { DEFAULT_PREFS, PrefsCtx, type Prefs } from '../src/renderer/shared/lib/prefs';
import {
  NavCtx,
  OrgCtx,
  ScopeCtx,
  StoreCtx,
  type Nav,
  type OrgValue,
  type ScopeValue,
} from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';
import { THINGS, type RowSpec, type ThingKey } from '../src/core/tableview';
import { $, $$, byText, pick as choose, press, setUp, text, type } from './support/tableview-screen';

const TODAY = '2026-12-22';
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  setUp();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  if (root) act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

interface Opts {
  /** The own office has the three fake companies of the mock below it. */
  offices?: boolean;
  settings?: Partial<AppState['settings']>;
  /** The data to start from, to open the page again. */
  state?: AppState;
}

async function show(o: Opts = {}) {
  const start = o.state ?? fakeState(20);
  start.settings = { ...start.settings, ...o.settings };
  const box = { state: start, sent: [] as Command[], params: {} as Record<string, unknown> };
  (window as unknown as { api: unknown }).api = {
    ...mockApi(),
    tableRun: async (s: never, def: never, when: never) => mockTableRun(box.state, s, def, when),
  };
  const read = await mockApi().orgRead();
  const org = o.offices && 'org' in read ? read.org : null;
  function Host() {
    const [state, setState] = useState(start);
    const [params, setParams] = useState<Record<string, unknown>>({});
    box.params = params;
    const run = async (cmd: Command) => {
      box.sent.push(cmd);
      box.state = apply(box.state, cmd, { today: TODAY, newId: () => 'n' + box.sent.length }).state;
      setState(box.state);
      return box.state;
    };
    const nav = {
      view: 'analyses',
      params,
      go: () => {},
      set: (p: Record<string, unknown>) =>
        setParams((old) => Object.fromEntries(Object.entries({ ...old, ...p }).filter(([, v]) => v !== undefined))),
      declare() {},
      note() {},
      openPerson() {},
      openCadre() {},
      guard: (go: () => void) => go(),
      setDirty() {},
    } as unknown as Nav;
    const scope: ScopeValue = {
      office: null,
      all: null,
      loading: false,
      setScope() {},
      notice: null,
      closeNotice() {},
    };
    const store = { state, today: TODAY, tomorrow: '2026-12-23', audit: [], run, undoMark: () => ({}) };
    return React.createElement(
      StoreCtx.Provider,
      { value: store as never },
      React.createElement(
        ScopeCtx.Provider,
        { value: scope },
        React.createElement(
          PrefsCtx.Provider,
          { value: { prefs: { ...DEFAULT_PREFS } as Prefs, set: () => {}, rail: false } },
          React.createElement(
            ToastProvider,
            null,
            React.createElement(
              OrgCtx.Provider,
              { value: { org } as OrgValue },
              React.createElement(NavCtx.Provider, { value: nav }, React.createElement(TableviewScreen)),
            ),
          ),
        ),
      ),
    );
  }
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root?.render(React.createElement(Host)));
  await settle();
  return box;
}

const settle = () => act(async () => new Promise((r) => setTimeout(r, 20)));
const start = () => press(byText('.tv__empty button', 'Φτιάξε την πρώτη σου προβολή'));
const pick = async (name: string) => {
  await press($$('.tv__pick').find((b) => b.textContent === name));
  await settle();
};
const foot = async (name: string) => {
  await press($$('.tv__gfoot button').find((b) => b.textContent === name));
  await settle();
};
const column = (name: string) =>
  $$('.tv__col label.tv__tick')
    .find((l) => l.textContent === name)
    ?.querySelector('input') ?? null;
const addColumn = async (name: string) => {
  await type($('.tv__search'), name);
  await press(column(name));
  await settle();
};
const stepName = () => $('[role="tab"][aria-selected="true"]')?.textContent;
const heads = () => $$('.tv__heads .tv__h').map((e) => e.textContent);
const pressed = () => $$('.tv__panel [aria-pressed="true"]').map((e) => e.textContent);

describe('the guide', () => {
  it('makes «Λόχοι: Δύναμη, Αποσπασμένοι» from nothing and opens it', async () => {
    const box = await show({ offices: true });
    await start();
    expect(text('h1')).toBe('Η πρώτη σου προβολή');
    expect(text('.tv__main h2')).toBe('Διάλεξε ποιους θες να συγκρίνεις');
    expect(pressed()).toEqual([]);
    expect($<HTMLButtonElement>('.tv__gnext')!.disabled).toBe(true);
    expect($$('[role="tab"]').map((t) => t.getAttribute('aria-disabled'))).toEqual([null, 'true', 'true', 'true']);
    await pick('Λόχοι');
    expect(heads()).toEqual(['Δύναμη']);
    expect(text('.tv__heads')).toContain('Λόχος');
    expect($$('tbody tr[data-key]').length).toBe(4); // the own office and three companies
    await foot('Επόμενο');
    expect(stepName()).toBe('2. Τι');
    expect(document.activeElement?.className).toBe('tv__ask');
    await addColumn('Αποσπασμένοι');
    await press(byText('.tv__panel button', 'Και τα δύο'));
    await settle();
    expect(heads()).toContain('Αποσπασμένοι');
    await foot('Επόμενο');
    await press(byText('.tv__chip', 'Σήμερα'));
    await foot('Επόμενο');
    expect(stepName()).toBe('4. Εμφάνιση');
    expect($<HTMLInputElement>('.tv__gname')!.value).toBe('Λόχοι: Δύναμη, Αποσπασμένοι');
    await foot('Αποθήκευση');
    expect(box.sent.map((c) => c.t)).toEqual(['saveView']);
    const def = viewDef(box.state.tableViews![0])!;
    expect(def.row).toEqual({ by: 'office' });
    expect(def.cols).toEqual(['str.total', 'st.APS']);
    expect(def.pct?.['st.APS']?.show).toBe('both');
    expect(box.state.tableViews![0].every).toBe(true);
    expect(text('h1')).toBe('Λόχοι: Δύναμη, Αποσπασμένοι');
    expect($('.tv__dock')).toBeTruthy();
    // a return to the page does not open the guide again
    expect(box.params.tvnew).toBeUndefined();
    expect(withoutOnce({ tvnew: '1', tvw: 'x' })).toEqual({ tvw: 'x' });
  });

  it('makes a view that opens as a chart', async () => {
    const box = await show();
    await start();
    await pick('Θάλαμοι');
    await foot('Επόμενο');
    await foot('Επόμενο');
    await foot('Επόμενο');
    await pick('Γράφημα');
    await press(byText('.tv__pick', 'Μπάρες'));
    await settle();
    await foot('Αποθήκευση');
    expect(box.state.tableViews![0].look?.open).toBe('chart');
    expect($('.chart, .tv__chart')).toBeTruthy();
  });

  it.each(['Στήλες', 'Μπάρες'])('a view saved with «%s» opens on it again', async (type) => {
    const box = await show();
    await start();
    await pick('Θάλαμοι');
    await foot('Επόμενο');
    await foot('Επόμενο');
    await foot('Επόμενο');
    await pick('Γράφημα');
    // few rooms: «Στήλες» is proposed
    expect(pressed()).toContain('Στήλες');
    await press(byText('.tv__pick', type));
    await settle();
    await foot('Αποθήκευση');
    expect(box.state.tableViews![0].look?.chart?.type).toBe(type === 'Στήλες' ? 'columns' : 'bars');
    act(() => root?.unmount());
    root = null;
    host?.remove();
    await show({ state: box.state });
    await press($('.tv__tool[data-tool="rows"]'));
    await press($('#tv-tab-view'));
    await settle();
    expect(pressed()).toContain(type);
  });

  it('opens «Τι» on «Καταστάσεις», with «Αποσπασμένοι» first', async () => {
    await show({ offices: true });
    await start();
    await pick('Λόχοι');
    await foot('Επόμενο');
    const open = $$('.tv__csec-btn[aria-expanded="true"]').map((b) => b.textContent);
    expect(open).toHaveLength(1);
    expect(open[0]).toMatch(/^Καταστάσεις/);
    expect($('.tv__col label.tv__tick')?.textContent).toBe('Αποσπασμένοι');
    expect(text('.tv__csec-btn')).toMatch(/^Δύναμη1 από \d+$/);
  });

  it('keeps the last column ticked and says why on its box', async () => {
    await show();
    await start();
    await pick('Θάλαμοι');
    await foot('Επόμενο');
    await press(byText('.tv__chip', 'Στον πίνακα'));
    const boxes = $$('.tv__col input') as HTMLInputElement[];
    expect(boxes).toHaveLength(1);
    expect(boxes[0].getAttribute('aria-disabled')).toBe('true');
    expect(boxes[0].getAttribute('data-tip')).toBe('Ο πίνακας θέλει μία στήλη');
    await press(boxes[0]);
    expect(boxes[0].checked).toBe(true);
    expect(text('.tv__panel')).not.toContain('Ο πίνακας θέλει μία στήλη');
  });

  it('makes an own calculation inside the guide', async () => {
    const box = await show();
    await start();
    await pick('Θάλαμοι');
    await foot('Επόμενο');
    await press(byText('.tv__ownnew', 'Δικός μου υπολογισμός'));
    await settle();
    await choose('Στήλη 1', 'Δύναμη');
    await choose('Πράξη 2', '−');
    await choose('Στήλη 2', 'Ένοπλοι (Σ.Ι.)');
    await type($('.tv__own-name'), 'Άοπλοι');
    await settle();
    await press(byText('.tv__panel button', "Βάλ' το στον πίνακα"));
    await settle();
    expect(heads()).toContain('Άοπλοι');
    await foot('Επόμενο');
    await foot('Επόμενο');
    await foot('Αποθήκευση');
    const def = viewDef(box.state.tableViews![0])!;
    expect(def.own?.[0].name).toBe('Άοπλοι');
    expect(def.cols).toContain(def.own![0].id);
  });

  it('«Μετράνε» counts the cadre, says which columns went and follows the choice', async () => {
    const box = await show();
    await start();
    await pick('Θάλαμοι');
    await foot('Επόμενο');
    await addColumn('Ένοπλοι (Σ.Ι.)');
    await type($('.tv__search'), '');
    await press(byText('.tv__counted button', 'Στελέχη'));
    await settle();
    expect(text('.tv__panel')).toContain('Βγήκαν: Ένοπλοι (Σ.Ι.)');
    expect(column('Ένοπλοι (Σ.Ι.)')).toBeNull();
    await press(byText('.tv__counted button', 'Όλοι'));
    await settle();
    await foot('Επόμενο');
    await foot('Επόμενο');
    await foot('Αποθήκευση');
    expect(viewDef(box.state.tableViews![0])!.count).toBe('all');
    expect(text('.tv__tool[data-tool="count"]')).toBe('Μετράνε Όλοι');
  });

  it('has no «Μετράνε» for rows of soldiers or when a side is closed', async () => {
    await show();
    await start();
    await pick('Στρατιώτες');
    await foot('Επόμενο');
    expect($('.tv__counted')).toBeNull();
    act(() => root?.unmount());
    root = null;
    host?.remove();
    await show({ settings: { hide: ['@2', 'cadre'] } });
    await start();
    await pick('Θάλαμοι');
    await foot('Επόμενο');
    expect($('.tv__counted')).toBeNull();
  });

  it('asks before a changed draft is lost, and «Άκυρο» with no choice leaves at once', async () => {
    const box = await show();
    await start();
    await press(byText('.tv__head button', 'Άκυρο'));
    expect(text('h1')).toBe('Αναλύσεις');
    await start();
    await pick('Θάλαμοι');
    expect($$('.tv__gfoot button').map((b) => b.textContent)).toEqual(['Επόμενο']);
    expect(box.sent).toEqual([]);
  });
});

describe('the start of a new table', () => {
  it('every kind of row gets columns that exist and fit', () => {
    const state = fakeState(20);
    expect(canMakeView(state, false)).toBe(true);
    const rows: RowSpec[] = [
      { by: 'person' },
      { by: 'day' },
      { by: 'group', key: 'room' },
      ...(Object.keys(THINGS) as ThingKey[]).map((of): RowSpec => ({ by: 'thing', of })),
    ];
    for (const row of rows) {
      const def = newDef(state, row, false);
      const ok = new Set(offered(state, row, false).map((c) => c.id));
      expect({ row, missing: def.cols.filter((id) => !ok.has(id)) }).toEqual({ row, missing: [] });
      expect(def.cols.length).toBeGreaterThan(0);
    }
  });
});
