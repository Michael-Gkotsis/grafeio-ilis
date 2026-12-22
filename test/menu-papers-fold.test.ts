// Michael 22/12: the menu group «Χαρτιά και υλικό» folds like «Καταστάσεις».
//
// Purpose: pins the title button, the folded title with the row of the page shown, the one button of the narrow menu,
//   that each group opens by itself, and that a route into the group opens it.
// Does NOT: measure a real column (jsdom has no layout): the measure is looked at with `bench:ui`.
// Covering: src/renderer/app/{routes.ts, SideNav.tsx, FoldNavGroup.tsx, useNavFold.ts}.
import { describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SideNav, type NavMenu } from '../src/renderer/app/SideNav';
import { installBrowserStubs } from './support/screens-harness';
import { startSession, type Session } from './support/probe';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

const menuOf = (extra: Partial<NavMenu> = {}): NavMenu => ({
  view: 'home',
  badges: { guard: 0, requests: 0, notes: 0 },
  go: () => {},
  ...extra,
});
const render = (menu: NavMenu, props: { rail?: boolean; foldedAtStart?: boolean } = {}) => {
  installBrowserStubs();
  return renderToStaticMarkup(
    createElement(SideNav, { menu, rail: !!props.rail, toggleRail: () => {}, foldedAtStart: props.foldedAtStart }),
  );
};
const row = (label: string) => '<span class="navbtn__lbl">' + label + '</span>';
const ROWS = ['Έντυπα', 'Αναλύσεις', 'Ημερήσια Διαταγή', 'Οπλισμός', 'Οχήματα'];
const titleOf = (html: string) => html.split('<button').find((part) => part.includes('ΧΑΡΤΙΑ ΚΑΙ ΥΛΙΚΟ')) ?? '';

describe('«Χαρτιά και υλικό» folds like «Καταστάσεις»', () => {
  it('open: the title is a button with ▾ and the rows are under it', () => {
    const html = render(menuOf());
    expect(titleOf(html)).toContain('aria-expanded="true"');
    expect(titleOf(html)).toContain('▾');
    for (const l of ROWS) expect(html).toContain(row(l));
  });
  it('folded: the title with ▸ and no number; only the row of the page shown stays', () => {
    const html = render(menuOf({ view: 'home' }), { foldedAtStart: true });
    expect(titleOf(html)).toContain('aria-expanded="false"');
    expect(titleOf(html)).toContain('▸');
    expect(titleOf(html).split('</button>')[0]).not.toContain('(');
    for (const l of ROWS) expect(html).not.toContain(row(l));
    const on = render(menuOf({ view: 'weapons' }), { foldedAtStart: true });
    expect(on).toContain(row('Οπλισμός'));
    expect(on).not.toContain(row('Οχήματα'));
  });
  it('narrow menu: one button when folded', () => {
    const html = render(menuOf(), { rail: true, foldedAtStart: true });
    expect(html).toContain('aria-label="Χαρτιά και υλικό"');
    for (const l of ROWS) expect(html).not.toContain(row(l));
  });
  it('a press opens it and leaves «Καταστάσεις» as it is', () => {
    installBrowserStubs();
    let session: Session | null = null;
    try {
      session = startSession(() =>
        renderToStaticMarkup(
          createElement(SideNav, { menu: menuOf(), rail: false, toggleRail: () => {}, foldedAtStart: true }),
        ),
      );
      session.render();
      session.press(/ΧΑΡΤΙΑ ΚΑΙ ΥΛΙΚΟ/);
      const open = session.render();
      expect(open).toContain(row('Έντυπα'));
      expect(open).not.toContain(row('Ιατρικά'));
      session.press(/ΧΑΡΤΙΑ ΚΑΙ ΥΛΙΚΟ/);
      expect(session.render()).not.toContain(row('Έντυπα'));
    } finally {
      session?.stop();
    }
  });
  it('a group with every screen hidden leaves with its title', () => {
    const hidden = new Set(['reports', 'analyses', 'hd', 'weapons', 'vehicles', 'exchange']);
    expect(render(menuOf({ shown: (v) => !hidden.has(v) }))).not.toContain('ΧΑΡΤΙΑ ΚΑΙ ΥΛΙΚΟ');
  });
});
