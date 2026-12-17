// L4.8: the pool file of the main desk, so the desk that owns «Υπηρεσίες» fills the unit seats with company soldiers.
//
// Purpose: the pure reader and hash (`core/org/deskPool.ts`), the file rules (`deskPoolFile.ts`: write only on change, remove with
//   no pools), a real round of main and a desk (`deskRoundIn`), the cache that serves the same array until the file changes
//   (`poolCache.ts`), a fill on the duty desk over the desk pools and the guards that reach the main desk and its answer `ext`.
// Does NOT: open a window or use a timer (poll.ts).
// Why: found by bench/levels-unit-duty-e2e.mjs scenario J: `poolsNow()` was `[]` on every desk that is not the main one.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { apply } from '../src/shared/commands';
import { Store } from '../src/main/db';
import { poolsOf } from '../src/main/shared/db/pool';
import { runOnPools } from '../src/main/features/commands/onPools';
import { readDeskPoolFile, writeDeskPoolFile, poolFileName } from '../src/main/features/org/deskPoolFile';
import {
  belowIndex,
  deskPoolJson,
  deskPoolSig,
  extRows,
  poolWindow,
  readDeskPool,
  type ChildOffice,
  type PoolOffice,
} from '../src/core/org';
import type { Person } from '../src/core/model/person';
import { emptyState } from '../src/core/model/state';
import type { BlockDef } from '../src/core/model/duty';
import { fakePeople } from './fixtures';
import { makeWorld, round, settle, setGuard, tmp, WASM } from './support/desk-sync-world';

const DATA = vi.hoisted(() => {
  const fsx = require('fs') as typeof import('fs');
  const osx = require('os') as typeof import('os');
  const pathx = require('path') as typeof import('path');
  return fsx.mkdtempSync(pathx.join(osx.tmpdir(), 'gil-deskpool-data-'));
});
vi.mock('../src/main/app/paths', () => ({ DATA }));

const DAY = '2026-10-13';
const kid = (i: number): ChildOffice => ({ id: `kid-${i}`, level: 'company', name: `Λόχος ${i}` });
const soldiers = (n: number): Person[] => fakePeople(n).map((p) => ({ ...p, post: null, si: 'Ι1', rank: 'ΣΤΡ' }));
const BLOCK: BlockDef = {
  id: 'u1',
  kind: 'th',
  name: 'ΦΡΟΥΡΑ ΜΟΝΑΔΑΣ',
  armed: false,
  custom: true,
  posts: [1, 2, 3].map((i) => ({ k: 'u1s' + i, label: 'Θ' + i, short: 'Θ' + i })),
};

let pools: PoolOffice[];
beforeAll(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gil-deskpool-copy-'));
  const st = new Store(dir, WASM);
  await st.open();
  st.commit({ ...st.state, people: soldiers(6) });
  st.flush();
  const db = fs.readFileSync(path.join(dir, 'ilh.db'));
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'gil-deskpool-pools-'));
  for (const id of ['kid-0', 'kid-1']) {
    fs.mkdirSync(path.join(data, 'orgs', id), { recursive: true });
    fs.writeFileSync(path.join(data, 'orgs', id, 'ilh.db'), db);
  }
  pools = await poolsOf(data, WASM, [kid(0), kid(1)], DAY, 'office-1');
}, 60_000);

describe('the reader and the hash', () => {
  const win = { at: DAY, from: poolWindow(DAY).from, to: poolWindow(DAY).to };
  it('reads what was written and the hash is stable', () => {
    const json = JSON.parse(JSON.stringify(deskPoolJson('office-1', pools, win)));
    const back = readDeskPool(json, 'office-1');
    expect(back?.pools).toEqual(pools);
    expect(back?.sig).toBe(deskPoolSig(pools));
    expect(deskPoolSig(pools)).toBe(deskPoolSig(JSON.parse(JSON.stringify(pools))));
    expect(deskPoolSig(pools.slice(1))).not.toBe(deskPoolSig(pools));
  });
  it('never throws and refuses junk, another office, another version, another kind', () => {
    const good = JSON.parse(JSON.stringify(deskPoolJson('office-1', pools, win)));
    expect(readDeskPool(good, 'office-2')).toBeNull();
    expect(readDeskPool({ ...good, v: 2 }, 'office-1')).toBeNull();
    expect(readDeskPool({ ...good, kind: 'x' }, 'office-1')).toBeNull();
    for (const junk of [
      null,
      5,
      'x',
      [],
      {},
      { ...good, pools: 'x' },
      { ...good, pools: [] },
      { ...good, pools: [null, 3] },
    ])
      expect(readDeskPool(junk, 'office-1')).toBeNull();
  });
  it('drops junk inside a pool and keeps the good rest', () => {
    const good = JSON.parse(JSON.stringify(deskPoolJson('office-1', pools, win)));
    good.pools[0].people.push(null, { nope: 1 });
    good.pools[0].duties['bad-day'] = [{ id: 1 }];
    good.pools.push({ id: '', name: 'x', index: 0 });
    const back = readDeskPool(good, 'office-1');
    expect(back?.pools).toHaveLength(2);
    expect(back?.pools[0].people).toEqual(pools[0].people);
    expect(back?.pools[0].duties).toEqual(pools[0].duties);
  });
});

