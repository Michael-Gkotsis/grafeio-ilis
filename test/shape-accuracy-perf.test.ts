// The wall-clock check of test/shape-accuracy.test.ts (accuracy harness of the template engine): a generated 5000-row roster
// is read (modelOfBuffer) and detected (detectBook) within its time budget, with the list found on the right rows. Moved
// here unchanged so it runs in the `perf` project (one file at a time, nothing else running); the accuracy sweeps stay in
// test/shape-accuracy.test.ts.
import { describe, it, expect } from 'vitest';
import { modelOfBuffer } from '../src/main/bookModel';
import { detectBook } from '../src/shared/shape';
import { bigRoster } from './mockgen';

describe('hard files', () => {
  it('a big roster is read and detected within the time budget', async () => {
    const { buf, first, last } = await bigRoster(5000);
    const t0 = Date.now();
    const book = await modelOfBuffer(buf);
    const shape = detectBook({ sheets: book });
    const ms = Date.now() - t0;
    const l = shape.sheets[0].regions.find((x) => x.type === 'list');
    expect(l && l.type === 'list' && l.r1).toBe(first);
    expect(l && l.type === 'list' && l.r2).toBe(last);
    expect(ms).toBeLessThan(15000);
  }, 60000);
});
