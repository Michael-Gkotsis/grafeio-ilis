// Bridge: the UI sees only these functions (contextIsolation, no Node in the renderer).
//
// Purpose: exposes `window.api`, built from the INVOKE and EVENTS tables of shared/ipc/contract.ts.
// Does NOT: contain any channel string, any logic, or validate input; it only forwards.
// Owner layer: preload.
// Why: 77 hand-written arrows used to repeat every channel and argument list; the table says it once and the type
//   system checks it against `Api`.
// Covering test: test/ipc-contract.test.ts.
import { contextBridge, ipcRenderer, webFrame } from 'electron';
import { EVENTS, INVOKE } from '../shared/ipc/contract';
import { guardApi } from '../shared/ipc/guard';
import { buildInvokers } from '../shared/ipc/spec';
import type { Api } from '../shared/ipc/types';

/** `on` + the unsubscribe function; the listener drops the IPC event and hands only the payload to the callback. */
const subscribe = (channel: string) => (cb: (payload: unknown) => void) => {
  const listener = (_e: unknown, payload: unknown) => cb(payload);
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
};

const invokers = buildInvokers(INVOKE, (channel, ...args) => ipcRenderer.invoke(channel, ...args));
const events = Object.fromEntries(Object.entries(EVENTS).map(([method, { channel }]) => [method, subscribe(channel)]));
// The object contextBridge exposes is frozen, so the guard lives here: a private flag, set only by `guard(on)`.
let guarded = false;
const methods = guardApi({ ...invokers, ...events } as Record<string, (...a: never[]) => unknown>, () => guarded);
const api = {
  ...methods,
  guard: (on: boolean) => {
    guarded = !!on;
  },
  // PE.3: the real page zoom of this window; a bad number is ignored (Electron would throw).
  setZoom: (factor: number) => {
    if (Number.isFinite(factor) && factor > 0.25 && factor < 5) webFrame.setZoomFactor(factor);
  },
} as unknown as Api;
contextBridge.exposeInMainWorld('api', api);
