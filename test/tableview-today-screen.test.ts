// @vitest-environment jsdom
// «Από τις Αναλύσεις» on «Σήμερα» and «⋯» of the page «Αναλύσεις», on the real engine and the real commands:
// add, show as chart, width, move, remove, undo, open, hidden states, and how a view opens.
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { TodayAnalyses } from '../src/renderer/app/TodayAnalyses';
import { TableviewScreen } from '../src/renderer/pages/tableview';
import { DEFAULT_PREFS, PrefsCtx, type Prefs } from '../src/renderer/shared/lib/prefs';
import { mockApi } from '../src/renderer/shared/api/mockApi';
import { mockTableRun, mockTableWho } from '../src/renderer/shared/api/tableviewMock';
import { NavCtx, ScopeCtx, StoreCtx, type Nav, type ScopeValue } from '../src/renderer/shared/model';
import { fnsNext } from '../src/renderer/shared/lib/functions';
import { ToastProvider } from '../src/renderer/shared/ui';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';
import { sampleView, withSamples } from './support/sample-views';
import { $, $$, byText, press, setUp, text } from './support/tableview-screen';

const TODAY = '2026-12-22';
let root: Root | null = null;
let host: HTMLElement | null = null;
/** The store of the running screen: its state, the commands it got and «Αναίρεση». */
let app: { state: () => AppState; sent: Command[]; undo: () => Promise<void> };
let went: [string, unknown][] = [];
let prefsNow: Prefs = DEFAULT_PREFS;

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
  settings?: Partial<AppState['settings']>;
  readOnly?: boolean;
  page?: 'today' | 'analyses';
  params?: Record<string, unknown>;
  views?: AppState['tableViews'];
}

function Harness({ start, opts }: { start: AppState; opts: Opts }) {
  const [state, setState] = useState(start);
  const [past] = useState<AppState[]>([]);
  const [params, setParams] = useState<Record<string, unknown>>(opts.params ?? {});
  const [sent] = useState<Command[]>([]);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  prefsNow = prefs;
  let now = state;
  const run = async (c: Command) => {
    const r = apply(now, c, { today: TODAY, newId: () => 'n' + sent.length });
    sent.push(c);
    past.push(now);
    now = r.state;
    setState(r.state);
    return r.state;
  };
  app = {
    state: () => state,
    sent,
    undo: async () => act(async () => setState(past.pop()!)),
  };
  const nav = {
    view: opts.page ?? 'home',
    params,
    go: (view: string, p?: unknown) => went.push([view, p]),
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
    office: opts.readOnly ? ({ id: 'o1', name: '1ος' } as never) : null,
    all: null,
    loading: false,
    setScope() {},
    notice: null,
    closeNotice() {},
  };
  const store = { state, today: TODAY, tomorrow: '2026-12-23', audit: [], run };
  const Page = opts.page === 'analyses' ? TableviewScreen : TodayAnalyses;
  return React.createElement(
    StoreCtx.Provider,
    { value: store as never },
    React.createElement(
      ScopeCtx.Provider,
      { value: scope },
      React.createElement(
        PrefsCtx.Provider,
        { value: { prefs, set: (k, v) => setPrefs((p) => ({ ...p, [k]: v })), rail: false } },
        React.createElement(
          ToastProvider,
          null,
          React.createElement(NavCtx.Provider, { value: nav }, React.createElement(Page)),
        ),
      ),
    ),
  );
}

const wait = (check: () => unknown) =>
  vi.waitFor(
    async () => {
      await act(async () => new Promise((r) => setTimeout(r, 5)));
      if (!check()) throw new Error('waiting');
    },
    { timeout: 4000 },
  );