describe('the file of the main desk', () => {
  it('writes only on change, again when the file is gone, and removes it with no pools', () => {
    const dir = tmp('gi-dpool-');
    const file = path.join(dir, poolFileName('office-1'));
    expect(writeDeskPoolFile(dir, 'office-1', pools, DAY)).toBe('wrote');
    const t = fs.statSync(file).mtimeMs;
    fs.utimesSync(file, new Date(t - 5000), new Date(t - 5000));
    expect(writeDeskPoolFile(dir, 'office-1', pools, DAY)).toBe('same');
    expect(fs.statSync(file).mtimeMs).toBeLessThan(t);
    expect(readDeskPoolFile(dir, 'office-1')?.pools).toEqual(pools);
    expect(readDeskPoolFile(dir, 'office-2')).toBeNull();
    expect(writeDeskPoolFile(dir, 'office-1', pools.slice(1), DAY)).toBe('wrote');
    fs.rmSync(file);
    expect(writeDeskPoolFile(dir, 'office-1', pools.slice(1), DAY)).toBe('wrote');
    expect(writeDeskPoolFile(dir, 'office-1', [], DAY)).toBe('removed');
    expect(fs.existsSync(file)).toBe(false);
    expect(writeDeskPoolFile(dir, 'office-1', [], DAY)).toBe('same');
  });
  it('writes nothing before the first load (no day) and keeps the old file', () => {
    const dir = tmp('gi-dpool-');
    writeDeskPoolFile(dir, 'office-1', pools, DAY);
    expect(writeDeskPoolFile(dir, 'office-1', [], '')).toBe('same');
    expect(fs.existsSync(path.join(dir, poolFileName('office-1')))).toBe(true);
  });
});

describe('a round, the cache and the duty desk', () => {
  it('the main desk writes, a desk reads and serves one stable array, drops it when the file goes or the desk leaves', async () => {
    const { saveOrg } = await import('../src/main/features/org/orgDisk');
    const cache = await import('../src/main/features/org/poolCache');
    const w = await makeWorld();
    saveOrg(DATA, { ...w.d3.org });
    const main = { pools: () => ({ pools, day: DAY }) };
    await round(w.main, w.folder, undefined, main);
    expect(fs.existsSync(path.join(w.folder, poolFileName('office-1')))).toBe(true);
    // the file is never mistaken for a desk file
    expect(fs.readdirSync(w.folder).filter((n) => n.endsWith('.gdk'))).toHaveLength(1);
    await round(w.d3, w.folder, undefined, { takePool: cache.setDeskPools });
    await cache.reloadPools();
    const first = cache.poolsNow();
    expect(first).toHaveLength(2);
    expect(cache.poolDay()).toBe(DAY);
    await round(w.main, w.folder, undefined, main);
    await round(w.d3, w.folder, undefined, { takePool: cache.setDeskPools });
    expect(cache.poolsNow()).toBe(first); // the SAME identity: `withBelow` caches by it
    // a changed pool gives a new array
    await round(w.main, w.folder, undefined, { pools: () => ({ pools: pools.slice(1), day: DAY }) });
    await round(w.d3, w.folder, undefined, { takePool: cache.setDeskPools });
    expect(cache.poolsNow()).not.toBe(first);
    expect(cache.poolsNow()).toHaveLength(1);
    // the cache file brings it back at start
    expect(fs.existsSync(path.join(DATA, 'cache', 'facts', 'desk-pool.json.gz'))).toBe(true);
    // no pools: the main desk removes the file and the desk drops them
    await round(w.main, w.folder, undefined, { pools: () => ({ pools: [], day: DAY }) });
    await round(w.d3, w.folder, undefined, { takePool: cache.setDeskPools });
    expect(cache.poolsNow()).toHaveLength(0);
    // a desk that left the list serves nothing
    await round(w.main, w.folder, undefined, main);
    await round(w.d3, w.folder, undefined, { takePool: cache.setDeskPools });
    expect(cache.poolsNow()).toHaveLength(2);
    saveOrg(DATA, { ...w.d3.org, desks: (w.d3.org.desks ?? []).filter((d) => d.id !== 'd3') });
    await cache.reloadPools();
    expect(cache.poolsNow()).toHaveLength(0);
  });

  it('the duty desk fills over the desk pools and its guards reach the main desk and its `ext` rows', async () => {
    const w = await makeWorld();
    const prev = { ...emptyState(), people: soldiers(0), settings: { ...emptyState().settings, blocks: [BLOCK] } };
    const r = runOnPools(prev, pools, (s) => apply(s, { t: 'autofill', date: DAY }, { today: DAY, newId: () => 'x' }));
    const seats = r.state.guards[DAY] ?? {};
    const pids = Object.values(seats).filter(Boolean) as number[];
    expect(pids.length).toBe(3);
    expect(pids.every((p) => belowIndex(p) !== null)).toBe(true);
    setGuard(w.d3, DAY, seats);
    await settle(w);
    const onMain = w.main.store.state;
    expect(Object.values(onMain.guards[DAY] ?? {})).toEqual(Object.values(seats));
    const win = poolWindow(DAY);
    const rows = [0, 1].flatMap((i) => extRows(onMain, i, 'Μονάδα', win.from, win.to));
    expect(rows).toHaveLength(3);
  });
});
