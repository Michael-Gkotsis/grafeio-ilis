// The page «Αναλύσεις» mounted on the real engine with the helpers a test presses it with.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { AppState } from '../../src/shared/domain';
import type { AnalysisSheet } from '../../src/shared/ipc/analysis';
import { TableviewScreen } from '../../src/renderer/pages/tableview';
import { mockApi } from '../../src/renderer/shared/api/mockApi';
import { mockTableRun, mockTableWho } from '../../src/renderer/shared/api/tableviewMock';
import { ScopeCtx, StoreCtx, type ScopeValue } from '../../src/renderer/shared/model';
import { ToastProvider } from '../../src/renderer/shared/ui';
import { fakeState } from '../fixtures';
import { withSamples } from './sample-views';
import { StatefulNav } from './stateful-nav';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
export const TODAY = '2026-12-22';
let root: Root | null = null;
let host: HTMLElement | null = null;

export const setUp = () => {
  (window as unknown as { matchMedia: unknown }).matchMedia = (q: string) => ({
    matches: false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
  });
};
export const tearDown = () => {
  if (root) act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
};

const flush = async () => {
  await act(async () => new Promise((r) => setTimeout(r, 5)));
};
export const $ = <T extends Element = HTMLElement>(sel: string) => document.body.querySelector<T>(sel);
export const $$ = (sel: string) => [...document.body.querySelectorAll<HTMLElement>(sel)];
export const text = (sel?: string) => (sel ? $(sel) : document.body)?.textContent ?? '';
export const byText = (sel: string, t: string) => $$(sel).find((e) => e.textContent?.includes(t));
export const press = async (el: Element | null | undefined) => {
  if (!el) throw new Error('nothing to press');
  await act(async () => {
    (el as HTMLElement).focus?.();
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await flush();
};
export const key = async (k: string, el: Element = document.activeElement!) => {
  await act(async () => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
  });
  await flush();
};
export const type = async (el: Element | null, value: string) => {
  if (!el) throw new Error('nothing to type into');
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => {
    set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await flush();
};
/** Opens the list of a `Select` by its name and picks the option with this exact text. */
export const pick = async (name: string, option: string) => {
  await press($(`[aria-label="${name}"]`));
  const item = $$('.ui-dd__pop [role="option"]').find((o) => o.textContent === option);
  await press(item);
};
/** The rows of «Περισσότερα» that open a panel. */
const MORE: Record<string, string> = { filters: 'Φίλτρα…', sort: 'Ταξινόμηση…', compare: 'Σύγκριση…' };
/** Opens a panel: its button of the bar, else «Περισσότερα», else a tab of the four questions. */
export const open = async (tab: string) => {
  const tool = $(`.tv__tool[data-tool="${tab}"]`);
  if (tool) return press(tool);
  if (MORE[tab]) {
    await press($('.tv__moremenu .more__btn'));
    return press(byText('.tv__moremenu .more__item', MORE[tab]));
  }
  if (!$('.tv__tabs')) await press($('.tv__tool[data-tool="cols"]'));
  return press($(`#tv-tab-${tab}`));
};
export const heads = () => $$('.tv__heads .tv__h').map((e) => e.textContent);
/** The names of the soldier lines, without the group lines. */
export const people = () => $$('tbody tr[data-key]:not(.tv__r--group) .tv__rh').map((e) => e.textContent);
/** The box of the column list with this name. */
export const tick = (name: string) =>
  $$('.tv__col label.tv__tick')
    .find((l) => l.textContent === name)
    ?.querySelector('input') ?? null;

export async function show(params?: Record<string, unknown>, given?: AppState) {
  const state = given ?? fakeState(20);
  // the app has no view of its own: the page opens on the sample views, kept as views of the user
  withSamples(state);
  const sheets: { title: string; list: AnalysisSheet[] }[] = [];
  (window as unknown as { api: unknown }).api = {
    ...mockApi(),
    tableRun: async (s: never, def: never, when: never) => mockTableRun(state, s, def, when),
    tableWho: (s: never, def: never, row: string, col: string, when: never) =>
      mockTableWho(state, s, def, row, col, when),
    exportAnalysis: async (title: string, list: AnalysisSheet[]) => {
      sheets.push({ title, list });
      return { ok: true, file: '/x/a.xlsx' };
    },
  };
  /** The commands the page sent. */
  const sent: unknown[] = [];
  const run = async (cmd: unknown) => {
    sent.push(cmd);
    return state;
  };
  const store = { state, today: TODAY, tomorrow: '2026-12-23', audit: [], run };
  const scope: ScopeValue = {
    office: null,
    all: null,
    loading: false,
    setScope() {},
    notice: null,
    closeNotice() {},
  };
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root?.render(
      React.createElement(
        StoreCtx.Provider,
        { value: store as never },
        React.createElement(
          ScopeCtx.Provider,
          { value: scope },
          React.createElement(
            ToastProvider,
            null,
            React.createElement(StatefulNav, { start: params }, React.createElement(TableviewScreen)),
          ),
        ),
      ),
    );
  });
  await flush();
  return { state, sheets, sent };
}
