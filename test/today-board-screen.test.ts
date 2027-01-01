// @vitest-environment jsdom
// Ρυθμίσεις › Σήμερα on the real commands: each press runs ONE command, «Αναίρεση» takes it back, drag and keyboard do the
// same, the narrow line and the read-only office. Only made-up names.
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { drawTodayPicker } from '../src/renderer/app/TodayAnalyses';
import { TodaySection } from '../src/renderer/pages/settings/ui/sections/today/TodaySection';
import { NavCtx, ScopeCtx, StoreCtx, TodayPickCtx, type Nav, type ScopeValue } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';
import { withSamples } from './support/sample-views';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-12-22';
let root: Root | null = null;
let host: HTMLElement | null = null;
let narrow = false;
let app: { state: () => AppState; sent: Command[]; undo: () => Promise<void> };
let went: [string, unknown][] = [];

beforeAll(() => {
  (window as unknown as { matchMedia: unknown }).matchMedia = (q: string) => ({
    matches: narrow && /1080|1200/.test(q),
    media: q,
    addEventListener() {},
    removeEventListener() {},
  });
});
afterEach(() => {
  if (root) act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  narrow = false;
});

function Harness({ start, readOnly }: { start: AppState; readOnly?: boolean }) {
  const [state, setState] = useState(start);
  const [past] = useState<AppState[]>([]);
  const [sent] = useState<Command[]>([]);
  let now = state;
  const run = async (c: Command) => {
    const r = apply(now, c, { today: TODAY, newId: () => 'n' + sent.length });
    sent.push(c);
    past.push(now);
    now = r.state;
    setState(r.state);
    return r.state;
  };
  app = { state: () => state, sent, undo: async () => act(async () => setState(past.pop()!)) };
  const nav = { view: 'templates', params: {}, go: (v: string, p?: unknown) => went.push([v, p]) } as unknown as Nav;
  const scope: ScopeValue = {
    office: readOnly ? ({ id: 'o1', name: '1ος' } as never) : null,
    all: null,
    loading: false,
    setScope() {},
    notice: null,
    closeNotice() {},
  };
  const store = { state, today: TODAY, tomorrow: '2026-12-23', audit: [], run };
  const h = React.createElement;
  return h(
    ToastProvider,
    null,
    h(
      StoreCtx.Provider,
      { value: store as never },
      h(
        ScopeCtx.Provider,
        { value: scope },
        h(NavCtx.Provider, { value: nav }, h(TodayPickCtx.Provider, { value: drawTodayPicker }, h(TodaySection))),
      ),
    ),
  );
}

const flush = async () => {
  await act(async () => new Promise((r) => setTimeout(r, 5)));
};
async function mount(settings: Partial<AppState['settings']> = {}, opts: { readOnly?: boolean } = {}) {
  const base = withSamples(fakeState(12));
  const start = { ...base, settings: { ...base.settings, ...settings } };
  went = [];
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root!.render(React.createElement(Harness, { start, readOnly: opts.readOnly })));
  await flush();
}
const $ = <T extends Element = HTMLElement>(sel: string) => document.body.querySelector<T>(sel);
const $$ = (sel: string) => [...document.body.querySelectorAll<HTMLElement>(sel)];
const button = (words: string, within = 'body') =>
  $$(within + ' button').find((b) => b.textContent === words || b.getAttribute('aria-label') === words) as
    | HTMLButtonElement
    | undefined;
