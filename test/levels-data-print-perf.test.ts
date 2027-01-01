// The cost of one fingerprint: 150 soldiers and two years of duties and statuses.
import path from 'path';
import { describe, expect, it } from 'vitest';
import { printFile } from '../src/main/shared/db/dataPrint';
import { fakeState } from './fixtures';
import { WASM, pcFrom } from './support/desk-sync-world';

describe('fingerprint cost', () => {
  it('150 soldiers, 730 days', async () => {
    const pc = await pcFrom('main', null);
    const s = fakeState(150);
    const days = Array.from({ length: 730 }, (_, i) => new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10));
    const guards = Object.fromEntries(
      days.map((d, i) => [
        d,
        Object.fromEntries(Array.from({ length: 30 }, (_, k) => ['seat' + k, 1 + ((i + k) % 150)])),
      ]),
    );
    const statuses = Array.from({ length: 150 * 24 }, (_, i) => ({
      id: 's' + i,
      pid: 1 + (i % 150),
      type: 'LEAVE',
      from: days[i % 700],
      to: days[(i % 700) + 5],
      note: 'άδεια',
    }));
    pc.store.commit({ ...s, guards: guards as never, statuses: statuses as never });
    pc.store.flush();
    const file = path.join(pc.dir, 'ilh.db');
    const times: number[] = [];
    for (let i = 0; i < 5; i++) {
      const t = performance.now();
      await printFile(WASM, file);
      times.push(performance.now() - t);
    }
    const median = times.sort((a, b) => a - b)[2];
    console.log(`fingerprint: ${median.toFixed(0)} ms`);
    expect(median).toBeLessThan(400);
  });
});
