// L4.2: the pool of five companies is cheap to cut, to read from its files, and to fill a unit day over.
//
// Purpose: `poolsOf` of 5 copies x 150 soldiers x 100 days of guards: cold <= 300 ms;
//   the first read of the cache files <= 60 ms, a read again with no change (the parsed files are kept) <= 5 ms;
//   `withBelow` + `fillDay` of one unit day with 6 seats <= 150 ms. Limits are for this machine.
// Does NOT: check the content (test/levels-pool-main.test.ts, test/levels-pool.test.ts).
// Why: the pool is made at start and after each package; the Atom PC must not wait for it.
import { beforeAll, describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { performance } from 'perf_hooks';
import { fillDay } from '../src/core/duty/autofill';
import { withBelow, type ChildOffice, type PoolOffice } from '../src/core/org';
import type { BlockDef } from '../src/core/model/duty';
import { emptyState, type AppState } from '../src/core/model/state';
import { Store } from '../src/main/db';
import { poolsOf } from '../src/main/shared/db/pool';
import { benchState } from '../bench/state';
import { fakePeople } from './fixtures';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const TODAY = '2026-12-31';
const kids: ChildOffice[] = [0, 1, 2, 3, 4].map((i) => ({ id: `kid-${i}`, level: 'company', name: `Λόχος ${i}` }));
let dataDir: string;
let pools: PoolOffice[];

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
async function time<T>(f: () => Promise<T> | T): Promise<number> {
  const a = performance.now();
  await f();
  return performance.now() - a;
}

beforeAll(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gil-poolperf-'));
  const st = new Store(dir, WASM);
  await st.open();
  st.commit(benchState({ n: 150, days: 100, fut: 14, end: TODAY, full: true }));
  st.flush();
  const db = fs.readFileSync(path.join(dir, 'ilh.db'));
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gil-poolperf-data-'));
  for (const k of kids) {
    fs.mkdirSync(path.join(dataDir, 'orgs', k.id), { recursive: true });
    fs.writeFileSync(path.join(dataDir, 'orgs', k.id, 'ilh.db'), db);
  }
}, 180_000);

describe('pool speed', () => {
  it('cold <= 300 ms, the cache files <= 60 ms, again with no change <= 5 ms', async () => {
    await poolsOf(dataDir, WASM, kids.slice(0, 1), TODAY, 'U'); // warm the engine on one office
    // the middle of 3 cold cuts: each waits for the disk about 50 times (fsync), and one wait of a second on the CI machine
    // made a single cut 1163 ms while every calculation of the same run had its normal speed (PR #931)
    const colds: number[] = [];
    for (let i = 0; i < 3; i++) {
      fs.rmSync(path.join(dataDir, 'cache'), { recursive: true, force: true });
      colds.push(
        await time(async () => {
          pools = await poolsOf(dataDir, WASM, kids, TODAY, 'U');
        }),
      );
    }
    const cold = median(colds);
    // the cold cut wrote the files and forgot what it had parsed: the first read parses the 5 files
    const files = await time(() => poolsOf(dataDir, WASM, kids, TODAY, 'U'));
    const runs: number[] = [];
    // a read again with no change parses nothing (CI ran 19-26 ms when every read parsed the files, PR #817)
    for (let i = 0; i < 7; i++) runs.push(await time(() => poolsOf(dataDir, WASM, kids, TODAY, 'U')));
    const warm = median(runs);
    console.log(
      `pool: cold ${colds.map((x) => x.toFixed(0)).join(' ')} ms, files ${files.toFixed(1)} ms, again ${warm.toFixed(2)} ms`,
    );
    expect(pools).toHaveLength(5);
    expect(cold).toBeLessThanOrEqual(300);
    expect(files).toBeLessThanOrEqual(60);
    expect(warm).toBeLessThanOrEqual(5);
  }, 60_000);

  it('withBelow + fillDay of one unit day with 6 seats <= 150 ms', () => {
    const block: BlockDef = {
      id: 'u1',
      kind: 'th',
      name: 'ΦΡΟΥΡΑ ΜΟΝΑΔΑΣ',
      armed: false,
      custom: true,
      posts: [1, 2, 3, 4, 5, 6].map((i) => ({ k: 'u1s' + i, label: 'Θ' + i, short: 'Θ' + i })),
    };
    const s0 = emptyState();
    const unit: AppState = {
      ...s0,
      people: fakePeople(10).map((p) => ({ ...p, post: null, si: 'Ι1', rank: 'ΣΤΡ' })),
      settings: { ...s0.settings, blocks: [block] },
    };
    fillDay(withBelow(unit, pools), TODAY); // warm
    const runs = [0, 1, 2].map(() => {
      const u = { ...unit };
      const a = performance.now();
      const r = fillDay(withBelow(u, pools), TODAY);
      expect(Object.values(r.guards[TODAY] ?? {}).filter(Boolean)).toHaveLength(6);
      return performance.now() - a;
    });
    const m = median(runs);
    console.log(`unit day fill over 5 pools: ${m.toFixed(0)} ms`);
    expect(m).toBeLessThanOrEqual(150);
  });
});
