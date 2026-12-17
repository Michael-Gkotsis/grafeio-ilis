// Guards the shape of bench/ui/memory-limit.json, which `npm run bench:mem` reads (Linux numbers, a dev check, not in CI).
// Does NOT run Electron. Covering test for bench/ui/memory.mjs.
import fs from 'fs';
import { describe, expect, it } from 'vitest';

describe('bench:mem limit file', () => {
  it('has a positive startMB and a walkMB that is not below it', () => {
    const limit = JSON.parse(fs.readFileSync('bench/ui/memory-limit.json', 'utf8')) as {
      startMB: number;
      walkMB: number;
    };
    expect(Object.keys(limit).sort()).toEqual(['startMB', 'walkMB']);
    expect(limit.startMB).toBeGreaterThan(0);
    expect(limit.walkMB).toBeGreaterThanOrEqual(limit.startMB);
  });
});
