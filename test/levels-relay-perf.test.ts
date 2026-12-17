// L5.3 (perf): one change item passed up one level <= 50 ms; a brigade taking a package with 20 relay change items <= 1 s.
//
// Purpose: the real send / take code on small Stores; the median of 8 rounds for the single item.
// Does NOT: check the content (test/levels-relay.test.ts, levels-relay-slow.test.ts).
// Why: the limits are for this machine; the Atom PC is slower, so they are tight on purpose.
import { describe, it, expect } from 'vitest';
import { performance } from 'perf_hooks';
import { deliver, edit, makeChain, makeNode, round, send, settle } from './support/relay-world';

const median = (xs: number[]): number => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

describe('relay: time', () => {
  it('one change item passed up one level: make + take <= 50 ms', async () => {
    const chain = await makeChain(['B', 'U', 'C', 'P']);
    edit(chain[3], 0);
    await settle(chain, 4);
    const [, U, C, P] = chain;
    const times: number[] = [];
    for (let k = 1; k <= 8; k++) {
      edit(P, k);
      await round(P, C);
      const t0 = performance.now();
      const file = await send(C); // the item comes out of the queue, with the tree
      await deliver(U, file); // the office above takes it into its copy of P
      times.push(performance.now() - t0);
      await round(C, U); // (the answer, so the queue is pruned)
    }
    const m = median(times);
    console.log('l53 perf: one relay item up one level, median ms', m.toFixed(1));
    expect(m).toBeLessThanOrEqual(50);
  });

  it('a brigade takes a package with 20 relay change items: <= 1 s', async () => {
    const B = await makeNode('B', 50);
    const U = await makeNode('U', 40, B);
    const kids = [];
    for (let i = 0; i < 20; i++) kids.push(await makeNode('K' + i, 30, U));
    for (const k of kids) edit(k, 0);
    for (let t = 0; t < 4; t++) {
      for (const k of kids) await round(k, U);
      await round(U, B);
    }
    for (const k of kids) {
      edit(k, 1);
      await round(k, U);
    }
    const file = await send(U);
    const t0 = performance.now();
    const r = await deliver(B, file);
    const ms = performance.now() - t0;
    console.log('l53 perf: brigade takes 20 relay change items, ms', ms.toFixed(0));
    expect(r.ok && r.facts?.relay?.offices).toBe(20);
    expect(ms).toBeLessThanOrEqual(1000);
  });
});
