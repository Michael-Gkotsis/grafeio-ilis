// @vitest-environment jsdom
// «Αναλύσεις» ships no view: which view opens, the empty page, and ids of the views the app had before.
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { apply } from '../src/shared/commands';
import type { Command } from '../src/core/commands/types';
import type { SavedView } from '../src/core/tableview/savedView';
import { firstView, listViews, pickView } from '../src/renderer/pages/tableview/model/savedViews';
import { TableviewScreen } from '../src/renderer/pages/tableview';
import { TodayAnalyses } from '../src/renderer/app/TodayAnalyses';
import { mockApi } from '../src/renderer/shared/api/mockApi';
import { mockTableRun } from '../src/renderer/shared/api/tableviewMock';
import { DEFAULT_PREFS, PrefsCtx, type Prefs } from '../src/renderer/shared/lib/prefs';
import { NavCtx, ScopeCtx, StoreCtx, type Nav, type ScopeValue } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';
import { sampleView } from './support/sample-views';
import { $, $$, byText, press, setUp, text, type } from './support/tableview-screen';

const TODAY = '2026-12-22';
const GONE = ['month-days', 'today-rooms', 'month-duty-people', 'unit-today', 'gaps'];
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

const saved = (id: string, over: Partial<SavedView> = {}): SavedView => ({
  id,
  name: 'Πίνακας ' + id,
  def: sampleView('today-rooms').def,
  at: TODAY,
  share: 'mine',
  ...over,
});

interface Opts {
  views?: SavedView[];
  params?: Record<string, unknown>;
  prefs?: Partial<Prefs>;
  settings?: Partial<AppState['settings']>;
  /** The office shown: one below, all, or one direct child with its offices. Missing = the own office. */
  scope?: 'office' | 'all' | 'sub';
  today?: boolean;
}

async function show(o: Opts = {}) {
  const start = fakeState(20);
  start.settings = { ...start.settings, ...o.settings };
  if (o.views) start.tableViews = o.views;
  const box = {
    state: start,
    own: start,
    sent: [] as Command[],
    went: [] as string[],
    prefs: { ...DEFAULT_PREFS, ...o.prefs },
  };
  (window as unknown as { api: unknown }).api = {
    ...mockApi(),
    tableRun: async (s: never, def: never, when: never) => mockTableRun(box.state, s, def, when),
    // another office is shown: main writes the view to the own database
    viewCmd: async (cmd: Command) => {
      box.sent.push(cmd);
      box.own = apply(box.own, cmd, { today: TODAY, newId: () => 'n' + box.sent.length }).state;
      return { ok: true, views: box.own.tableViews ?? [] };
    },
  };
  function Host() {
    const [state, setState] = useState(start);
    const [params, setParams] = useState<Record<string, unknown>>(o.params ?? {});
    const run = async (cmd: Command) => {
      box.sent.push(cmd);
      box.state = apply(box.state, cmd, { today: TODAY, newId: () => 'n' + box.sent.length }).state;
      setState(box.state);
      return box.state;
    };
    const nav = {
      view: o.today ? 'home' : 'analyses',
      params,
      go: (view: string) => box.went.push(view),
      set: (p: Record<string, unknown>) =>
        setParams((old) => Object.fromEntries(Object.entries({ ...old, ...p }).filter(([, v]) => v !== undefined))),
      declare() {},
      note() {},
      openPerson() {},
      openCadre() {},
      guard: (go: () => void) => go(),
      setDirty() {},
    } as unknown as Nav;
    const [views, setViews] = useState<SavedView[]>();
    const child = { id: 'o1', name: '1ος' } as never;
    const scope: ScopeValue = {
      office: o.scope === 'office' ? child : null,
      all: o.scope === 'all' || o.scope === 'sub' ? [child] : null,
      ...(o.scope === 'sub' && { root: 'o1' }),
      ...(o.scope && { own: { state: start, today: TODAY } as never }),
      views,
      noteViews: setViews,
      loading: false,
      setScope() {},
      notice: null,
      closeNotice() {},
    };
    const store = { state, today: TODAY, tomorrow: '2026-12-23', audit: [], run, undoMark: () => ({}) };
    const page = React.createElement(o.today ? TodayAnalyses : TableviewScreen);
    return React.createElement(
      StoreCtx.Provider,
      { value: store as never },
      React.createElement(
        ScopeCtx.Provider,
        { value: scope },
        React.createElement(
          PrefsCtx.Provider,
          { value: { prefs: box.prefs, set: () => {}, rail: false } },
          React.createElement(ToastProvider, null, React.createElement(NavCtx.Provider, { value: nav }, page)),
        ),
      ),
    );
  }
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root?.render(React.createElement(Host)));
  await act(async () => new Promise((r) => setTimeout(r, 10)));
  return box;
}

const make = 'Φτιάξε την πρώτη σου προβολή';
const rowAct = async (name: string, what: string) => {
  await press($('.tv__view'));
  const row = $$('.tv__row').find((r) => r.querySelector('.tv__item-name')?.textContent === name)!;
  await press([...row.querySelectorAll('.tv__act')].find((b) => b.textContent === what));
};

