// L3.3b perf: one round of the desk exchange with 200 rows on a company-size state.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { performance } from 'perf_hooks';
import type { DeskRow } from '../src/core/org';
import { Store } from '../src/main/db';
import { journalCtxOf } from '../src/main/features/org/journalCtx';
import { deskRoundIn } from '../src/main/features/org/deskRound';
import { applyRemote, type Origin, type RemoteOpts } from '../src/main/shared/db/remoteApply';
import { SCHEMA_VERSION } from '../src/main/shared/db/schema';
import { benchState } from '../bench/state';
import { orgFor, WASM } from './support/desk-sync-world';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gi-dsperf-'));

describe('desk round cost', () => {
  it('200 rows from a desk on 180 people x 120 days: read, apply, positions, prune, own file, in at most 150 ms', async () => {
    const folder = tmp();
    const open = async (id: string) => {
      const st = new Store(tmp(), WASM);
      await st.open();
      st.commit(benchState({ n: 180, days: 120, end: '2026-12-14', full: true }));
      st.flush();
      const org = orgFor(id);
      st.setJournal(journalCtxOf(org));
      return { st, org };
    };
    const main = await open('main');
    const d2 = await open('d2');
    const env = (p: { st: Store; org: ReturnType<typeof orgFor> }, k: number) => ({
      store: p.st,
      org: p.org,
      apply: (rows: readonly DeskRow[], origin: Origin, opts: RemoteOpts) =>
        applyRemote(p.st, rows, origin, p.org, undefined, opts),
      at: `2026-12-16T10:${String(k % 60).padStart(2, '0')}:00`,
      appVersion: '1',
      schema: SCHEMA_VERSION,
    });
    const ms: number[] = [];
    for (let k = 0; k < 7; k++) {
      // d2 changes 200 people (its own area) and writes its file
      const people = d2.st.state.people;
      d2.st.commit({ ...d2.st.state, people: people.map((p, i) => (i < 200 ? { ...p, notes: 'ν' + k + i } : p)) });
      await deskRoundIn(env(d2, k * 2), folder);
      const t0 = performance.now();
      const r = await deskRoundIn(env(main, k * 2 + 1), folder);
      ms.push(performance.now() - t0);
      expect(r.ok).toBe(true);
      expect(r.applied).toBeGreaterThan(100);
    }
    const med = [...ms].sort((a, b) => a - b)[3];
    console.log(`desk round, main desk reads ~180 rows: ${med.toFixed(1)} ms (median of 7)`);
    expect(med).toBeLessThan(150);
  }, 120000);

  it('5,000 waiting rows on a desk: its round and the round of the main desk that reads them stay under 2 s', async () => {
    const folder = tmp();
    const open = async (id: string) => {
      const st = new Store(tmp(), WASM);
      await st.open();
      st.commit(benchState({ n: 180, days: 120, end: '2026-12-14', full: true }));
      st.flush();
      const org = orgFor(id);
      st.setJournal(journalCtxOf(org));
      return { st, org };
    };
    const main = await open('main');
    const d2 = await open('d2');
    const env = (p: { st: Store; org: ReturnType<typeof orgFor> }, minute: number) => ({
      store: p.st,
      org: p.org,
      apply: (rows: readonly DeskRow[], origin: Origin, opts: RemoteOpts) =>
        applyRemote(p.st, rows, origin, p.org, undefined, opts),
      at: `2026-12-16T11:${String(minute).padStart(2, '0')}:00`,
      appVersion: '1',
      schema: SCHEMA_VERSION,
    });
    await deskRoundIn(env(d2, 0), folder);
    await deskRoundIn(env(main, 1), folder);
    for (let k = 0; k < 28; k++) {
      const s = d2.st.state;
      d2.st.commit({ ...s, people: s.people.map((p) => ({ ...p, notes: 'ν' + k })) });
    }
    // main changed some of the same people meanwhile: the desk has to hold them back, main has to note them
    const s = main.st.state;
    main.st.commit({ ...s, people: s.people.map((p, i) => (i < 40 ? { ...p, notes: 'κύριο' } : p)) });
    await deskRoundIn(env(main, 2), folder);
    const timed = async (p: typeof main, minute: number): Promise<number> => {
      const t0 = performance.now();
      const r = await deskRoundIn(env(p, minute), folder);
      expect(r.ok).toBe(true);
      return performance.now() - t0;
    };
    const deskMs = await timed(d2, 3);
    const mainMs = await timed(main, 4);
    console.log(`5,000 waiting rows: desk round ${deskMs.toFixed(0)} ms, main round ${mainMs.toFixed(0)} ms`);
    expect(deskMs).toBeLessThan(2000);
    expect(mainMs).toBeLessThan(2000);
    expect(main.st.state.people.filter((p) => p.notes === 'ν27')).toHaveLength(d2.st.state.people.length);
  }, 120000);
});