async function show(opts: Opts = {}) {
  went = [];
  const state = fakeState(20);
  state.settings = { ...state.settings, ...opts.settings };
  if (opts.views) state.tableViews = opts.views;
  else withSamples(state);
  (window as unknown as { api: unknown }).api = {
    ...mockApi(),
    tableRun: async (s: never, def: never, when: never) => mockTableRun(app.state(), s, def, when),
    tableWho: (s: never, def: never, row: string, col: string, when: never) =>
      mockTableWho(app.state(), s, def, row, col, when),
  };
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root?.render(React.createElement(Harness, { start: state, opts })));
  await act(async () => new Promise((r) => setTimeout(r, 10)));
}

const cards = () => $$('.tvt__card').map((c) => c.dataset.view);
const chosen = () => app.state().settings.todayViews;
const addButton = () => byText('.tvt__top button', '+ Πρόσθεσε προβολή');
const line = (name: string) => $$('.tvt__line').find((l) => l.querySelector('label')?.textContent === name)!;
const tickLine = (name: string) => press(line(name).querySelector('input'));
const menu = async (card: string, row: string) => {
  await press($(`.tvt__card[data-view="${card}"] .tvdots button`));
  await press($$('.more__row, [role^="menuitem"]').find((b) => b.textContent?.startsWith(row)));
};
const two = {
  todayViews: [
    { id: 'today-rooms', show: 'table' as const },
    { id: 'month-duty-rooms', show: 'table' as const },
  ],
};

describe('the area', () => {
  it('with nothing chosen is one line and asks nothing', async () => {
    await show();
    expect(text('.tvt')).toBe('Από τις Αναλύσεις+ Πρόσθεσε προβολή');
  });
  it('is not there in a read-only office or with «Αναλύσεις» hidden', async () => {
    await show({ readOnly: true });
    expect($('.tvt')).toBeNull();
    act(() => root?.unmount());
    root = null;
    await show({ settings: { hide: ['@2', 'analyses'] } });
    expect($('.tvt')).toBeNull();
  });
  it('adds views from the window with one command, which undo takes back', async () => {
    await show();
    await press(addButton());
    await wait(() => $('.tvt__line'));
    await tickLine('Σήμερα ανά θάλαμο');
    await tickLine('Ο μήνας μέρα με τη μέρα');
    await press(byText('.tvt__line button', 'Γράφημα'));
    await press(byText('button', 'Αποθήκευση'));
    expect(app.sent).toHaveLength(1);
    expect(chosen()).toHaveLength(2);
    await wait(() => $$('.tvt__t, .tvt__card .chart__svg').length === 2);
    expect(cards().sort()).toEqual(['month-days', 'today-rooms']);
    await app.undo();
    expect($$('.tvt__card')).toHaveLength(0);
  });
});

describe('with a closed function', () => {
  it('its views are not drawn or offered, and the window keeps them in the list', async () => {
    const own = (id: string, name: string, cols?: string[]) => {
      const s = sampleView(id);
      return { ...s, name, def: { ...s.def, cols: cols ?? s.def.cols }, at: TODAY, share: 'mine' as const };
    };
    // every column of the second view is about the duties
    const views = [own('today-rooms', 'Σήμερα ανά θάλαμο'), own('month-duty-rooms', 'Μόνο υπηρεσίες', ['pd.duty'])];
    await show({ views, settings: { ...two, hide: fnsNext({ hide: [] }, ['guard'], true) } });
    await wait(() => $$('.tvt__t').length === 1);
    expect(cards()).toEqual(['today-rooms']);
    await press(addButton());
    await wait(() => $('.tvt__line'));
    expect($$('.tvt__line').some((l) => /υπηρεσ/i.test(l.textContent ?? ''))).toBe(false);
    await tickLine('Σήμερα ανά θάλαμο');
    await press(byText('button', 'Αποθήκευση'));
    expect(chosen()).toEqual([{ id: 'month-duty-rooms', show: 'table' }]);
  });
});