describe('which view opens', () => {
  const list = (own: SavedView[], copy: SavedView[] = []) => listViews({ own, copy, desk: 'main', deskNames: {} });
  const above = saved('u:a', { from: { office: 'u', name: 'U' } });

  it('the chosen one, else an own one, else one from above, else none', () => {
    const all = list([above, saved('v1'), saved('v2')]);
    expect(firstView(all, 'v2')?.id).toBe('v2');
    expect(firstView(all, undefined)?.id).toBe('v1');
    expect(firstView(all, 'gone')?.id).toBe('v1');
    expect(firstView(list([above]), undefined)?.id).toBe('u:a');
    expect(firstView(list([]), undefined)).toBeUndefined();
    expect(firstView(list([], [saved('c1')]), undefined)).toBeUndefined();
    expect(firstView(list([saved('new', { def: { v: 9 } })]), 'new')).toBeUndefined();
  });

  it('the route wins; an id the app had before is as if not there', () => {
    const all = list([saved('v1'), saved('v2')]);
    expect(pickView(all, 'v2', undefined)?.id).toBe('v2');
    for (const id of GONE) expect(pickView(all, id, id)?.id).toBe('v1');
  });
});

describe('with no view', () => {
  it('the page is the title, one sentence and the button; no table, bar or dock', async () => {
    await show();
    expect(text('h1')).toBe('Αναλύσεις');
    expect(text('.tv__empty')).toContain('Δεν υπάρχει ακόμα καμία προβολή.');
    expect(byText('.tv__empty button', make)).toBeTruthy();
    for (const part of ['.tv__t', '.tv__tool', '.tv__dock', '.tv__view']) expect($(part)).toBeNull();
    expect(text()).not.toContain('Έτοιμες');
  });

  it('the stored ids of the old views say nothing and are not rewritten', async () => {
    for (const id of GONE) {
      const todayViews = [{ id, show: 'table' as const }];
      const box = await show({
        params: { tvw: id },
        prefs: { tvFirst: id, tvLook: { [id]: { open: 'chart' } } },
        settings: { todayViews },
      });
      expect(text('.tv__empty')).toContain('Δεν υπάρχει ακόμα καμία προβολή.');
      expect($('.toast, .tv__err')).toBeNull();
      expect(box.sent).toEqual([]);
      expect(box.state.settings.todayViews).toEqual(todayViews);
      act(() => root?.unmount());
      root = null;
      host?.remove();
    }
  });

  it('the button opens the guide, and the view made opens', async () => {
    const box = await show();
    await press(byText('.tv__empty button', make));
    expect(text('h1')).toBe('Η πρώτη σου προβολή');
    await press($$('.tv__pick').find((t) => t.textContent === 'Θάλαμοι'));
    await press($('#tv-tab-view'));
    await type($('.tv__gname'), 'Θάλαμοι');
    await press(byText('.tv__gfoot button', 'Αποθήκευση'));
    expect(box.sent.map((c) => c.t)).toEqual(['saveView']);
    expect(text('h1')).toContain('Θάλαμοι');
    expect($('.tv__dock')).toBeTruthy();
  });

  it.each(['office', 'all', 'sub'] as const)('the same while another office is shown (%s)', async (scope) => {
    const box = await show({ scope });
    await press(byText('.tv__empty button', make));
    expect(text('h1')).toBe('Η πρώτη σου προβολή');
    await press($$('.tv__pick').find((t) => t.textContent === 'Θάλαμοι'));
    await press($('#tv-tab-view'));
    await type($('.tv__gname'), 'Θάλαμοι');
    await press(byText('.tv__gfoot button', 'Αποθήκευση'));
    // saved to the own office; the office looked at is not written
    expect(box.sent.map((c) => c.t)).toEqual(['saveView']);
    expect(box.own.tableViews?.map((v) => v.name)).toEqual(['Θάλαμοι']);
    expect(box.state.tableViews ?? []).toEqual([]);
    expect(text('h1')).toContain('Θάλαμοι');
    expect($('.tv__dock')).toBeTruthy();
    await press($('.tv__view'));
    expect(byText('.tv__switch-foot button', '+ Νέα προβολή')).toBeTruthy();
  });

  it('«Προβολές στο Σήμερα» leads to «Αναλύσεις»', async () => {
    const box = await show({ today: true, settings: { todayViews: [{ id: 'gaps', show: 'table' }] } });
    expect($$('.tvt__card')).toHaveLength(0);
    await press(byText('.tvt__top button', '+ Πρόσθεσε προβολή'));
    await vi.waitFor(async () => {
      await act(async () => new Promise((r) => setTimeout(r, 5)));
      expect(byText('.ui-dialog button', make)).toBeTruthy();
    });
    await press(byText('.ui-dialog button', make));
    expect(box.went).toEqual(['analyses']);
    expect($('.ui-dialog')).toBeNull();
    expect(box.sent).toEqual([]);
  });
});

describe('delete', () => {
  it('the last view leaves the empty page', async () => {
    const box = await show({ views: [saved('v1')] });
    await rowAct('Πίνακας v1', 'Διαγραφή');
    await press(byText('.ui-dialog button', 'Διαγραφή'));
    expect(box.state.tableViews).toEqual([]);
    expect(text('h1')).toBe('Αναλύσεις');
    expect(byText('.tv__empty button', make)).toBeTruthy();
  });

  it('the open view leaves the next own one', async () => {
    await show({ views: [saved('v1'), saved('v2')], params: { tvw: 'v2' }, prefs: { tvFirst: 'v2' } });
    await rowAct('Πίνακας v2', 'Διαγραφή');
    await press(byText('.ui-dialog button', 'Διαγραφή'));
    expect(text('.tv__view')).toBe('Πίνακας v1');
  });
});
