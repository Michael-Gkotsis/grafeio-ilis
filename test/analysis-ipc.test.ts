// «Αναλύσεις»: the question runs in the worker thread and gives the same answer as `runQuery` in the main thread; a copy
// stays in memory while its file is the same; a missing copy is a Greek sentence, not a throw.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { buildSync } from 'esbuild';
import { beforeAll, describe, expect, it } from 'vitest';
import { runQuery } from '../src/core/analytics/query';
import type { Query } from '../src/core/analytics/types';
import { INVOKE } from '../src/shared/ipc/contract';
import { GUARD } from '../src/shared/ipc/guard';
import { cachedBy, forgetStates, runAnalysis } from '../src/main/shared/db/analysis';
import { off, useWorker, workerUp } from '../src/main/offload';
import { Store } from '../src/main/db';
import { KEEP_ALL } from '../src/main/shared/db/analysisAll';
import { benchState } from '../bench/state';
import { fakeState } from './fixtures';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ilh-analysis-'));
const Q: Query = {
  source: 'people',
  range: { from: '2026-10-01', to: '2026-10-31' },
  by: [{ field: 'room' }],
  measure: { kind: 'count' },
};
beforeAll(() => {
  buildSync({
    entryPoints: [path.join(__dirname, '..', 'src', 'main', 'worker.ts')],
    bundle: true,
    platform: 'node',
    target: 'node16',
    format: 'cjs',
    outfile: path.join(dir, 'worker.js'),
    logLevel: 'error',
    external: ['electron'],
  });
  useWorker(path.join(dir, 'worker.js'));
});

describe('analysisRun', () => {
  it('is a channel of the contract and passes the read-only guard (it only reads)', () => {
    expect(INVOKE.analysisRun.channel).toBe('analysis:run');
    expect(GUARD.analysisRun).toBe('pass');
  });
  it("the worker answers 'own' exactly as runQuery does, and takes a newer state", async () => {
    const s = fakeState(40);
    const far = await off('runQuery', ['own', dir, '', [], Q], () => Promise.reject(new Error('not here')), s);
    expect(workerUp()).toBe(true);
    expect(far).toEqual(runQuery(s, Q));
    const s2 = { ...s, people: s.people.slice(0, 10) };
    const far2 = await off('runQuery', ['own', dir, '', [], Q], () => Promise.reject(new Error('not here')), s2);
    expect(far2).toEqual(runQuery(s2, Q));
    expect(far2).not.toEqual(far);
  }, 30_000);
  it('a bad question is an error sentence, a missing copy too', async () => {
    const s = fakeState(5);
    const env = { dir, wasm: '', children: [] };
    const bad = await runAnalysis('own', env, s, { ...Q, source: 'nope' as never });
    expect(bad.ok).toBe(false);
    const none = await runAnalysis('abc', env, s, Q);
    expect(none).toEqual({ ok: false, error: 'Δεν υπάρχει αντίγραφο αυτού του γραφείου.' });
    const evil = await runAnalysis('../x', env, s, Q);
    expect(evil.ok).toBe(false);
    const all = await runAnalysis('ALL', env, s, Q);
    expect(all).toEqual({ ok: false, error: 'Δεν έχει έρθει ακόμα πακέτο από κανένα γραφείο.' });
    const broken = await runAnalysis('own', env, s, { ...Q, by: 5 as never });
    expect(broken.ok).toBe(false);
  });
});

describe('cachedBy', () => {
  it('loads again only when the file signature or the token changes, and keeps the last three', async () => {
    forgetStates();
    const a = fakeState(3);
    let loads = 0;
    const load = async () => {
      loads += 1;
      return a;
    };
    const tok = {};
    expect(await cachedBy('k', '1:1', tok, load)).toBe(a);
    expect(await cachedBy('k', '1:1', tok, load)).toBe(a);
    expect(loads).toBe(1);
    await cachedBy('k', '2:2', tok, load);
    await cachedBy('k', '2:2', {}, load);
    expect(loads).toBe(3);
    await cachedBy('k2', 's', null, load);
    await cachedBy('k3', 's', null, load);
    await cachedBy('k4', 's', null, load);
    expect(loads).toBe(6);
    await cachedBy('k', '2:2', null, load); // `k` was the oldest: gone
    expect(loads).toBe(7);
    expect(await cachedBy('none', 's', null, async () => null)).toBeNull();
  });
});

