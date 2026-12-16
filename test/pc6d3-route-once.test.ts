// @vitest-environment jsdom
// PC.6d3 (found in the real-app check): the «Νέα ΗΚΑΙ» window (route param `hknew`) moves to Έντυπα when it ends. The
// route memory and the back stack kept `hknew`, so a later press on «ΗΚΑΙ» (or «Πίσω») opened the window again.
// Covering: src/renderer/app/hooks.ts `ONCE_PARAMS` / `withoutOnce`, used by `useRouteMemory` and `moveTo` in useRouter.ts.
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

describe('a one-time window param', () => {
  it('does not come back from the menu after the window moved to another screen', () => {
    const m = mount();
    act(() => m.router!.go('hkai', { hkset: 'st', hknew: '1' }));
    expect(m.router!.route.params.hknew).toBe('1');
    act(() => m.router!.go('reports', { repTab: 'mine' }));
    act(() => m.router!.go('hkai'));
    expect(m.router!.route.view).toBe('hkai');
    expect(m.router!.route.params.hknew).toBeUndefined();
  });
  it('does not come back with «Πίσω», and the other params of the screen stay', () => {
    const m = mount();
    act(() => m.router!.go('hkai', { hkrow: 'ey', hknew: '1' }));
    act(() => m.router!.go('reports', { repTab: 'mine' }));
    act(() => m.router!.goBack());
    expect(m.router!.route.view).toBe('hkai');
    expect(m.router!.route.params.hknew).toBeUndefined();
    expect(m.router!.route.params.hkrow).toBe('ey');
  });
  it('a link that asks for the window still opens it', () => {
    const m = mount();
    act(() => m.router!.go('home'));
    act(() => m.router!.go('hkai', { hknew: '1' }));
    expect(m.router!.route.params.hknew).toBe('1');
  });
});
