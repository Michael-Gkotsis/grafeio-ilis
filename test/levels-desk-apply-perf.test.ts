// L3.3a perf: 200 rows of another desk into the live database, with the state read again, on a company-size state.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { performance } from 'perf_hooks';
import { Store } from '../src/main/db';
import { applyRemote } from '../src/main/shared/db/remoteApply';
import { journalCtxOf } from '../src/main/features/org/journalCtx';
import { addDesk, readOrg, type ChangeRow } from '../src/core/org';
import { benchState } from '../bench/state';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');

describe('live apply cost', () => {
  it('200 rows on 180 people x 120 days, with the reload, in at most 150 ms', async () => {
    const st = new Store(fs.mkdtempSync(path.join(os.tmpdir(), 'gi-dperf-')), WASM);
    await st.open();
    st.commit(benchState({ n: 180, days: 120, end: '2026-12-14', full: true }));
    st.flush();
    const r = addDesk({ ...readOrg(null, () => 'o1'), desk: 'main' }, '3ο Γραφείο', ['people'], 'd3');
    if (!r.ok) throw new Error(r.error);
    st.setJournal(journalCtxOf(r.org));
    const people = st.state.people;
    const rows = (k: number): ChangeRow[] =>
      Array.from({ length: 200 }, (_, i) => ({
        n: i + 1,
        tbl: 'person',
        key: String(people[i % 180].id),
        data: JSON.stringify({ ...people[i % 180], notes: 'ν' + k + i }),
      }));
    const ms: number[] = [];
    for (let k = 0; k < 7; k++) {
      const t0 = performance.now();
      applyRemote(st, rows(k), { desk: 'd3', name: '3ο Γραφείο' }, r.org);
      ms.push(performance.now() - t0);
    }
    const t1 = performance.now();
    (st as unknown as { load(): void }).load();
    const load = performance.now() - t1;
    const med = [...ms].sort((a, b) => a - b)[3];
    console.log(
      `apply 200 rows + reload + write: ${med.toFixed(1)} ms (median of 7); reload alone ${load.toFixed(1)} ms`,
    );
    expect(med).toBeLessThan(150);
    // making the 180 people x 120 days takes about 25 s; vitest 3 also stops a test whose own code never waits
  }, 180_000);
});
