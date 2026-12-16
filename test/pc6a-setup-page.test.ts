// PC.6a (Michael 15/12, mockup C12, Q19): «ΗΚΑΙ › Στήσιμο» is a page of the ΗΚΑΙ with five tabs; the route parameter `hkset`
// is the tab. The folding card on the day view is one quiet line, Ρυθμίσεις › Γραμμές και ονόματα ΗΚΑΙ is one line with links,
// and the settings search and Ctrl+K open the new place. Screen only: no paper changes.
//
// Purpose: the parameter opens the page and the right tab, the line back clears it, a tab press sets it, the day view keeps
//   the entry and the no-cadre note, Ρυθμίσεις shows the moved line, the search and the Ctrl+K commands go to the right tab.
// Does NOT: press the cards inside (test/pending-save.test.ts, test/hk-own-cols.test.ts do) or count (test/pc6a-hk-states.test.ts).
// Covering: src/renderer/pages/hkai/ui/setup/, HkSetupEntry.tsx, pages/settings/ui/sections/HkMoved.tsx, settingsIndex.ts, paletteActions.ts.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ComponentType } from 'react';
import { paletteActions, type PaletteContext } from '../src/renderer/app/paletteActions';
import { actionMatches } from '../src/renderer/app/usePaletteItems';
import { HkaiScreen } from '../src/renderer/pages/hkai';
import { HK_SET_TABS, setTabOf } from '../src/renderer/pages/hkai/model/setupView';
import { HkSetupEntry } from '../src/renderer/pages/hkai/ui/HkSetupEntry';
import { TemplatesScreen } from '../src/renderer/pages/settings';
import { ROUTES, isTabWhere, searchSettings } from '../src/renderer/pages/settings/model/settingsIndex';
import { norm } from '../src/shared/text';
import * as H from './support/screens-harness';
import { startSession, type Session } from './support/probe';
import { flat, textOfHtml } from './support/html';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

let world: H.World;
let session: Session | null = null;
beforeAll(async () => {
  H.quietKnownWarnings();
  H.installBrowserStubs();
  H.freezeClock();
  world = await H.makeWorld();
});
afterEach(() => {
  session?.stop();
  session = null;
});

const screen = (params: Record<string, unknown>, nav: Record<string, unknown> = {}) =>
  H.renderIn(world, 'hkai', params, createElement(HkaiScreen as ComponentType<object>), {}, nav);
const text = (html: string) => textOfHtml(html);
const selectedTab = (html: string) => flat(html).match(/role="tab" aria-selected="true">([^<]*)</)?.[1];

