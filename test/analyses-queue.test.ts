// The queue of questions of «Αναλύσεις»: one at a time, in order, stops when the page closes (was: the gallery queue, L25.4b).
import { describe, expect, it } from 'vitest';
import { runQueue } from '../src/renderer/pages/analyses/model/queue';

describe('the queue', () => {
  it('asks one at a time, in the order of the items, and skips the kept ones', async () => {
    const log: string[] = [];
    let busy = 0;
    let most = 0;
    await runQueue(['a', 'b', 'c', 'd'], {
      done: (x) => x === 'b',
      stopped: () => false,
      run: async (x) => {
        busy += 1;
        most = Math.max(most, busy);
        log.push(x);
        await Promise.resolve();
        busy -= 1;
      },
    });
    expect(log).toEqual(['a', 'c', 'd']);
    expect(most).toBe(1);
  });
  it('stops before the next item when the page closes', async () => {
    const log: string[] = [];
    let dead = false;
    await runQueue(['a', 'b', 'c'], {
      done: () => false,
      stopped: () => dead,
      run: async (x) => {
        log.push(x);
        if (x === 'a') dead = true;
      },
    });
    expect(log).toEqual(['a']);
  });
  it('waits before each item it asks, the first wait marked, so the page paints before the first question', async () => {
    const log: string[] = [];
    await runQueue(['a', 'b', 'c'], {
      done: (x) => x === 'b',
      stopped: () => false,
      pause: async (first) => {
        log.push(first ? 'wait-first' : 'wait');
      },
      run: async (x) => {
        log.push(x);
      },
    });
    expect(log).toEqual(['wait-first', 'a', 'wait', 'c']);
  });
  it('asks nothing when the page closed during the wait', async () => {
    const log: string[] = [];
    let dead = false;
    await runQueue(['a', 'b'], {
      done: () => false,
      stopped: () => dead,
      pause: async () => {
        dead = true;
      },
      run: async (x) => {
        log.push(x);
      },
    });
    expect(log).toEqual([]);
  });
});
