// @vitest-environment jsdom
// A link that names one card of a long page (route parameter `card`): the page scrolls to that card once and the
// parameter goes. Covering: src/renderer/shared/model/useCardJump.ts and the links that use it.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FEK_RULES } from '../src/core/fek/rules';
import { withoutOnce } from '../src/renderer/app/hooks';
import { NavCtx, type Nav } from '../src/renderer/shared/model/nav';
import { useCardJump } from '../src/renderer/shared/model/useCardJump';

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = '';
});

function Page() {
  useCardJump();
  const card = (id: string) =>
    React.createElement('section', { key: id, 'data-card': id }, React.createElement('div', { id }));
  return React.createElement('main', null, [card('one'), card('two')]);
}

function show(card?: string) {
  const set = vi.fn();
  const seen: (string | undefined)[] = [];
  Element.prototype.scrollIntoView = function (this: HTMLElement) {
    seen.push(this.dataset.card);
  };
  const box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
  const nav = { params: { tab: 'unit', card }, set } as unknown as Nav;
  act(() => root!.render(React.createElement(NavCtx.Provider, { value: nav }, React.createElement(Page))));
  return { set, seen };
}

describe('useCardJump', () => {
  it('scrolls to the card of the link and clears the parameter', () => {
    const { set, seen } = show('two');
    expect(seen).toEqual(['two']);
    expect(set).toHaveBeenCalledWith({ card: undefined });
  });
  it('does nothing without the parameter, and only clears an unknown one', () => {
    const none = show();
    expect(none.seen).toEqual([]);
    expect(none.set).not.toHaveBeenCalled();
    act(() => root?.unmount());
    const gone = show('nothing');
    expect(gone.seen).toEqual([]);
    expect(gone.set).toHaveBeenCalledTimes(1);
  });
  it('is not kept by the menu or by «Πίσω»', () => {
    expect(withoutOnce({ tab: 'unit', card: 'st-border' })).toEqual({ tab: 'unit' });
  });
  it('is on every «ΦΕΚ» rule that opens a page of many cards', () => {
    const open = FEK_RULES.filter(
      (r) => r.go?.params?.tab === 'unit' || ['leaveKinds', 'punKinds'].includes(r.go?.params?.list ?? ''),
    );
    expect(open.length).toBeGreaterThan(5);
    expect(open.filter((r) => !r.go?.params?.card).map((r) => r.id)).toEqual([]);
  });
});
