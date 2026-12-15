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
    expect(all.ok).toBe(false);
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
