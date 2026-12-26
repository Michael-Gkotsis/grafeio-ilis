// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// «Βοήθεια» on the screen: which page F1 and a link open, closed functions, the front / area / task pages, the steps
// card (shown, folded, moved, closed, over a window) and the rows of Ctrl+K.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { emptyState } from '../src/core/model/state';
import { setUnitKind } from '../src/core/model/unit';
import { HelpStepsProvider } from '../src/renderer/app/HelpStepsProvider';
import { usePaletteItems } from '../src/renderer/app/usePaletteItems';
import { areaFor, helpRoute } from '../src/renderer/guideTopic';
import { HELP_AREAS } from '../src/renderer/help';
import { helpRows } from '../src/renderer/help/palette';
import { areaShown, jobSteps, openGroups } from '../src/renderer/help/view';
import { GuideScreen } from '../src/renderer/pages/guide';
import { pageOf } from '../src/renderer/pages/guide/model/useGuide';
import { setupHide } from '../src/renderer/shared/lib/functions';
import { HelpStepsCtx, StoreCtx, useHelpSteps } from '../src/renderer/shared/model';
import { Dialog, MoreMenu, ToastProvider } from '../src/renderer/shared/ui';
import { StatefulNav } from './support/stateful-nav';
import { waitUntil } from './support/wait';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  window.scrollTo = () => {};
  Element.prototype.scrollIntoView = () => {};
});
afterEach(() => { setUnitKind(null); if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

const state = (hide: string[] = []) => { const s = emptyState(); return { ...s, settings: { ...s.settings, hide } }; };
const storeOf = (hide?: string[]): any => ({ state: state(hide), today: '2026-12-15', tomorrow: '2026-12-16', boot: { version: '1', dataDir: 'D', outputDir: 'O' }, audit: [] });
const text = () => document.body.textContent || '';
const btn = (t: string) => [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim() === t) as HTMLButtonElement | undefined;
const click = async (t: string) => { const b = btn(t); expect(b, t).toBeTruthy(); await act(async () => { b!.click(); }); };
const mount = async (el: React.ReactElement) => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); await act(async () => { root!.render(el); }); };
const e = React.createElement;

describe('F1 and «Βοήθεια» open the area of the screen', () => {
  it.each([
    ['guard', {}, 'guard'],
    ['home', {}, 'home'],
    ['templates', { tab: 'backup' }, 'templates'],
    ['hkai', { hkset: 'st' }, 'hkai'],
    ['cadre', { cview: 'measures' }, 'cadre'],
    ['analyses', {}, 'analyses'],
  ])('%s %j → %s', (view, params, area) => {
    expect(areaFor(view, params)).toBe(area);
  });
  it('helpRoute clears the other params', () => {
    expect(helpRoute({ task: 'x' })).toEqual({ area: undefined, task: 'x', topic: undefined, fek: undefined });
  });
});

describe('the page of the route', () => {
  const st = state().settings;
  it('nothing = the front page; a job, then a topic, then an area', () => {
    expect(pageOf({}, st).kind).toBe('front');
    expect(pageOf({ area: 'day' }, st).kind).toBe('front');
    expect(pageOf({ area: 'guard' }, st)).toMatchObject({ kind: 'area', area: { id: 'guard' } });
    expect(pageOf({ task: 'fill-day' }, st)).toMatchObject({ kind: 'task', area: { id: 'guard' } });
    expect(pageOf({ task: 'fill-day', area: 'day' }, st)).toMatchObject({ kind: 'task', area: undefined });
    expect(pageOf({ topic: 'fek' }, st)).toMatchObject({ kind: 'topic', topic: { id: 'fek' } });
  });
  it('a closed function: no job, «Βασικά» for its topic, its area may go', () => {
    const closed = state(setupHide('cadre')).settings;
    expect(pageOf({ task: 'fill-day' }, closed).kind).toBe('front');
    expect(pageOf({ topic: 'guard' }, closed)).toMatchObject({ topic: { id: 'basics' } });
    const guard = HELP_AREAS.find((a) => a.id === 'guard')!;
    expect(openGroups(guard, closed)).toEqual([]);
    expect(areaShown(guard, closed)).toBe(false);
    expect(pageOf({ area: 'guard' }, closed).kind).toBe('front');
    expect(helpRows('γέμισε υπηρεσίες', closed).map((r) => r.id)).not.toContain('fill-day');
  });
});

describe('the job text', () => {
  it('splits steps, result and warnings and says the report as the unit does', () => {
    expect(jobSteps('1. Α\n2. Β ΗΚΑΙ\n\nΈτοιμο.\n! Πρόσοχή')).toEqual({ steps: ['Α', 'Β ΗΚΑΙ'], result: ['Έτοιμο.'], warnings: ['Πρόσοχή'] });
    setUnitKind({ unitKind: 'lochos' });
    expect(jobSteps('1. ΗΚΑΙ').steps).toEqual(['ΗΚΑΛ']);
  });
});

/** The page with real route params and a spy on the steps card. */
async function page(start: Record<string, unknown>, show = vi.fn(), hide?: string[]) {
  await mount(e(ToastProvider, null, e(StoreCtx.Provider, { value: storeOf(hide) }, e(HelpStepsCtx.Provider, { value: { show, close() {} } }, e(StatefulNav, { start }, e(GuideScreen))))));
  return show;
}

