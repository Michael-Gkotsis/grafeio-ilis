// PA.1 (Michael 15/12, mockups B1–B7): the menu group «Καταστάσεις» with a row for each kind and the fold rule.
//
// Purpose: pins the rows and their order, the active row, the counts, how a hidden tab or screen hides a row, the pure fold
//   rule (fits → open, short → folded, route in the group → open, the user's press wins) and the press on the folded row.
// Does NOT: measure a real column (jsdom has no layout): the measure is looked at with `bench:ui` on 1366×698 and 1024×768.
// Covering: src/renderer/app/{routes.ts, SideNav.tsx, StatusNavGroup.tsx, navFold.ts, useNavFold.ts}.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { STATUS_SUBS } from '../src/renderer/app/routes';
import { SideNav, type NavMenu } from '../src/renderer/app/SideNav';
import { fitsWindow, foldAfterRoute, foldTotal, isFolded } from '../src/renderer/app/navFold';
import { installBrowserStubs } from './support/screens-harness';
import { startSession, type Session } from './support/probe';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

const KINDS = { med: 3, pun: 1, leave: 4, req: 2, kin: 5 };
const menuOf = (extra: Partial<NavMenu> = {}): NavMenu => ({
  view: 'home',
  badges: { guard: 0, requests: 2, notes: 0, kinds: KINDS },
  go: () => {},
  ...extra,
});
const render = (menu: NavMenu, props: { rail?: boolean; foldedAtStart?: boolean } = {}) => {
  installBrowserStubs();
  return renderToStaticMarkup(
    createElement(SideNav, { menu, rail: !!props.rail, toggleRail: () => {}, foldedAtStart: props.foldedAtStart }),
  );
};
/** The `<button …>…</button>` that holds the label of a row. */
const rowOf = (html: string, label: string) =>
  html.split('<button').find((part) => part.includes('<span class="navbtn__lbl">' + label + '</span>')) ?? '';
const LABELS = ['Ιατρικά', 'Ποινές', 'Άδειες', 'Αιτήσεις', 'Κινήσεις', 'Λήξεις'];

