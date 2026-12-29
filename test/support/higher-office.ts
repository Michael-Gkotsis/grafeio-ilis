// The whole app in jsdom for an office with offices below: the fake api behind the same guard the preload puts.
//
// Purpose: `openApp` renders `App` with `mockApi` wrapped in `guardApi`, records every api call with the guard's state
//   and the calls the guard stopped, and gives small helpers to press the menu and the office switch.
// Does NOT: assert anything, or stand for Electron (the real preload is shared/ipc/guard.ts, used here as it is).
// Owner layer: test support. Covering test: test/higher-office-{start,today}.test.ts.
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { emptyState } from '../../src/core/model/state';
import type { OrgFile } from '../../src/core/org';
import { App } from '../../src/renderer/app';
import { DEFAULT_PREFS } from '../../src/renderer/prefs';
import { mockApi } from '../../src/renderer/shared/api/mockApi';
import type { Api, Boot } from '../../src/shared/api';
import { GUARD, guardApi } from '../../src/shared/ipc/guard';
import { waitUntil } from './wait';

export interface Call {
  name: string;
  guarded: boolean;
}

export interface Opened {
  calls: Call[];
  /** Names of the calls the guard stopped. */
  blocked: string[];
  guarded: () => boolean;
  text: (selector: string) => string;
  press: (label: string, inside?: string) => Promise<void>;
  until: (done: () => boolean, what: string) => Promise<void>;
  /** What main's `push()` does: tells every listener that subscribed with the guard off. */
  emitRemote: () => Promise<void>;
  close: () => void;
}

export interface OpenOpts {
  /** The office file; missing = the fake unit with three companies. */
  org?: (mock: OrgFile) => OrgFile;
  /** What main says at start: the office has offices below. */
  hasOffices?: boolean;
  /** Start with an empty own office (no soldiers, no cadre, nothing written). */
  emptyOffice?: boolean;
  /** Replaces methods of the fake api. */
  api?: (mock: Api) => Partial<Api>;
}

function browserStubs(): void {
  Object.assign(window, { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
  Object.assign(globalThis, {
    IS_REACT_ACT_ENVIRONMENT: true,
    ResizeObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  });
  window.scrollTo = () => {};
  localStorage.setItem('grafeio.prefs', JSON.stringify({ ...DEFAULT_PREFS, sizeSeen: true }));
}

export async function openApp({ org, hasOffices = true, emptyOffice, api: over }: OpenOpts = {}): Promise<Opened> {
  browserStubs();
  const mock = mockApi();
  const calls: Call[] = [];
  const blocked: string[] = [];
  let on = false;
  const logged = Object.fromEntries(
    Object.entries(mock).map(([name, fn]) => [
      name,
      (...args: unknown[]) => {
        calls.push({ name, guarded: on });
        return (fn as (...a: unknown[]) => unknown)(...args);
      },
    ]),
  ) as unknown as Api;
  if (org) {
    logged.orgRead = async () => {
      const read = await mock.orgRead();
      return read.ok ? { ...read, org: org(read.org) } : read;
    };
  }
  if (emptyOffice) {
    logged.boot = async () => ({ ...(await mock.boot()), state: emptyState(), audit: [] });
    logged.sync = async () => ({ ...(await mock.sync()), changes: emptyState(), newAudit: [], audit: [] });
  }
  if (over) Object.assign(logged, over(mock));
  const listeners = new Set<() => void>();
  logged.onRemote = (cb) => {
    listeners.add(cb);
    return () => listeners.delete(cb);
  };
  const guarded = guardApi(logged as unknown as Parameters<typeof guardApi>[0], () => on) as unknown as Record<
    string,
    (...a: unknown[]) => unknown
  >;
  const api = Object.fromEntries(
    Object.keys(logged).map((name) => [
      name,
      (...args: unknown[]) => {
        const kind = GUARD[name as keyof typeof GUARD];
        if (on && kind !== 'pass' && kind !== 'unsub') blocked.push(name);
        return guarded[name](...args);
      },
    ]),
  );
  api.guard = (v: unknown) => {
    on = !!v;
  };
  Object.assign(window, { api });
  const boot: Boot = {
    ...(await logged.boot()),
    ...(hasOffices && { hasOffices: true as const }),
  };
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root: Root = createRoot(host);
  await act(async () => root.render(createElement(App, { boot })));
  const text = (selector: string) => document.querySelector(selector)?.textContent ?? '';
  const until = (done: () => boolean, what: string) => waitUntil(done, what);
  const press = async (label: string, inside = 'body') => {
    const find = () =>
      [...document.querySelectorAll<HTMLElement>(`${inside} button, ${inside} [role=menuitem]`)].find((b) =>
        (b.textContent ?? '').trim().includes(label),
      );
    await until(() => !!find(), 'the button «' + label + '»');
    await act(async () => find()!.click());
  };
  const emitRemote = () => act(async () => listeners.forEach((cb) => cb()));
  const close = () => {
    act(() => root.unmount());
    host.remove();
    localStorage.clear();
  };
  return { calls, blocked, guarded: () => on, text, press, until, emitRemote, close };
}