describe('the pages', () => {
  it('front → area → job → «Άνοιξε» shows the card and opens the page', async () => {
    const show = await page({});
    expect(text()).toContain('Κάθε μέρα');
    await click('Υπηρεσίες');
    expect(document.querySelector('h2')!.textContent).toBe('Υπηρεσίες');
    expect(text()).toContain('Τι σημαίνει');
    const first = document.querySelector('.guide__group .guide__link') as HTMLButtonElement;
    await act(async () => first.click());
    expect(document.querySelectorAll('.steps li').length).toBeGreaterThan(1);
    const go = [...document.querySelectorAll('button')].find((b) => b.textContent!.startsWith('Άνοιξε:'))!;
    await act(async () => go.click());
    expect(show).toHaveBeenCalledTimes(1);
  });
  it('the search lists jobs, then says in plain words when there is nothing', async () => {
    await page({});
    const input = document.querySelector('input[type="search"]') as HTMLInputElement;
    const type = async (v: string) => act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, v); input.dispatchEvent(new Event('input', { bubbles: true })); });
    await type('άδεια');
    expect(text()).toMatch(/\d+ απαντήσεις/);
    await type('ζζζζζ');
    expect(text()).toContain('Δεν βρέθηκε. Γράψε μία λέξη');
    await type('πως να');
    expect(document.querySelector('h2')!.textContent).toBe('Κάθε μέρα');
  });
});

/** The card in a small screen: a button that shows the job, a window and a menu that close on a press outside. */
async function cardScreen(onClose = vi.fn(), nav: any = { view: 'home', params: {}, go: vi.fn(), set() {}, guard: (f: () => void) => f(), setDirty() {} }, over = false) {
  const Show = () => { const s = useHelpSteps(); return e('button', { type: 'button', onClick: () => s.show('fill-day') }, 'δείξε'); };
  await mount(e(ToastProvider, null, e(StoreCtx.Provider, { value: storeOf() }, e(HelpStepsProvider, { nav },
    e(Show),
    e(MoreMenu, { label: 'μενού', sections: [{ key: 's', rows: [{ key: 'a', label: 'Στοιχείο', onClick() {} }] }] }),
    over ? e(Dialog, { title: 'Παράθυρο', onClose, children: e('input') }) : null))));
  return nav;
}
const card = () => document.querySelector('.helpcard');
const press = async (el: Element) => act(async () => { el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); });

describe('the steps card', () => {
  it('is not in the page until asked; folds, changes side and closes; «Βοήθεια» opens the job', async () => {
    const nav = await cardScreen();
    expect(card()).toBeNull();
    await click('δείξε');
    await waitUntil(() => !!card(), 'η κάρτα');
    expect(card()!.querySelectorAll('.steps li').length).toBeGreaterThan(1);
    await click('Σύμπτυξη');
    expect(card()!.querySelector('.steps')).toBeNull();
    await click('Δείξε τα βήματα');
    expect(card()!.querySelector('.steps')).not.toBeNull();
    await click('Άλλη πλευρά');
    expect(card()!.classList.contains('helpcard--left')).toBe(true);
    await click('Βοήθεια');
    expect(nav.go).toHaveBeenCalledWith('guide', helpRoute({ task: 'fill-day' }));
    await click('Κλείσε');
    expect(card()).toBeNull();
  });
  it('a press on it closes no window and no menu; with a window open «Βοήθεια» does not leave it', async () => {
    const closed = vi.fn();
    const nav = await cardScreen(closed, undefined, true);
    await click('δείξε');
    await waitUntil(() => !!card(), 'η κάρτα');
    const seen = vi.fn();
    document.addEventListener('mousedown', seen);
    await press(card()!.querySelector('h2')!);
    await press(btn('Σύμπτυξη')!);
    document.removeEventListener('mousedown', seen);
    expect(seen).not.toHaveBeenCalled();
    await click('Βοήθεια');
    expect(nav.go).not.toHaveBeenCalled();
    expect(closed).not.toHaveBeenCalled();
    expect(text()).toContain('Κλείσε πρώτα το ανοιχτό παράθυρο.');
  });
  it('goes to the left while a window is open; «Άλλη πλευρά» moves it back', async () => {
    await cardScreen(undefined, undefined, true);
    await click('δείξε');
    await waitUntil(() => !!card(), 'η κάρτα');
    const isLeft = () => card()!.classList.contains('helpcard--left');
    expect(isLeft()).toBe(true);
    await click('Άλλη πλευρά');
    expect(isLeft()).toBe(false);
    await act(async () => { document.body.append(Object.assign(document.createElement('i'), { id: 'x' })); });
    expect(isLeft()).toBe(false);   // another change of the page does not move it
    await click('Άλλη πλευρά');
    expect(isLeft()).toBe(true);
  });
});

describe('Ctrl+K', () => {
  it('lists at most 6 jobs «Βοήθεια: …» after the job texts load', async () => {
    let acts: string[] = [];
    const nav: any = { view: 'home', params: {}, go: vi.fn(), set() {}, guard: (f: () => void) => f(), setDirty() {} };
    const Probe = () => {
      const found = usePaletteItems('άδεια', { nav, state: state(), today: '2026-12-15', tomorrow: '2026-12-16', usb() {}, readOnly: false } as never);
      acts = found.acts.map((a) => a.t);
      return e('button', { type: 'button', onClick: () => found.acts.find((a) => a.t.startsWith('Βοήθεια: '))!.fn() }, 'πρώτο');
    };
    await mount(e(Probe));
    const jobTitles = helpRows('άδεια', state().settings).map((r) => r.title);
    expect(jobTitles.length).toBeGreaterThan(0);
    expect(jobTitles.length).toBeLessThanOrEqual(6);
    await waitUntil(() => acts.includes(jobTitles[0]), 'οι δουλειές στο Ctrl+K');
    expect(acts.filter((t, i) => acts.indexOf(t) !== i)).toEqual([]);
    await click('πρώτο');
    expect(nav.go).toHaveBeenCalledWith('guide', expect.anything());
  });
});
