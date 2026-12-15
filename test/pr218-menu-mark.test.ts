// @vitest-environment jsdom
// PR 2.18 review: while a «⋯» menu is open the page root has `data-menu`, so the top bar (and the menus in it) draws above
// the toasts; the mark goes away when the menu closes.
import { afterEach, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MoreMenu } from '../src/renderer/shared/ui';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
afterEach(() => {
  if (root) act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

describe('useOpenMark', () => {
  it('ένα ανοιχτό μενού βάζει data-menu στη ρίζα και το κλείσιμο το βγάζει', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    const sections = [{ rows: [{ label: 'Κάτι', onPick: () => {} }] }];
    await act(async () => {
      root?.render(React.createElement(MoreMenu, { sections } as never));
    });
    expect(document.documentElement.dataset.menu).toBeUndefined();
    const btn = host.querySelector<HTMLButtonElement>('button[aria-expanded]');
    await act(async () => btn?.click());
    expect(document.documentElement.dataset.menu).toBe('1');
    await act(async () => btn?.click());
    expect(document.documentElement.dataset.menu).toBeUndefined();
  });
});
