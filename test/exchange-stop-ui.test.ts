// The job of «Σήμερα» for a shared folder that stopped (pages/today/model/stopTask.ts).
import { describe, it, expect } from 'vitest';
import { stopTask } from '../src/renderer/pages/today/model/stopTask';
import type { RoundState } from '../src/core/org';

const state = (fails: number): RoundState => ({
  folder: 'D:\\Κοινός',
  packs: { good: '2026-12-15T10:45:00', fails, why: 'gone', since: '2026-12-15T10:50:00' },
});
const job = (s: RoundState, folder: string | undefined) => stopTask(s, folder, '2026-12-15', () => {});

describe('the job «Η ανταλλαγή σταμάτησε»', () => {
  it('comes only after 3 failed rounds in a row, needed now', () => {
    expect(job(state(2), 'D:\\Κοινός')).toEqual([]);
    const [t] = job(state(3), 'D:\\Κοινός');
    expect(t).toMatchObject({ title: 'Η ανταλλαγή σταμάτησε στις 10:45', btn: 'Άνοιξε' });
    expect(t.due).toBeUndefined();
  });
  it('is not there with no shared folder, or after a good round', () => {
    expect(job(state(5), undefined)).toEqual([]);
    expect(job({ folder: 'D:\\Κοινός', packs: { good: '2026-12-15T11:05:00' } }, 'D:\\Κοινός')).toEqual([]);
  });
});
