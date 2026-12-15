// L2.2: the facts copy is cheap to make and cheap to read.
//
// Purpose: `daySeries` of one company for a year <= 300 ms (median of 3, after a warm run); reading the facts of 30 offices
//   <= 100 ms and <= 15 MB more heap.
// Does NOT: check the numbers (test/levels-facts.test.ts).
// Why: «Όλη η Μονάδα» must open at once with 30 offices; opening 30 databases took 15-20 s on the target PC.
//   The limits are for this machine; the Atom PC is slower, so they are tight on purpose.
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import zlib from 'zlib';
import { performance } from 'perf_hooks';
import { daySeries, factsWindow, FACTS_VERSION } from '../src/core/facts';
import { factsFile, readFacts } from '../src/main/shared/facts';
import { addDays, type ISODate } from '../src/core/lib/dates';
import type { AppState } from '../src/core/model/state';
import { benchState } from '../bench/state';

const TODAY: ISODate = '2026-12-31';
const MB = 1024 * 1024;
let big: AppState;
let dataDir: string;
let gc: (() => void) | undefined;

const ms = (f: () => void): number => {
  const a = performance.now();
  f();
  return performance.now() - a;
};

beforeAll(() => {
  big = benchState({ n: 150, days: 364, fut: 14, end: TODAY, full: true });
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gil-perf-facts-'));
  const w = factsWindow(TODAY);
  const sizes = [150, 120, 20];
  // three companies, written under 30 office ids: the files differ only by the id, as 30 real offices would be 30 files
  const series = sizes.map((n) =>
    daySeries(n === 150 ? big : benchState({ n, days: 100, fut: 14, end: TODAY }), w.from, w.to),
  );
  fs.mkdirSync(path.join(dataDir, 'cache', 'facts'), { recursive: true });
  for (let i = 0; i < 30; i++) {
    const id = `off-${i}`;
    fs.mkdirSync(path.join(dataDir, 'orgs', id), { recursive: true });
    fs.writeFileSync(path.join(dataDir, 'orgs', id, 'ilh.db'), 'x');
    const st = fs.statSync(path.join(dataDir, 'orgs', id, 'ilh.db'));
    const facts = {
      v: FACTS_VERSION,
      id,
      src: { size: st.size, mtimeMs: st.mtimeMs },
      made: 'x',
      series: series[i % 3],
    };
    fs.writeFileSync(factsFile(dataDir, id)!, zlib.gzipSync(JSON.stringify(facts)));
  }
  gc = (globalThis as { gc?: () => void }).gc;
}, 300_000);

describe('facts speed', () => {
  it('daySeries of one company for a year: median of 3 <= 300 ms', () => {
    const w = factsWindow(TODAY);
    daySeries(big, w.from, w.to); // warm run
    const xs = [0, 1, 2].map(() => ms(() => daySeries(big, addDays(TODAY, -364), TODAY)));
    expect([...xs].sort((a, b) => a - b)[1]).toBeLessThanOrEqual(300);
  });

  it('reading the facts of 30 offices <= 100 ms and <= 15 MB more heap', () => {
    gc?.();
    const before = process.memoryUsage().heapUsed;
    let kept: unknown[] = [];
    const t = ms(() => {
      kept = Array.from({ length: 30 }, (_, i) => readFacts(dataDir, `off-${i}`));
    });
    expect(kept.every((f) => f !== null)).toBe(true);
    expect(t).toBeLessThanOrEqual(100);
    // without `--expose-gc` the heap number is not reliable: only the time is checked
    if (gc) {
      gc();
      expect((process.memoryUsage().heapUsed - before) / MB).toBeLessThanOrEqual(15);
    }
  });
});