const WASM = path.resolve('node_modules/sql.js/dist/sql-wasm.wasm');
const RANGE = { from: '2026-11-20', to: '2026-12-10' };
const DUTIES: Query = {
  source: 'duties',
  range: RANGE,
  by: [{ field: 'office' }],
  filters: [{ op: 'is', field: 'filled', value: true }],
  measure: { kind: 'count' },
};

/** `count` offices whose copies are on disk (company i % 2 of two fake ones), as the folders of `orgs/<id>/ilh.db`. */
async function copiesOf(
  count: number,
): Promise<{ env: { dir: string; wasm: string; children: never[] | unknown[] }; own: ReturnType<typeof fakeState> }> {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'ilh-analysis-all-'));
  const bytes = await Promise.all(
    [24, 18].map(async (n, k) => {
      const tmp = path.join(data, 'make-' + k);
      fs.mkdirSync(tmp, { recursive: true });
      const st = new Store(tmp, WASM);
      await st.open();
      st.commit(benchState({ n, days: 30, fut: 0, end: '2026-12-10', full: true }));
      st.flush();
      st.close();
      return fs.readFileSync(path.join(tmp, 'ilh.db'));
    }),
  );
  const children = Array.from({ length: count }, (_, i) => ({
    id: 'off-' + i,
    level: 'company' as const,
    name: 'Λόχος ' + i,
  }));
  children.forEach((c, i) => {
    fs.mkdirSync(path.join(data, 'orgs', c.id), { recursive: true });
    fs.writeFileSync(path.join(data, 'orgs', c.id, 'ilh.db'), bytes[i % 2]);
  });
  return { env: { dir: data, wasm: WASM, children }, own: fakeState(3) };
}

describe('runAnalysis in «Όλη η Μονάδα»', () => {
  it.each([3, KEEP_ALL + 2])(
    '%i offices: duties come from every copy, and a new group on the same source answers again',
    async (count) => {
      forgetStates();
      const { env, own } = await copiesOf(count);
      const first = await runAnalysis('ALL', env as never, own, DUTIES);
      if (!first.ok) throw new Error(first.error);
      expect(first.rows).toHaveLength(count);
      expect(first.total).toBeGreaterThan(0);
      // one office alone gives the same number as its row
      const one = await runAnalysis('off-1', env as never, own, { ...DUTIES, by: [] });
      if (!one.ok) throw new Error(one.error);
      const row = first.rows.findIndex((r) => r.label === 'Λόχος 1');
      expect(first.cells[row][0]).toBe(one.total);
      // another group, same rows (with more than KEEP_ALL offices they come from the kept rows)
      const again = await runAnalysis('ALL', env as never, own, {
        ...DUTIES,
        by: [{ field: 'office' }, { field: 'kind' }],
      });
      expect(again.ok && again.total).toBe(first.total);
      // a copy that changed (a new package) is read again, whether the states were kept or not
      const orgs = path.join(env.dir, 'orgs');
      fs.copyFileSync(path.join(orgs, 'off-1', 'ilh.db'), path.join(orgs, 'off-0', 'ilh.db'));
      const changed = await runAnalysis('ALL', env as never, own, DUTIES);
      if (!changed.ok) throw new Error(changed.error);
      const at = (t: typeof changed, label: string) => t.cells[t.rows.findIndex((r) => r.label === label)][0];
      expect(at(changed, 'Λόχος 0')).toBe(at(changed, 'Λόχος 1'));
      expect(at(changed, 'Λόχος 0')).not.toBe(at(first, 'Λόχος 0'));
    },
    120_000,
  );
});
