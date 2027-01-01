// PR 2.9: the jobs of «Σήμερα» (today's guard, weekend papers, yesterday's papers, holiday exits), their order, the
// boxes of «Ο Λόχος τώρα» and the small texts.
import { describe, expect, it, vi } from 'vitest';
import { dayJobs, guardGapToday } from '../src/renderer/pages/today/model/dayJobs';
import { dueKey, dueLabel, noteJobDue, sortJobs } from '../src/renderer/pages/today/model/jobOrder';
import { doneTitle, usbWhen } from '../src/renderer/pages/today/model/done';
import { nowBoxes } from '../src/renderer/pages/today/model/nowBoxes';
import { postsOn, strengthOf } from '../src/shared/rules';
import type { Nav } from '../src/renderer/shared/model';
import type { PaperRec } from '../src/core/forms/paperState';
import type { AppState, Note, Status } from '../src/shared/domain';
import { fakeState } from './fixtures';

const WED = '2026-12-09';
const FRI = '2026-12-11';
const XMAS = '2026-12-25';
const nav = { go: vi.fn() } as unknown as Nav;
const base = (): AppState => fakeState(40);
const input = (state: AppState, today: string, o: Record<string, unknown> = {}) => ({
  state,
  today,
  nowMin: 9 * 60 + 45,
  made: [] as PaperRec[],
  nav,
  ...o,
});
const keys = (jobs: { key: string }[]) => jobs.map((j) => j.key);

describe('guardGapToday', () => {
  it('counts the empty seats of today that have not started, with the earliest start', () => {
    const s = base();
    const all = postsOn(s.settings, WED).length;
    const gap = guardGapToday(s, WED, 0);
    expect(gap?.n).toBe(all);
    expect(gap?.at).toMatch(/^\d\d:\d\d$/);
  });
  it('is null when every seat is filled', () => {
    const s = base();
    s.guards[WED] = Object.fromEntries(postsOn(s.settings, WED).map((p) => [p.k, 1]));
    expect(guardGapToday(s, WED, 0)).toBeNull();
  });
  it('drops a seat that already started', () => {
    expect(guardGapToday(base(), WED, 47 * 60)).toBeNull();
  });
});

describe('dayJobs', () => {
  it("asks for today's guard while it has empty seats, with the number of seats", () => {
    const j = dayJobs(input(base(), WED, { nowMin: 0 })).find((x) => x.key === 'guardToday');
    expect(j?.title).toMatch(/^Φρουρά σήμερα \(\d\d:\d\d\): \d+ κεν/);
    expect(j?.due).toMatch(/^2026-12-09T\d\d:\d\d$/);
    j?.fn();
    expect(nav.go).toHaveBeenCalledWith('guard', { guardDate: WED });
  });
  it('has the weekend papers job only on a Friday, and drops the part that is made', () => {
    expect(keys(dayJobs(input(base(), WED)))).not.toContain('weekend');
    const j = dayJobs(input(base(), FRI)).find((x) => x.key === 'weekend');
    expect(j?.sub).toBe('Υπηρεσίες: δεν βγήκαν · Εξοδούχοι: δεν βγήκαν');
    const made = ['2026-12-12', '2026-12-13'].map((d) => ({ kind: 'froura', date: d, at: '08:00' }) as PaperRec);
    expect(dayJobs(input(base(), FRI, { made })).find((x) => x.key === 'weekend')?.sub).toBe('Εξοδούχοι: δεν βγήκαν');
    const psk = [
      { kind: 'frouraPsk', date: FRI, at: '08:00' },
      { kind: 'outsPsk', date: FRI, at: '08:00' },
    ] as PaperRec[];
    expect(keys(dayJobs(input(base(), FRI, { made: psk })))).not.toContain('weekend');
  });
  it('says «Χθες δεν βγήκε ΗΚΑΙ» only for a unit that made it before', () => {
    const madeDays = { hkai: ['2026-12-07'], outs: ['2026-12-07', '2026-12-08'] };
    const j = dayJobs(input(base(), WED, { madeDays }));
    expect(keys(j)).toContain('hkaiYesterday');
    expect(keys(j)).not.toContain('outsYesterday');
    expect(j.find((x) => x.key === 'hkaiYesterday')?.title).toMatch(/^Χθες \(Τρί 08\/12\) δεν βγήκε /);
    expect(keys(dayJobs(input(base(), WED)))).not.toContain('hkaiYesterday');
  });
  it('says the exits of a holiday were not made, until an exit is saved', () => {
    const j = dayJobs(input(base(), XMAS)).find((x) => x.key === 'holidayOuts');
    expect(j?.title).toBe('Οι εξοδούχοι της αργίας δεν βγήκαν');
    const out = { id: 'o1', pid: 1, type: 'OUT', from: XMAS, to: XMAS } as Status;
    const s = { ...base(), statuses: [out] };
    expect(keys(dayJobs(input(s, XMAS)))).not.toContain('holidayOuts');
    expect(keys(dayJobs(input(base(), WED)))).not.toContain('holidayOuts');
  });
  it('an office with no soldier in the strength is not asked for an exit list, on a Friday or a holiday', () => {
    const nobody = { ...base(), people: base().people.map((p) => ({ ...p, active: false })) };
    expect(dayJobs(input(nobody, FRI)).find((x) => x.key === 'weekend')?.sub).toBe('Υπηρεσίες: δεν βγήκαν');
    expect(keys(dayJobs(input(nobody, FRI, { keeps: { guard: false, cadre: false } })))).not.toContain('weekend');
    expect(keys(dayJobs(input(nobody, XMAS)))).not.toContain('holidayOuts');
    expect(keys(dayJobs(input(base(), XMAS)))).toContain('holidayOuts');
  });
  it('a hidden screen takes its jobs away', () => {
    const s = base();
    s.settings = { ...s.settings, hide: ['guard'] } as AppState['settings'];
    expect(keys(dayJobs(input(s, WED, { nowMin: 0 })))).not.toContain('guardToday');
  });
});

