// The joined state of a higher office stays usable on the target PC.
//
// Purpose: time of `mergedOf` (read of the copies + join), size of the joined state as sent and the heap it holds, for 11
//   and 30 offices of 150 soldiers and 25 cadre with one year of duties; the first ΗΚΑΙ count of the joined state.
// Does NOT: check the numbers (test/levels-joined-state.test.ts).
// Why: there is no limit on the number of offices (the old limit was 9), and the PC has 2 GB of memory and an Atom. The
//   limits are for this machine and generous: they catch a change that makes the entries or the join much heavier.
import { beforeAll, describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import v8 from 'v8';
import vm from 'vm';
import { performance } from 'perf_hooks';
import { benchState } from '../bench/state';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import { addDays, type ISODate } from '../src/core/lib/dates';
import type { ChildOffice, OrgFile } from '../src/core/org';
import type { AppState } from '../src/core/model/state';
import { Store } from '../src/main/db';
import { loadMirror, mergedOf } from '../src/main/shared/db/mirror';

const TODAY: ISODate = '2026-12-31';
const WASM = path.resolve('node_modules/sql.js/dist/sql-wasm.wasm');
const MB = 1024 * 1024;
v8.setFlagsFromString('--expose-gc');
const gc = vm.runInNewContext('gc') as () => void;
const heapMb = (): number => (gc(), process.memoryUsage().heapUsed / MB);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gil-perf-joined-'));
const kid = (i: number): ChildOffice => ({ id: `off-${i}`, level: 'company', name: `Λόχος ${i + 1}` });
let own: AppState;

/** One company: 150 soldiers, 25 cadre, 365 days of duties behind and 14 ahead. */
function company(): AppState {
  const s = benchState({ n: 150, days: 365, fut: 14, end: TODAY });
  const more = Array.from({ length: 25 - s.cadreList.length }, (_, i) => ({ ...s.cadreList[i % 6], id: 'x' + i }));
  return { ...s, cadreList: [...s.cadreList, ...more] };
}

beforeAll(async () => {
  own = company();
  const dir = path.join(tmp, 'db');
  fs.mkdirSync(dir);
  const store = new Store(dir, WASM);
  await store.open();
  store.commit(own);
  store.flush();
  store.close();
  for (let i = 0; i < 30; i++) {
    const to = path.join(tmp, 'orgs', kid(i).id);
    fs.mkdirSync(to, { recursive: true });
    fs.copyFileSync(path.join(dir, 'ilh.db'), path.join(to, 'ilh.db'));
  }
}, 600_000);

async function measure(count: number) {
  const children = Array.from({ length: count }, (_, i) => kid(i));
  const org: OrgFile = { self: { id: 'up', level: 'unit', name: 'Μονάδα' }, children, remindDays: 1 };
  const a = performance.now();
  for (const c of children) await loadMirror(tmp, WASM, c.id);
  const read = performance.now() - a;
  const base = heapMb();
  const b = performance.now();
  const joined = await mergedOf(tmp, WASM, children, own.settings, { org, state: own, rules: own.rules });
  const all = performance.now() - b;
  const heap = heapMb() - base;
  const sent = JSON.stringify(joined).length / MB;
  const c = performance.now();
  hkaiCounts(joined, TODAY);
  const first = performance.now() - c;
  const d = performance.now();
  hkaiCounts(joined, addDays(TODAY, -1));
  const next = performance.now() - d;
  const entries = Object.values(joined.dutyLog).reduce((n, l) => n + l.length, 0);
  console.log(
    `${count} offices + own: read ${read.toFixed(0)} ms, read+join ${all.toFixed(0)} ms, heap +${heap.toFixed(0)} MB, ` +
      `sent ${sent.toFixed(1)} MB, people ${joined.people.length}, duty entries ${entries}, ` +
      `ΗΚΑΙ first ${first.toFixed(0)} ms, next day ${next.toFixed(0)} ms`,
  );
  return { all, heap, sent, first, next };
}

describe('joined state of a higher office', () => {
  it('11 offices: <= 15 s, <= 60 MB heap', async () => {
    const m = await measure(11);
    expect(m.all).toBeLessThanOrEqual(15_000);
    expect(m.heap).toBeLessThanOrEqual(60);
  }, 120_000);

  it('30 offices: <= 40 s, <= 150 MB heap, one ΗΚΑΙ count <= 1 s', async () => {
    const m = await measure(30);
    expect(m.all).toBeLessThanOrEqual(40_000);
    expect(m.heap).toBeLessThanOrEqual(150);
    expect(m.sent).toBeLessThanOrEqual(36); // MB; most of it is the statuses (every exit of a year)
    expect(Math.max(m.first, m.next)).toBeLessThanOrEqual(1000);
  }, 300_000);
});