describe('the rows of the group', () => {
  it('are Ιατρικά, Ποινές, Άδειες, Αιτήσεις, Κινήσεις (screen records) and Λήξεις (screen ends), in this order', () => {
    expect(STATUS_SUBS.map((s) => [s.label, s.screen, s.param?.value])).toEqual([
      ['Ιατρικά', 'records', 'med'],
      ['Ποινές', 'records', 'pun'],
      ['Άδειες', 'records', 'leave'],
      ['Αιτήσεις', 'records', 'req'],
      ['Κινήσεις', 'records', 'kin'],
      ['Λήξεις', 'ends', undefined],
    ]);
    const html = render(menuOf());
    const at = LABELS.map((l) => html.indexOf('<span class="navbtn__lbl">' + l + '</span>'));
    expect(at.every((i) => i > 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(html).toContain('ΚΑΤΑΣΤΑΣΕΙΣ'); // the title button
    expect(html).toContain('aria-expanded="true"');
  });
  it('show the count of their tab (a zero shows none); the requests row keeps the warning tone', () => {
    const html = render(menuOf());
    expect(rowOf(html, 'Ιατρικά')).toMatch(/ui-badge--info[^>]*>3</);
    expect(rowOf(html, 'Αιτήσεις')).toMatch(/ui-badge--warn[^>]*>2</);
    expect(rowOf(html, 'Κινήσεις')).toMatch(/>5</);
    expect(rowOf(html, 'Λήξεις')).not.toContain('ui-badge');
    const none = render(menuOf({ badges: { guard: 0, requests: 0, notes: 0, kinds: { ...KINDS, pun: 0 } } }));
    expect(rowOf(none, 'Ποινές')).not.toContain('ui-badge');
  });
  it('mark one row as the page: the route records with stTab, none = Ιατρικά; ends = Λήξεις', () => {
    const current = (menu: NavMenu) =>
      LABELS.filter((l) => /aria-current="page"/.test(rowOf(render(menu), l).split('</button>')[0]));
    expect(current(menuOf({ view: 'records', params: {} }))).toEqual(['Ιατρικά']);
    expect(current(menuOf({ view: 'records', params: { stTab: 'pun', punTab: 'lists' } }))).toEqual(['Ποινές']);
    expect(current(menuOf({ view: 'records', params: { stTab: 'kin' } }))).toEqual(['Κινήσεις']);
    expect(current(menuOf({ view: 'ends' }))).toEqual(['Λήξεις']);
    expect(current(menuOf({ view: 'home' }))).toEqual([]);
  });
  it('open the page: records with its stTab, ends with none; the row sends the params to go()', () => {
    installBrowserStubs();
    const go = vi.fn();
    const session = startSession(() =>
      renderToStaticMarkup(createElement(SideNav, { menu: menuOf({ go }), rail: false, toggleRail: () => {} })),
    );
    try {
      session.render();
      session.press(/^Ποινές/);
      session.press(/^Λήξεις/);
      expect(go.mock.calls).toEqual([
        ['records', { stTab: 'pun' }],
        ['ends', undefined],
      ]);
    } finally {
      session.stop();
    }
  });
  it('follow the hidden tabs and screens: a hidden tab hides its row, a hidden screen all its rows, none left = no title', () => {
    const hideTab = (tab: string) => menuOf({ shownTab: (_v, t) => t !== tab });
    const html = render(hideTab('req'));
    expect(html).not.toContain('<span class="navbtn__lbl">Αιτήσεις</span>');
    expect(html).toContain('<span class="navbtn__lbl">Ιατρικά</span>');
    const noRecords = render(menuOf({ shown: (v) => v !== 'records' }));
    expect(noRecords).toContain('<span class="navbtn__lbl">Λήξεις</span>');
    for (const l of LABELS.slice(0, 5)) expect(noRecords).not.toContain('<span class="navbtn__lbl">' + l + '</span>');
    const none = render(menuOf({ shown: (v) => v !== 'records' && v !== 'ends' }));
    expect(none).not.toContain('ΚΑΤΑΣΤΑΣΕΙΣ');
    expect(none).not.toContain('Καταστάσεις');
  });
  it('rail: icon rows with the name and the count in aria-label', () => {
    const html = render(menuOf(), { rail: true });
    expect(html).toContain('aria-label="Αιτήσεις (2)"');
    expect(html).toContain('data-tip="Ιατρικά: 3"');
  });
});

describe('the folded group', () => {
  it('is the SAME highlighted title as the open group (▸, the total, no Ιατρικά icon); no kind row', () => {
    const html = render(menuOf(), { foldedAtStart: true });
    for (const l of LABELS) expect(html).not.toContain('<span class="navbtn__lbl">' + l + '</span>');
    const title = html.split('<button').find((part) => part.includes('sidenav__group--fold')) ?? '';
    expect(title).toContain('class="sidenav__group sidenav__group--fold"');
    expect(title).toContain('aria-expanded="false"');
    expect(title).toContain('▸');
    expect(title).toContain('ΚΑΤΑΣΤΑΣΕΙΣ');
    expect(title).toContain('sidenav__count--warn'); // 3 + 1 + 4 + 2 + 5 = 15, a waiting request turns it to the warning tone
    expect(title).toContain('(15)');
    expect(title).toContain('aria-keyshortcuts="Alt+6"');
    expect(title.split('</button>')[0]).not.toContain('<svg'); // no Ιατρικά icon
    expect(html).not.toContain('navbtn__lbl">Καταστάσεις<');
  });
  it('counts only the rows that are shown', () => {
    const html = render(menuOf({ shownTab: (_v, t) => t !== 'req' }), { foldedAtStart: true });
    expect(html).toContain('(13)'); // without the 2 requests
  });
  it('keeps the row of the page shown now under the folded title', () => {
    const here = render(menuOf({ view: 'records', params: { stTab: 'pun' } }), { foldedAtStart: true });
    expect(rowOf(here, 'Ποινές')).toContain('aria-current="page"');
    expect(here).not.toContain('<span class="navbtn__lbl">Ιατρικά</span>');
  });
  it('in the rail the folded group is one icon button', () => {
    const html = render(menuOf(), { rail: true, foldedAtStart: true });
    expect(rowOf(html, 'Καταστάσεις')).toContain('aria-expanded="false"');
  });
  it('opens with a press, and the title button folds it again (for this run only)', () => {
    installBrowserStubs();
    let session: Session | null = null;
    try {
      session = startSession(() =>
        renderToStaticMarkup(
          createElement(SideNav, { menu: menuOf(), rail: false, toggleRail: () => {}, foldedAtStart: true }),
        ),
      );
      expect(session.render()).not.toContain('<span class="navbtn__lbl">Ιατρικά</span>');
      session.press(/ΚΑΤΑΣΤΑΣΕΙΣ/);
      const open = session.render();
      expect(open).toContain('<span class="navbtn__lbl">Ιατρικά</span>');
      expect(open).toContain('aria-expanded="true"');
      session.press(/ΚΑΤΑΣΤΑΣΕΙΣ/);
      expect(session.render()).not.toContain('<span class="navbtn__lbl">Ιατρικά</span>');
    } finally {
      session?.stop();
    }
  });
});

describe('the fold rule (pure)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });
  it('fits → open, short → folded (1366×698 column: 654 px; the open menu needs about 800)', () => {
    expect(fitsWindow({ needed: 640, available: 654 })).toBe(true);
    expect(fitsWindow({ needed: 654, available: 654 })).toBe(true);
    expect(fitsWindow({ needed: 806, available: 654 })).toBe(false);
    expect(isFolded(null, true)).toBe(false);
    expect(isFolded(null, false)).toBe(true);
  });
  it('the user press wins over the fit, both ways', () => {
    expect(isFolded(true, true)).toBe(true);
    expect(isFolded(false, false)).toBe(false);
  });
  it('a route into the group opens it (forgets a fold); another route leaves the choice', () => {
    expect(foldAfterRoute(true, true)).toBe(null);
    expect(foldAfterRoute(null, true)).toBe(null);
    expect(foldAfterRoute(false, true)).toBe(false);
    // a short window: open on a page of the group, folded again outside it
    expect(isFolded(null, false, true)).toBe(false);
    expect(isFolded(null, false, false)).toBe(true);
    expect(foldAfterRoute(true, false)).toBe(true);
    expect(foldAfterRoute(null, false)).toBe(null);
  });
  it('the total of the folded row: the shown rows only, a missing key is 0', () => {
    expect(foldTotal(KINDS, ['med', 'pun', 'leave', 'req', 'kin', 'ends'])).toBe(15);
    expect(foldTotal(KINDS, ['med', 'kin'])).toBe(8);
    expect(foldTotal(undefined, ['med'])).toBe(0);
  });
});
