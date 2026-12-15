// L2.5: a save with the journal on costs at most 10% (+2 ms) more than a save with it off.
//
// Purpose: one day of a company (a filled guard day and 3 statuses) on `benchState({ n: 150, days: 120, full: true })`:
//   commit + history row + write of the file, median of 30, journal off against on.
// Does NOT: check the rows (test/levels-journal.test.ts).
// Why: the plan (Michael 15/12) says «A save with the journal on: at most +10% of a save today». The limit is for this
//   machine; the Atom PC is slower, so it is tight on purpose.
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { performance } from 'perf_hooks';
import { Store } from '../src/main/db';
import { apply } from '../src/shared/commands';
import { addDays } from '../src/core/lib/dates';
import type { AppState } from '../src/core/model/state';
import { benchState } from '../bench/state';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const END = '2026-12-14' as const;
const median = (xs: number[]): number => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

async function saves(base: AppState, a: AppState, b: AppState, on: boolean): Promise<number> {
  const st = new Store(fs.mkdtempSync(path.join(os.tmpdir(), 'gi-jperf-')), WASM);
  await st.open();
  st.commit(base);
  if (on) st.setJournal({ office: 'perf', desk: 'main' });
  st.flush();
  const xs: number[] = [];
  for (let i = 0; i < 40; i++) {
    const next = i % 2 ? b : a; // every save changes the same records back and forth
    const t0 = performance.now();
    const patch = st.commit(next);
    st.addAudit({ at: '10:00', day: END, text: 'x', files: [], source: 'app', undoable: true }, patch);
    if (i >= 10) xs.push(performance.now() - t0);
  }
  st.close();
  return median(xs);
}

describe('journal save cost', () => {
  it('on <= 1.10 x off + 2 ms', async () => {
    const s = benchState({ n: 150, days: 120, end: END, full: true });
    const ctx = {
      today: END,
      newId: (() => {
        let i = 0;
        return () => 'j' + ++i;
      })(),
    };
    const day = addDays(END, 1);
    let b = apply(s, { t: 'autofill', date: day }, ctx).state;
    for (const p of [5, 6, 7])
      b = apply(
        b,
        { t: 'declare', cmd: { type: 'LEAVE', kind: 'Κανονική', pids: [p], from: END, to: addDays(END, 2) } },
        ctx,
      ).state;
    const rowsB = Object.keys(b.guards[day] || {}).length;
    const off: number[] = [];
    const on: number[] = [];
    for (let r = 0; r < 3; r++) {
      off.push(await saves(s, s, b, false));
      on.push(await saves(s, s, b, true));
    }
    const mOff = median(off);
    const mOn = median(on);
    console.log(
      `journal save: off ${mOff.toFixed(2)} ms, on ${mOn.toFixed(2)} ms (seats of the day ${rowsB}, statuses ${b.statuses.length - s.statuses.length})`,
    );
    expect(mOn).toBeLessThanOrEqual(mOff * 1.1 + 2);
  }, 120000);
});
