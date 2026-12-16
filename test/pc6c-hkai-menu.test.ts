// @vitest-environment jsdom
// PC.6c (found in the real-app check of PC.6a): the menu row «ΗΚΑΙ» always opens the ΗΚΑΙ of the day. Before, it came back
// on the «Στήσιμο» page (route param `hkset`) when the user had left from there, and the paper buttons were not on screen.
// Covering: src/renderer/app/routes.ts `MENU_PAGE`, used by `go` in useRouter.ts.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { useOverlays } from '../src/renderer/app/useOverlays';
import { useRouter } from '../src/renderer/app/useRouter';
import { fakeState } from './fixtures';

// why: jsdom has no scrolling; the router scrolls to the top on each move
window.scrollTo = () => {};

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
});

function mount() {
  const out: { router?: ReturnType<typeof useRouter> } = {};
  const settings = fakeState(3).settings;
  function Harness() {
    const ov = useOverlays();
    out.router = useRouter({ guard: ov.guard, closeAll: () => {}, today: '2026-11-27', settings, onHidden: () => {} });
    return null;
  }
  root = createRoot(document.createElement('div'));
  act(() => root!.render(React.createElement(Harness)));
  return out;
}

describe('the menu row «ΗΚΑΙ»', () => {
  it('opens the ΗΚΑΙ of the day after the user left from «Στήσιμο», and other params are still kept', () => {
    const m = mount();
    act(() => m.router!.go('hkai', { hkset: 'back', hkrow: 'ey' }));
    expect(m.router!.route.params.hkset).toBe('back');
    act(() => m.router!.go('home'));
    act(() => m.router!.go('hkai'));
    expect(m.router!.route.view).toBe('hkai');
    expect(m.router!.route.params.hkset).toBeUndefined();
  });
  it('a press on «ΗΚΑΙ» while «Στήσιμο» is open goes to the ΗΚΑΙ of the day; a link with params still opens «Στήσιμο»', () => {
    const m = mount();
    act(() => m.router!.go('hkai', { hkset: 'cols' }));
    act(() => m.router!.go('hkai'));
    expect(m.router!.route.params.hkset).toBeUndefined();
    act(() => m.router!.go('hkai', { hkset: 'st' }));
    expect(m.router!.route.params.hkset).toBe('st');
  });
  it('another screen still comes back where the user left it', () => {
    const m = mount();
    act(() => m.router!.go('people', { unit: '2' }));
    act(() => m.router!.go('home'));
    act(() => m.router!.go('people'));
    expect(m.router!.route.params.unit).toBe('2');
  });
});
