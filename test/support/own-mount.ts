// Own fields, stage 2: mounts a part of the app with a stub store (jsdom). `runs` collects the commands.
// biome-ignore-all lint/suspicious/noExplicitAny: test stubs
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { Command } from '../../src/shared/commands';
import type { AppState } from '../../src/core/model/state';
import { NavCtx, OrgCtx, ScopeCtx, StoreCtx } from '../../src/renderer/shared/model';
import { ToastProvider } from '../../src/renderer/ui';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;

export function unmount(): void {
  if (root) act(() => root!.unmount());
  host?.remove();
  root = null;
  host = null;
  document.body.innerHTML = '';
  localStorage.clear();
}

export async function mount(el: React.ReactElement, state: AppState, runs: Command[] = []): Promise<void> {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const store: any = {
    state,
    today: '2027-01-01',
    tomorrow: '2027-01-02',
    run: async (c: Command) => {
      runs.push(c);
      return state;
    },
    undoMark: () => ({ label: 'x', onClick() {} }),
    lastText: () => '',
    boot: {},
    audit: [],
  };
  const nav: any = { view: 'people', params: {}, go() {}, set() {}, guard: (f: () => void) => f(), setDirty() {} };
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(
      React.createElement(
        ToastProvider,
        null,
        React.createElement(
          StoreCtx.Provider,
          { value: store },
          React.createElement(
            NavCtx.Provider,
            { value: nav },
            React.createElement(
              ScopeCtx.Provider,
              { value: { office: null, all: null } as any },
              React.createElement(
                OrgCtx.Provider,
                { value: { org: null, setOrg() {}, sentAt: undefined, reload: async () => {} } },
                el,
              ),
            ),
          ),
        ),
      ),
    );
  });
}

const q = <T extends Element>(sel: string) => document.body.querySelector<T & HTMLElement>(sel)!;
export const $ = q;
export const all = (sel: string) => [...document.body.querySelectorAll<HTMLElement>(sel)];
export const text = () => document.body.textContent || '';
export const btn = (t: string) => all('button').find((b) => b.textContent?.trim().startsWith(t)) as HTMLButtonElement;
export const click = async (el: Element) => {
  await act(async () => {
    (el as HTMLElement).click();
  });
};
export const press = async (el: Element, type: string, init: Record<string, unknown> = {}) => {
  const e = new (type.startsWith('key') ? KeyboardEvent : MouseEvent)(type, {
    bubbles: true,
    cancelable: true,
    ...init,
  });
  await act(async () => {
    el.dispatchEvent(e);
  });
  return e;
};
export const write = async (el: HTMLInputElement, value: string) => {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
};
export const paste = async (el: Element, data: string) => {
  const e = new Event('paste', { bubbles: true, cancelable: true }) as any;
  e.clipboardData = { getData: () => data };
  await act(async () => {
    el.dispatchEvent(e);
  });
};
