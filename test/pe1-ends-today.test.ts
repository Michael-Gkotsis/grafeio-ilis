// PE.1 «Λήξεις» in «Σήμερα» (B22): the jobs of today and tomorrow with their colour step, the days the user chose, the late job,
// a screen that is hidden, and that the look-back lines of `scanRecords` are not touched.
import { describe, expect, it } from 'vitest';
import { endsOf } from '../src/core/ends/ends';
import { endJobs } from '../src/renderer/pages/today/model/endJobs';
import { scanRecords } from '../src/renderer/pages/today/model/view';
import type { Nav } from '../src/renderer/shared/model';
import { personMap } from '../src/shared/rules';
import type { AppState, Status } from '../src/shared/domain';
import { fakeState } from './fixtures';

const TODAY = '2026-12-15';
const st = (o: Partial<Status>): Status =>
  ({ id: 's1', pid: 1, type: 'EY', from: '2026-12-10', to: '2026-12-16', ...o }) as Status;
const go: string[] = [];
const nav = { go: (v: string) => go.push(v) } as unknown as Nav;
const world = (endDays?: unknown, hide?: string[]): AppState => {
  const s = fakeState(6);
  s.statuses = [
    st({}),
    st({ id: 's2', pid: 2, type: 'PUN', kind: 'ΚΡΑΤΗΣΗ', to: '2026-12-16' }),
    st({ id: 's3', pid: 3, type: 'LEAVE', kind: 'Κανονική', to: '2026-12-15' }),
    st({ id: 's4', pid: 4, type: 'APS', kind: 'ΑΠΟΣΠΑΣΗ', from: '2026-12-01', to: '2026-12-14' }),
    st({ id: 's5', pid: 5, type: 'LEAVE', kind: 'Κανονική', to: '2026-12-17' }),
  ];
  s.settings = { ...s.settings, ...(endDays ? { endDays: endDays as never } : {}), ...(hide ? { hide } : {}) };
  return s;
};
const jobs = (s: AppState) => endJobs(endsOf(s, TODAY, 30), s.settings, nav);

describe('the jobs of the ends', () => {
  it('with the defaults: late, today and tomorrow (2 days), none for the day after', () => {
    const j = jobs(world());
    expect(j.map((x) => x.key)).toEqual(['endsLate', 'endsToday', 'endsTomorrow']);
    expect(j[0]).toMatchObject({ urgent: true, step: 5 });
    expect(j[1].title).toContain('Λήγει σήμερα');
    expect(j[2].title).toBe('Λήγουν αύριο: 2');
    expect(j[2].step).toBe(4);
    expect(j[2].btn).toBe('Λήξεις ›');
  });
  it('the days of «Σήμερα»: 0 = none, 4 = also the later days', () => {
    expect(jobs(world({ today: 0 }))).toEqual([]);
    expect(jobs(world({ today: 4 })).map((x) => x.key)).toEqual(['endsLate', 'endsToday', 'endsTomorrow', 'endsLater']);
  });
  it('a kind that is off gives no job; a hidden screen gives none', () => {
    expect(jobs(world({ kinds: { pun: false, med: false } })).map((x) => x.key)).toEqual(['endsLate', 'endsToday']);
    expect(jobs(world(undefined, ['@2', 'ends']))).toEqual([]);
  });
  it('the button opens «Λήξεις»', () => {
    go.length = 0;
    jobs(world())[1].fn();
    expect(go).toEqual(['ends']);
  });
});

describe('«Λήγουν» keeps its look-back lines', () => {
  it('scanRecords still finds the medical records and penalties of today and tomorrow, as before', () => {
    const s = world();
    const scan = scanRecords(s, personMap(s.people), TODAY, '2026-12-16');
    expect(scan.endTom.map((x) => x.id)).toEqual(['s1', 's2']);
    expect(scan.ending).toEqual([]);
  });
});
