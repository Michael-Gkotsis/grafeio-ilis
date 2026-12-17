// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// L4.3: `PoolProvider` calls `orgPool` only for a unit with offices below on the main desk, in the own scope, once after the first paint,
// and again when a package was taken or the day changed; the same pools keep the same array.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { addDesk, type OrgFile } from '../src/core/org';
import { emptyState } from '../src/core/model/state';
import { PoolProvider } from '../src/renderer/app/PoolProvider';
import { OrgCtx, ScopeCtx, StoreCtx, usePool } from '../src/renderer/shared/model';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => { vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }); });
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

const child = (id: string, at: string) => ({ id, level: 'company', name: id, last: { at, file: id } });
const unit = (at = '2026-12-16T08:00:00'): OrgFile => ({ self: { id: 'U', level: 'unit', name: 'Μονάδα' }, children: [child('A', at)], remindDays: 1 }) as OrgFile;
const company: OrgFile = { self: { id: 'C', level: 'company', name: 'Λόχος' }, children: [], remindDays: 1 } as OrgFile;

let seen: ReturnType<typeof usePool>[] = [];
const Probe = () => { seen.push(usePool()); return null; };

async function mount(org: OrgFile | null, orgPool: () => Promise<unknown>, today = '2026-12-16', scope: object = {}) {
  (window as any).api = { orgPool };
  const store: any = { state: emptyState(), today, tomorrow: '2026-12-17' };
  const sc: any = { office: null, all: null, loading: false, setScope() {}, notice: null, closeNotice() {}, ...scope };
  const tree = (o: OrgFile | null, t: string) => React.createElement(StoreCtx.Provider, { value: { ...store, today: t } }, React.createElement(ScopeCtx.Provider, { value: sc }, React.createElement(OrgCtx.Provider, { value: { org: o, setOrg() {}, sentAt: undefined, reload: async () => {} } }, React.createElement(PoolProvider, null, React.createElement(Probe)))));
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => { root!.render(tree(org, today)); });
  const again = async (o: OrgFile | null, t = today) => { await act(async () => { root!.render(tree(o, t)); }); await act(async () => { vi.runAllTimers(); }); };
  return again;
}
const answer = (pools: unknown[] = []) => vi.fn(async () => ({ ok: true, pools, at: '2026-12-16' }));

describe('PoolProvider', () => {
  it('a company never calls orgPool', async () => {
    seen = []; const spy = answer();
    await mount(company, spy);
    await act(async () => { vi.runAllTimers(); });
    expect(spy).not.toHaveBeenCalled();
    expect(seen.at(-1)!.pools).toEqual([]);
  });
  it('a unit with offices below calls it once after the paint, and again when a package was taken or the day changed', async () => {
    seen = []; const spy = answer();
    const again = await mount(unit(), spy);
    expect(spy).not.toHaveBeenCalled(); // not before the first paint
    await act(async () => { vi.runAllTimers(); });
    expect(spy).toHaveBeenCalledTimes(1);
    await again(unit());
    expect(spy).toHaveBeenCalledTimes(1);
    await again(unit('2026-12-16T09:00:00'));
    expect(spy).toHaveBeenCalledTimes(2);
    await again(unit('2026-12-16T09:00:00'), '2026-12-17');
    expect(spy).toHaveBeenCalledTimes(3);
  });
  it('the same answer keeps the same pools array; a child scope never calls; a desk that is not the main one calls (L4.8)', async () => {
    seen = []; const one = { id: 'A', name: 'A', index: 0, people: [], gone: [], statuses: [], none: [], duties: {} };
    const spy = answer([one]);
    const again = await mount(unit(), spy);
    await act(async () => { vi.runAllTimers(); });
    const first = seen.at(-1)!.pools;
    expect(first).toHaveLength(1);
    await again(unit('2026-12-16T10:00:00'));
    expect(seen.at(-1)!.pools).toBe(first);
    const desks = addDesk(unit(), '2ο', ['duty'], 'd1'); if (!desks.ok) throw new Error(desks.error);
    const spy2 = answer();
    await act(async () => root!.unmount()); host?.remove();
    await mount({ ...desks.org, desk: 'd1' }, spy2);
    await act(async () => { vi.runAllTimers(); });
    expect(spy2).toHaveBeenCalledTimes(1);
    const spy3 = answer();
    await act(async () => root!.unmount()); host?.remove();
    await mount(unit(), spy3, '2026-12-16', { office: child('A', 'x') });
    await act(async () => { vi.runAllTimers(); });
    expect(spy3).not.toHaveBeenCalled();
  });
});