describe('the route parameter hkset', () => {
  it.each([
    ['st', 'Καταστάσεις'],
    ['cols', 'Στήλες'],
    ['rows', 'Γραμμές'],
    ['front', 'Μπροστά σελίδα'],
    ['back', 'Πίσω σελίδα'],
    ['1', 'Καταστάσεις'],
    ['xx', 'Καταστάσεις'],
  ])('hkset=%s opens the page on the tab «%s»', (hkset, label) => {
    const html = screen({ hkset });
    expect(selectedTab(html)).toBe(label);
    const t = text(html);
    expect(t).toContain('ΗΚΑΙ › Στήσιμο');
    expect(t).toContain('‹ Στην ΗΚΑΙ της μέρας');
    expect(t).not.toContain('Δες το χαρτί');
  });
  it('has five tabs and `1` or an unknown value is the first', () => {
    expect(HK_SET_TABS.map(([k]) => k)).toEqual(['st', 'cols', 'rows', 'front', 'back']);
    expect(setTabOf('1')).toBe('st');
    expect(setTabOf(undefined)).toBe('st');
  });
  it('each tab holds its cards, and the day view is back without the parameter', () => {
    expect(text(screen({ hkset: 'st' }))).toContain('Από τις καταστάσεις της εφαρμογής');
    expect(text(screen({ hkset: 'cols' }))).toContain('Δικές μου στήλες');
    expect(text(screen({ hkset: 'cols' }))).toContain('Στήλη ΗΚΑΙ ανά κατάσταση');
    expect(text(screen({ hkset: 'rows' }))).toContain('Στελέχη ανά βαθμό');
    expect(text(screen({ hkset: 'rows' }))).toContain('Γραμμές');
    expect(text(screen({ hkset: 'front' }))).toContain('Κεφαλίδα της ΗΚΑΙ');
    expect(text(screen({ hkset: 'back' }))).toContain('Ενότητες της ΗΚΑΙ');
    const day = text(screen({}));
    expect(day).toContain('Δες το χαρτί');
    expect(day).not.toContain('‹ Στην ΗΚΑΙ της μέρας');
  });
  it('the states table has one row for each column and does not count in the first render', () => {
    const html = flat(screen({ hkset: 'st' }));
    const rows = html.match(/class="hkstates__row/g) || [];
    expect(rows.length).toBeGreaterThanOrEqual(14);
    expect(html).toContain('hkstates__td hkstates__td--num">…<');
    expect(text(screen({ hkset: 'st' }))).toContain('Κάθε άτομο μετριέται μία φορά στην ΗΚΑΙ');
  });
});

describe('moving in the page', () => {
  const open = (params: Record<string, unknown>) => {
    const sets: unknown[] = [];
    session = startSession(() => screen(params, { set: (p: unknown) => sets.push(p) }));
    session.render();
    return { sets, s: session };
  };
  it('the line «‹ Στην ΗΚΑΙ της μέρας» clears the parameter', () => {
    const { sets, s } = open({ hkset: 'cols' });
    s.press(/Στην ΗΚΑΙ της μέρας/);
    expect(sets).toContainEqual({ hkset: undefined });
  });
  it('a tab press sets the parameter to the tab', () => {
    const { sets, s } = open({ hkset: 'st' });
    s.press('Γραμμές');
    expect(sets).toContainEqual({ hkset: 'rows' });
  });
  it('the day view has the entry «Στήσιμο της ΗΚΑΙ…» and the menu row «Στήσιμο ΗΚΑΙ…»; both open the page', () => {
    const html = screen({});
    expect(text(html)).toContain('Στήσιμο της ΗΚΑΙ…');
    expect(text(html)).not.toContain('Ρυθμίσεις της ΗΚΑΙ');
    const { sets, s } = open({});
    s.press('Στήσιμο της ΗΚΑΙ…');
    expect(sets).toContainEqual({ hkset: 'st' });
  });
  it('with no cadre entered the day view says so and the button opens the tab «Γραμμές»', () => {
    const sets: unknown[] = [];
    session = startSession(() =>
      H.renderIn(
        world,
        'hkai',
        {},
        createElement(HkSetupEntry, { warn: true }),
        {},
        { set: (p: unknown) => sets.push(p) },
      ),
    );
    const html = session.render();
    expect(text(html)).toContain('Δεν έχουν μπει ακόμα τα στελέχη ανά βαθμό');
    session.press('Γράψε τα στελέχη');
    expect(sets).toContainEqual({ hkset: 'rows' });
    expect(text(H.renderIn(world, 'hkai', {}, createElement(HkSetupEntry, { warn: false })))).not.toContain(
      'Δεν έχουν μπει',
    );
  });
});

describe('Ρυθμίσεις › Γραμμές και ονόματα ΗΚΑΙ', () => {
  it('is one line with links to the page, and the side list marks it', () => {
    const html = H.renderIn(
      world,
      'templates',
      { tab: 'hkrows' },
      createElement(TemplatesScreen as ComponentType<object>),
    );
    const t = text(html);
    expect(t).toContain('είναι τώρα στη σελίδα ΗΚΑΙ › Στήσιμο.');
    expect(t).toContain('Καταστάσεις ›');
    expect(t).toContain('Στήλες ›');
    expect(t).toContain('Γραμμές ›');
    expect(t).not.toContain('Στήλη ΗΚΑΙ ανά κατάσταση');
    expect(t).toContain('μεταφέρθηκαν');
  });
});

describe('the settings search and Ctrl+K open the new places', () => {
  const where = (q: string) => searchSettings(q).map((e) => e.where);
  it('the search finds each part and goes to the tab', () => {
    expect(where('δικές μου στήλες')).toContain(ROUTES.hkcols);
    expect(where('στελέχη ανά βαθμό')).toContain(ROUTES.hkrows);
    expect(where('ποια κατάσταση μετρά')).toContain(ROUTES.hkstates);
    expect(where('ενότητες ΗΚΑΙ')).toContain(ROUTES.hkai);
    expect(ROUTES.hkcols.params).toEqual({ hkset: 'cols' });
    expect(ROUTES.hkrows.params).toEqual({ hkset: 'rows' });
    expect(ROUTES.hkstates.params).toEqual({ hkset: 'st' });
    expect(ROUTES.hkai.params).toEqual({ hkset: 'back' });
    // «Αυτόματοι εξοδούχοι» stay in Ρυθμίσεις
    const auto = searchSettings('αυτόματοι εξοδούχοι')
      .map((e) => e.where)
      .find((w) => isTabWhere(w));
    expect(auto && isTabWhere(auto) && auto.tab).toBe('hkrows');
  });
  it('Ctrl+K: the old command opens the tab «Στήλες» and the new one the page', () => {
    const calls: unknown[][] = [];
    const ctx = {
      nav: { go: (...a: unknown[]) => calls.push(a) },
      state: world.state,
      today: H.TODAY,
      tomorrow: H.TOMORROW,
      usb: () => {},
    } as unknown as PaletteContext;
    const all = paletteActions(ctx);
    all.find((a) => a.t === 'Ρυθμίσεις › Δικές μου στήλες ΗΚΑΙ')?.fn();
    all.find((a) => a.t === 'ΗΚΑΙ › Στήσιμο')?.fn();
    expect(calls).toEqual([
      ['hkai', { hkset: 'cols' }],
      ['hkai', { hkset: 'st' }],
    ]);
    expect(new Set(all.map((a) => a.t)).size).toBe(all.length);
    expect(all.filter((a) => actionMatches(a, norm('στήσιμο'))).map((a) => a.t)).toContain('ΗΚΑΙ › Στήσιμο');
  });
});
