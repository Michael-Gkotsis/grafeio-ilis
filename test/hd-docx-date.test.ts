// The Word of the Ημερήσια Διαταγή has the same bytes whatever the time of the call (the zip parts carry a fixed date).
// Why: JSZip wrote the time of the call into each part, so `test/doc-head-docx.test.ts` failed when two calls fell on two
// sides of a 2-second step, and `sameOnDisk` never found an equal Word.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { builtinTemplate, fillDocx } from '../src/main/hdDocx';

describe('Word of the ΗΔ: same bytes at any time', () => {
  afterEach(() => {
    vi.useRealTimers();
  });
  it('two calls 10 s apart give the same file', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 15, 10, 0, 0));
    const a = await fillDocx(await builtinTemplate(), { ΗΜΕΡΟΜΗΝΙΑ: '15/12/2026' });
    vi.setSystemTime(new Date(2026, 11, 15, 10, 0, 10));
    const b = await fillDocx(await builtinTemplate(), { ΗΜΕΡΟΜΗΝΙΑ: '15/12/2026' });
    expect(a.equals(b)).toBe(true);
  });
});