describe('a card', () => {
  it('shows the table, then the chart, then the whole width: one command each', async () => {
    await show({ settings: two });
    await wait(() => $$('.tvt__t').length === 2);
    await menu('today-rooms', 'Γράφημα');
    await wait(() => $('.tvt__card[data-view="today-rooms"] .chart__svg'));
    expect(chosen()?.[0].show).toBe('chart');
    await menu('today-rooms', 'Όλο');
    expect(chosen()?.[0].wide).toBe(true);
    expect($('.tvt__card--wide')?.dataset.view).toBe('today-rooms');
    expect(app.sent.map((c) => c.t)).toEqual(['setSettings', 'setSettings']);
  });
  it('moves up and down, goes out, and undo brings it back', async () => {
    await show({ settings: two });
    await wait(() => $$('.tvt__t').length === 2);
    await menu('month-duty-rooms', 'Πιο πάνω');
    expect(cards()).toEqual(['month-duty-rooms', 'today-rooms']);
    await menu('month-duty-rooms', 'Πιο κάτω');
    expect(cards()).toEqual(['today-rooms', 'month-duty-rooms']);
    await menu('today-rooms', "Βγάλ' την");
    expect(cards()).toEqual(['month-duty-rooms']);
    await app.undo();
    expect(cards()).toEqual(['today-rooms', 'month-duty-rooms']);
  });
  it('opens the view in «Αναλύσεις» from its name', async () => {
    await show({ settings: two });
    await wait(() => $$('.tvt__t').length === 2);
    await press(byText('.tvt__name button', 'Σήμερα ανά θάλαμο'));
    expect(went).toEqual([['analyses', { tvw: 'today-rooms' }]]);
  });
});

describe('«⋯» of the page', () => {
  const dots = () => press($('.tv__look .tvdots button'));
  const row = (label: string) => $$('.tv__look [role^="menuitem"]').find((b) => b.textContent?.startsWith(label));

  it('keeps «Γράφημα» of a view from above on this PC, without a command', async () => {
    const views = [{ ...sampleView('month-duty-rooms'), at: TODAY, share: 'mine' as const, from: { office: 'u', name: 'U' } }];
    await show({ page: 'analyses', params: { tvw: 'month-duty-rooms' }, views });
    await wait(() => $('.tv__t'));
    await dots();
    await press(row('Γράφημα'));
    await wait(() => $('.tv__chart'));
    expect(app.sent).toHaveLength(0);
    expect(prefsNow.tvLook?.['month-duty-rooms']?.open).toBe('chart');
    expect(text()).not.toContain('αλλαγμένη');
  });
  it('puts the view on «Σήμερα» and takes it out, one command each', async () => {
    await show({ page: 'analyses', params: { tvw: 'month-duty-rooms' } });
    await wait(() => $('.tv__t'));
    await dots();
    await press(row('Δείξε τη στο Σήμερα'));
    expect(chosen()).toEqual([{ id: 'month-duty-rooms', show: 'table' }]);
    await dots();
    expect(row('Δείξε τη στο Σήμερα')?.getAttribute('aria-checked')).toBe('true');
    await press(row('Δείξε τη στο Σήμερα'));
    expect(chosen()).toEqual([]);
    expect(app.sent).toHaveLength(2);
  });
  it('an own view keeps the choice itself and opens as a chart', async () => {
    const own = {
      id: 'v1',
      name: 'Δική μου',
      def: {
        v: 1 as const,
        row: { by: 'group' as const, key: 'room' as const },
        cols: ['str.present'],
        period: { k: 'today' as const },
      },
      at: TODAY,
      share: 'mine' as const,
    };
    await show({ page: 'analyses', params: { tvw: 'v1' }, views: [own] });
    await wait(() => $('.tv__t'));
    await dots();
    await press(row('Γράφημα'));
    expect(app.sent.map((c) => c.t)).toEqual(['saveView']);
    expect(app.state().tableViews?.[0].look?.open).toBe('chart');
    await wait(() => $('.tv__chart'));
    await press(byText('.tv__look button', 'Πίνακας'));
    expect(app.sent).toHaveLength(1);
    await app.undo();
    expect(app.state().tableViews?.[0].look).toBeUndefined();
  });
});
