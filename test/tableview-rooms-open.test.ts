// @vitest-environment jsdom
// «Άνοιξέ το στις Αναλύσεις» of «Θάλαμοι» › «Πίνακας»: the link, and the new table it opens on the page.
//
// Covering for: src/renderer/pages/rooms/ui/CoverTab.tsx, src/renderer/pages/tableview/model/roomsTable.ts.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { AppState } from '../src/shared/domain';
import type { SavedView } from '../src/core/tableview/savedView';
import { TableviewScreen } from '../src/renderer/pages/tableview';
import { mockApi } from '../src/renderer/shared/api/mockApi';
import { mockTableRun, mockTableWho } from '../src/renderer/shared/api/tableviewMock';
import { DEFAULT_PREFS, PrefsCtx } from '../src/renderer/shared/lib/prefs';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { SAMPLE_VIEWS } from './support/sample-views';
import { StatefulNav } from './support/stateful-nav';
import { roomPlan, world } from './support/room-world';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2027-01-01';
let root: Root | null = null;

beforeAll(() => {
  (window as unknown as { matchMedia: unknown }).matchMedia = (q: string) => ({
    matches: false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
  });
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  act(() => root?.unmount());
  document.body.innerHTML = '';
  root = null;
});

const flush = async () => {
  await act(async () => new Promise((r) => setTimeout(r, 5)));
};
const press = async (label: string) => {
  const b = [...document.querySelectorAll('button')].find((e) => e.textContent === label);
  if (!b) throw new Error('no button ' + label);
  await act(async () => b.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  await flush();
};
const title = () => document.querySelector('h1')?.textContent ?? '';

async function show(views: SavedView[]) {
  const state: AppState = { ...world([1, 1, 2], { roomPlans: [roomPlan('r1', 1, 2, 2)] }), tableViews: views };
  (window as unknown as { api: unknown }).api = {
    ...mockApi(),
    tableRun: async (s: never, def: never, when: never) => mockTableRun(state, s, def, when),
    tableWho: (s: never, def: never, r: string, c: string, when: never) => mockTableWho(state, s, def, r, c, when),
  };
  const store = { state, today: TODAY, tomorrow: '2027-01-02', audit: [], undoMark: () => null };
  const tree = React.createElement(
    ToastProvider,
    null,
    React.createElement(StatefulNav, { start: { tvrooms: '1' } }, React.createElement(TableviewScreen)),
  );
  const host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () =>
    root?.render(
      React.createElement(
        StoreCtx.Provider,
        { value: store as never },
        React.createElement(PrefsCtx.Provider, { value: { prefs: DEFAULT_PREFS, set: () => {}, rail: false } }, tree),
      ),
    ),
  );
  await flush();
}

describe('the table of the θάλαμοι on «Αναλύσεις»', () => {
  it('opens as a new table with no saved view, to be saved only under a new name', async () => {
    await show([]);
    expect(title()).toContain('Θάλαμοι');
    expect(document.querySelector('table')?.textContent).toContain('Θάλαμος 1');
    const labels = [...document.querySelectorAll('button')].map((b) => b.textContent);
    expect(labels).toContain('Αποθήκευση ως…');
    expect(labels).not.toContain('Αποθήκευση');
    expect(labels).not.toContain("Πάρ' το πίσω");
    // the line «Χωρίς θάλαμο» is not one more θάλαμος
    const foot = [...document.querySelectorAll('tr')].at(-1)?.textContent ?? '';
    expect(document.querySelector('.tv__dock-n')?.textContent).toBe(foot.match(/Σύνολο (\d+ θάλαμοι?ς?)/)?.[1]);
  });

  it('never writes over the saved view, which comes back with «Πάρ’ το πίσω»', async () => {
    const view = { id: 'v1', name: 'Ο πίνακάς μου', def: SAMPLE_VIEWS[0].def, at: TODAY, share: 'mine' as const };
    await show([view]);
    expect(title()).toContain('Θάλαμοι');
    const labels = [...document.querySelectorAll('button')].map((b) => b.textContent);
    expect(labels).not.toContain('Αποθήκευση');
    await press("Πάρ' το πίσω");
    expect(title()).toContain('Ο πίνακάς μου');
  });
});