const press = async (el: Element | null | undefined) => {
  if (!el) throw new Error('nothing to press');
  await act(async () => {
    (el as HTMLElement).focus();
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await flush();
};
const tile = (id: string) => $('[data-widget="' + id + '"]');
const order = () => $$('[data-widget]').map((b) => b.getAttribute('data-widget'));
const drag = async (from: Element, to: Element) => {
  const data = new Map<string, string>();
  const dataTransfer = { setData: (k: string, v: string) => data.set(k, v), getData: (k: string) => data.get(k) };
  await act(async () => {
    for (const [el, name] of [
      [from, 'dragstart'],
      [to, 'dragover'],
      [to, 'drop'],
    ] as const) {
      const e = new Event(name, { bubbles: true, cancelable: true });
      Object.assign(e, { dataTransfer });
      el.dispatchEvent(e);
    }
  });
  await flush();
};
const last = () => app.sent[app.sent.length - 1] as Extract<Command, { t: 'setSettings' }>;
const stored = () => app.state().settings.todayPage!;

describe('the tab «Σήμερα»', () => {
  it('opens on «Πρόσθεσε» and stores nothing', async () => {
    await mount();
    expect($('.twset__h3')!.textContent).toBe('Πρόσθεσε');
    expect(order().slice(0, 3)).toEqual(['do', 'now', 'jobs']);
    expect(button('Όπως τα έφερε η εφαρμογή')!.disabled).toBe(true);
    expect(app.sent).toEqual([]);
  });
  it('takes a widget out and back with one command each; undo takes the first one back', async () => {
    await mount();
    await press(tile('jobs'));
    await press(button('Βγάλ’ το'));
    expect(app.sent).toHaveLength(1);
    expect(last().text).toBe('Σήμερα: βγήκε «Οι δουλειές της μέρας»');
    expect(order()).not.toContain('jobs');
    expect(document.activeElement!.textContent).toBe('Πρόσθεσε');
    await press(button('Βάλ’ το: Οι δουλειές της μέρας'));
    expect(app.sent).toHaveLength(2);
    expect(order().at(-1)).toBe('jobs');
    expect($('.twset__h3')!.textContent).toBe('Οι δουλειές της μέρας');
    await app.undo();
    await app.undo();
    expect(app.state().settings.todayPage).toBeUndefined();
    expect(order().slice(0, 3)).toEqual(['do', 'now', 'jobs']);
  });
  it('moves with the buttons, keeps the focus, and greys them at the ends', async () => {
    await mount();
    await press(tile('now'));
    await press(button('▲ Πιο πριν'));
    expect(order().slice(0, 2)).toEqual(['now', 'do']);
    // it is first now: «▲» is greyed and the focus goes to the other arrow
    expect(button('▲ Πιο πριν')!.disabled).toBe(true);
    expect(document.activeElement!.textContent).toBe('▼ Πιο μετά');
    await press(document.activeElement);
    await press(document.activeElement);
    expect(order().indexOf('now')).toBe(2);
    expect(document.activeElement!.textContent).toBe('▼ Πιο μετά');
    expect(app.sent).toHaveLength(3);
  });
  it('moves a widget by drag with one command', async () => {
    await mount();
    await drag(tile('jobs')!, tile('do')!);
    expect(order().slice(0, 3)).toEqual(['jobs', 'do', 'now']);
    expect(app.sent).toHaveLength(1);
  });
  it('opens the panel at the side, and in a narrow window right under the picked widget', async () => {
    await mount();
    await press(tile('now'));
    expect($('.twset__board .twset__panel')).toBeNull();
    act(() => root!.unmount());
    host!.remove();
    narrow = true;
    await mount();
    expect($('.twset__board')!.lastElementChild!.textContent).toContain('Πρόσθεσε');
    await press(tile('now'));
    const row = tile('now')!.closest('li')!.nextElementSibling!;
    expect(row.querySelector('.twset__h3')!.textContent).toBe(tile('now')!.querySelector('.twset__name')!.textContent);
    expect($$('.twset__panel')).toHaveLength(1);
  });
  it('sets the size, and says the narrow rule only for a list of size «Μεσαίο» on a narrow window', async () => {
    narrow = true;
    await mount();
    await press(tile('ends'));
    expect($('.twset__say')!.textContent).toBe('Σε αυτό το παράθυρο πιάνει όλη τη γραμμή.');
    await press(button('Μεγάλο'));
    expect(stored().w.find((w) => w.id === 'ends')!.size).toBe('l');
    expect($('.twset__say')).toBeNull();
    expect(app.sent).toHaveLength(1);
    await press(tile('now'));
    expect($('.twset__say')).toBeNull();
  });
  it('ticks, orders and drags the tiles of «now»', async () => {
    await mount();
    await press(tile('now'));
    const labels = () => $$('.twset__row').map((r) => r.querySelector('label')!.textContent);
    const first = labels();
    await press(button('Πιο μετά: ' + first[0]));
    expect(labels().slice(0, 2)).toEqual([first[1], first[0]]);
    expect(document.activeElement!.getAttribute('aria-label')).toBe('Πιο μετά: ' + first[0]);
    await press($('.twset__row input'));
    expect(labels().at(-1)).toBe(first[1]);
    expect(stored().w.find((w) => w.id === 'now')!.tiles).toHaveLength(4);
    expect(app.sent).toHaveLength(2);
    const rows = $$('.twset__row[draggable="true"]');
    await drag(rows[rows.length - 1], rows[0]);
    expect(app.sent).toHaveLength(3);
  });
  it('switches a kind of job', async () => {
    await mount();
    await press(tile('jobs'));
    await press($('.twset__row input'));
    expect(stored().offJobs).toHaveLength(1);
    expect(app.sent).toHaveLength(1);
    expect(last().text).toMatch(/^Σήμερα: κρύβει τις δουλειές «/);
  });
  it('takes a view out of the views and of the page in one command, and sizes it there', async () => {
    const views = { todayViews: [{ id: 'month-days', show: 'table' as const }] };
    await mount(views);
    await press(tile('view:month-days'));
    await press(button('Μεγάλο'));
    expect(app.state().settings.todayViews).toEqual([{ id: 'month-days', show: 'table', wide: true }]);
    await press(button('Βγάλ’ το'));
    expect(app.state().settings.todayViews).toEqual([]);
    expect(order()).not.toContain('view:month-days');
    expect(app.sent).toHaveLength(2);
  });
  it('opens the window of the views, and «Σήμερα»', async () => {
    await mount();
    await press(button('Βάλ’ το: Προβολή από τις Αναλύσεις…') ?? $$('.twset__list button').at(-1));
    // the window is a lazy chunk
    await vi.waitFor(async () => {
      await flush();
      expect(document.body.textContent).toContain('Προβολές στο Σήμερα');
    }, 8000);
    await press(button('Άνοιξε το Σήμερα'));
    expect(went).toEqual([['home', undefined]]);
    expect(app.sent).toEqual([]);
  });
  it('goes back to the page of always with one command', async () => {
    await mount({ todayPage: { w: [{ id: 'jobs' }, { id: 'later' }] } });
    await press(button('Όπως τα έφερε η εφαρμογή'));
    expect(app.state().settings.todayPage).toBeUndefined();
    expect(app.sent).toHaveLength(1);
  });
  it('writes nothing in a read-only office', async () => {
    await mount({}, { readOnly: true });
    expect($('.twset__panel')).toBeNull();
    expect(button('Όπως τα έφερε η εφαρμογή')).toBeUndefined();
    expect(button('+ Πρόσθεσε')).toBeUndefined();
    expect(tile('do')!.getAttribute('draggable')).toBe('false');
    await drag(tile('jobs')!, tile('do')!);
    expect(app.sent).toEqual([]);
  });
});