describe('order of the jobs', () => {
  it('puts what is needed now first, then by day and hour, and keeps the order of equals', () => {
    const jobs = [
      { k: 'a', due: dueKey(WED, '13:00') },
      { k: 'b' },
      { k: 'c', due: dueKey('2026-12-10', '08:00') },
      { k: 'd', due: dueKey(WED, '08:00') },
      { k: 'e' },
    ];
    expect(sortJobs(jobs, WED).map((j) => j.k)).toEqual(['b', 'e', 'd', 'a', 'c']);
  });
  it('writes the hour label', () => {
    expect(dueLabel(dueKey(WED, '13:00'), WED)).toBe('13:00');
    expect(dueLabel(dueKey('2026-12-10', '08:00'), WED)).toBe('αύριο 08:00');
    expect(dueLabel(dueKey('2026-12-12', '08:00'), WED)).toBe('Σάβ 08:00');
    expect(dueLabel(undefined, WED)).toBe('');
  });
  it('gives a note job the earliest hour of the reminders of today', () => {
    const n = (o: Partial<Note>) => ({ id: 'n', text: 'x', at: WED, rem: WED, ...o }) as Note;
    expect(noteJobDue([n({ remAt: '15:30' }), n({ remAt: '10:00' })], WED)).toEqual({ due: dueKey(WED, '10:00') });
    expect(noteJobDue([n({}), n({ rem: '2026-12-01', remAt: '09:00' })], WED)).toEqual({});
  });
});

describe('small texts', () => {
  it('folds the done jobs in one line and tells the age of the USB copy', () => {
    expect(doneTitle(4)).toBe('Έγιναν 4 ▾');
    expect(doneTitle(1)).toBe('Έγινε 1 ▾');
    expect(usbWhen(null, WED)).toBe('δεν έχει παρθεί ποτέ');
    expect(usbWhen(WED, WED)).toBe('σήμερα');
    expect(usbWhen('2026-12-06', WED)).toBe('πριν 3 μέρες');
  });
});

describe('nowBoxes', () => {
  const c = { ...strengthOf(fakeState(40), WED, 0), total: 203, present: 183, absent: 20 };
  const kol = { man: [1, 2, 3], minus: [1] };
  it('has the four boxes in order, and Όπλα εκτός only when a weapon is out', () => {
    const b = nowBoxes({ settings: base().settings, today: WED, nav, c, kol, wOut: 0, nRec: 2 });
    expect(b.map((x) => [x.key, x.n])).toEqual([
      ['dyn', 203],
      ['present', 182],
      ['kol', 3],
      ['away', 20],
    ]);
    const w = nowBoxes({ settings: base().settings, today: WED, nav, c, kol, wOut: 2, nRec: 2 });
    expect(w.at(-1)?.key).toBe('weapons');
  });
  it('a press opens the list: Κωλυόμενοι opens the κωλυόμενοι tab of Δύναμη', () => {
    const b = nowBoxes({ settings: base().settings, today: WED, nav, c, kol, wOut: 0, nRec: 0 });
    b[2].go();
    expect(nav.go).toHaveBeenCalledWith('strength', { strengthDate: WED, svCat: 'kol' });
  });
});
