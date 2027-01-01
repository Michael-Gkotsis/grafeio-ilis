// Step 3: the job of «Σήμερα» also counts the later days a man who left still holds. Made-up data only.
import { describe, expect, it } from 'vitest';
import { brokenSeats, brokenTask } from '../src/renderer/pages/today/model/brokenTask';
import { breakRange, breakTitle } from '../src/renderer/pages/guard/model/breaksView';
import type { Nav } from '../src/renderer/shared/model';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';

const TODAY = '2026-12-16';
const LATER = '2026-12-22';
const out = (s: AppState, pid: number): AppState => ({
  ...s,
  people: s.people.map((p) => (p.id === pid ? { ...p, active: false, outOn: TODAY } : p)),
});

describe('«Σήμερα»: seats of a man who left', () => {
  it('counts the later days and opens the first of them', () => {
    const s = out({ ...fakeState(8), guards: { [LATER]: { th1: 3 }, '2026-12-10': { th1: 3 } } }, 3);
    expect(brokenSeats(s, TODAY)).toEqual({ k: 1, left: LATER });
    const seen: unknown[] = [];
    const nav = { go: (...a: unknown[]) => seen.push(a) } as unknown as Nav;
    const [job] = brokenTask(1, TODAY, nav, true, LATER);
    expect(job.title).toBe('⚠ 1 θέση θέλει άλλο άτομο');
    job.fn();
    expect(seen).toEqual([['guard', { guardDate: LATER }]]);
  });
  it('nobody left: nothing, and the words of a broken rule stay', () => {
    expect(brokenSeats({ ...fakeState(8), guards: { [LATER]: { th1: 3 } } }, TODAY)).toEqual({ k: 0, left: null });
    const [job] = brokenTask(2, TODAY, {} as Nav);
    expect(job.title).toBe('⚠ 2 θέσεις σήμερα σπάνε κανόνα');
  });
  it('the titles of the banner and of the list', () => {
    expect(breakTitle(21, 2, true)).toBe('Όλες οι 21 θέσεις έχουν άτομο, αλλά 2 θέλουν άλλο άτομο');
    expect(breakRange('16/12', '23/12', 4, true)).toBe('4 θέσεις θέλουν άλλο άτομο');
  });
});
