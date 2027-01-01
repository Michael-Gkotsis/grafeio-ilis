// The page «Θάλαμοι» in jsdom with a real store, and the presses and drags of a user.
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { apply, type Command } from '../../src/shared/commands';
import type { AppState } from '../../src/shared/domain';
import { RoomsScreen } from '../../src/renderer/pages/rooms';
import { NavCtx, type Nav } from '../../src/renderer/shared/model/nav';
import { ScopeCtx, type ScopeValue } from '../../src/renderer/shared/model/scope';
import { StoreCtx, type StoreValue } from '../../src/renderer/shared/model/store';
import type { RouteParams } from '../../src/renderer/shared/model/route';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, CSS: { escape: (s: string) => s } });

/** What the page did. */
export const page = {
  state: undefined as unknown as AppState,
  params: {} as RouteParams,
  commands: [] as Command[],
  opened: [] as string[],
  /** The user closes the order window: `run` changes nothing and answers null. */
  cancel: false,
};
let root: Root | null = null;

function Page({ scope }: { scope?: Partial<ScopeValue> }) {
  const [s, setS] = useState(page.state);
  const [p, setP] = useState(page.params);
  page.state = s;
  page.params = p;
  const store = {
    state: s,
    today: '2027-01-01',
    run: async (cmd: Command) => {
      page.commands.push(cmd);
      if (page.cancel) return null;
      let n = 0;
      const next = apply(s, cmd, { today: '2027-01-01', newId: () => 'z' + ++n }).state;
      page.state = next;
      setS(next);
      return next;
    },
  } as unknown as StoreValue;
  const nav = {
    view: 'rooms',
    params: p,
    set: (more: RouteParams) => setP((old) => ({ ...old, ...more })),
    go: () => {},
    guard: (go: () => void) => go(),
    openPerson: (id: number) => page.opened.push('p:' + id),
    openCadre: (id: string) => page.opened.push('c:' + id),
  } as unknown as Nav;
  const screen = React.createElement(
    StoreCtx.Provider,
    { value: store },
    React.createElement(NavCtx.Provider, { value: nav }, React.createElement(RoomsScreen)),
  );
  if (!scope) return screen;
  const value = { office: null, all: null, loading: false, ...scope } as ScopeValue;
  return React.createElement(ScopeCtx.Provider, { value }, screen);
}

export function open(s: AppState, start: RouteParams = {}, scope?: Partial<ScopeValue>) {
  Object.assign(page, { state: s, params: start, commands: [], opened: [], cancel: false });
  const host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(React.createElement(Page, { scope })));
}
export function close() {
  act(() => root?.unmount());
  document.body.innerHTML = '';
  root = null;
}

export const q = <E extends Element = HTMLElement>(sel: string) => document.querySelector<E>(sel);
export const all = <E extends Element = HTMLElement>(sel: string) => [...document.querySelectorAll<E>(sel)];
export const text = (sel: string) => all(sel).map((e) => e.textContent);
export const buttons = (label: string) => all('button').filter((b) => b.textContent?.replace('▾', '').trim() === label);

export const click = async (el: Element | null | undefined) => {
  if (!el) throw new Error('nothing to press');
  await act(async () => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
};
export const press = (label: string) => click(buttons(label)[0] ?? null);
export const place = (item: string, i = 0) => q(`[data-plan-item="${item}"] [data-plan-place="${i}"]`)!;
export const row = (who: string) => q(`button.rooms__person[data-who="${who}"]`);

export const setValue = async (el: HTMLInputElement, value: string) => {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => {
    set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
};

const pointer = (el: EventTarget, type: string, x: number) =>
  el.dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0, clientX: x, clientY: x }));

/** Mouse down on `from`, a move to `to`, mouse up there. */
export const drag = async (from: Element, to: Element) => {
  await act(async () => {
    pointer(from, 'pointerdown', 0);
    pointer(to, 'pointermove', 40);
  });
  await act(async () => {
    pointer(to, 'pointerup', 40);
  });
};
export const key = async (k: string) => {
  await act(async () => {
    (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
  });
};
