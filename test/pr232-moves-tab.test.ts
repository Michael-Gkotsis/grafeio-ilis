// PR 2.32 (Michael, M-15): the tab «Κινήσεις» of «Καταστάσεις»; «Απόσπαση» and move reasons leave «Ιατρικά».
//
// Purpose: pins `medRecord` (no APS at all, also old data), the rows / filters / counts of the new tab, the tab id in the
//   hide table (an older saved list keeps working) and the label of the tab with its count.
// Does NOT: render the tab (the screen snapshots and bench:ui do) or touch any paper: `medRecord` is read by the
//   «Ιατρικά» lists only, the golden hashes stay equal.
// Covering: src/core/people/kinds.ts, src/renderer/widgets/moves-list/model/view.ts, src/renderer/shared/lib/shown.ts,
//   src/renderer/pages/statuses/model/view.ts.
import { describe, expect, it } from 'vitest';
import type { Person } from '../src/core/model/person';
import type { Status } from '../src/core/model/status';
import { medRecord } from '../src/core/people/kinds';
import { isShown, pickTab, shownTabs } from '../src/renderer/shared/lib/shown';
import { moveItems, phaseCounts, inPhase, PAST_DAYS } from '../src/renderer/widgets/moves-list/model/view';
import { isMedStatus } from '../src/renderer/widgets/status-lists/model/view';
import { statusTabItems, statusTab, STATUS_TABS } from '../src/renderer/pages/statuses';

const TODAY = '2026-12-15';
const person = (id: number, extra: Partial<Person> = {}): Person =>
  ({ id, last: 'ΔΟΚΙΜΑΣΤΙΚΟΣ' + id, first: 'ΑΛΦΑ', active: true, ...extra }) as Person;
const aps = (id: string, pid: number, extra: Partial<Status> = {}): Status =>
  ({ id, pid, type: 'APS', from: '2026-12-01', to: '2026-12-31', ...extra }) as Status;

describe('Ιατρικά never lists an APS status', () => {
  it('plain secondment and own move reason (with or without kind) are not medical', () => {
    expect(medRecord({ type: 'APS' })).toBe(false);
    expect(medRecord({ type: 'APS', kind: 'ΣΧΟΛΕΙΟ' })).toBe(false);
    expect(medRecord({ type: 'APS', kind: '  ' })).toBe(false);
    expect(isMedStatus(aps('a', 1) as Status, undefined)).toBe(false);
  });
  it('medical items still are', () => {
    for (const type of ['EY', 'EA', 'STEP', 'NOS'] as const) expect(medRecord({ type })).toBe(true);
  });
});

describe('rows of «Κινήσεις»', () => {
  const people = [
    person(1),
    person(2),
    person(3, { active: false, outOn: '2026-12-10', outWhy: 'ΜΕΤΑΘΕΣΗ', outTo: 'ΑΛΦΑ ΜΟΝΑΔΑ' }),
    person(4, { active: false, outOn: '2026-10-20', outWhy: 'ΑΠΟΛΥΣΗ' }),
    person(5, { active: false, outOn: '2025-01-01' }),
    person(6, { moves: [{ id: 'm1', dir: 'out', why: 'ΜΕΤΑΘΕΣΗ', where: 'ΒΕΤΑ', on: '2027-01-05' }] }),
  ];
  const statuses = [
    aps('s1', 1, { note: '401 ΓΣΝΑ', open: true }),
    aps('s2', 2, { kind: 'ΣΧΟΛΕΙΟ', from: '2027-01-10', to: '2027-02-01' }),
    aps('s3', 1, { from: '2026-10-01', to: '2026-11-30' }),
    aps('s4', 2, { from: '2025-01-01', to: '2025-02-01' }),
    { id: 'x', pid: 1, type: 'EY', from: '2026-12-01', to: '2026-12-20' } as Status,
    aps('s5', 99),
  ];
  const items = moveItems({ people, statuses }, TODAY);
  // the key of a status row is 's' + its id
  const byKey = (k: string) => items.find((x) => x.key === (/^(o|m)\d/.test(k) ? k : 's' + k));

  it('lists the APS statuses, the exits and the planned moves; skips old, other types and unknown people', () => {
    expect(items.map((x) => x.key).sort()).toEqual(['m6|m1', 'o3', 'o4', 'ss1', 'ss2', 'ss3'].sort());
  });
  it('phases: now, later, ended', () => {
    expect(byKey('s1')!.phase).toBe('now');
    expect(byKey('s2')!.phase).toBe('next');
    expect(byKey('s3')!.phase).toBe('past');
    expect(byKey('m6|m1')!.phase).toBe('next');
    expect(byKey('o3')!.phase).toBe('now');
    expect(byKey('o4')!.phase).toBe('past');
    expect(phaseCounts(items)).toEqual({ now: 2, next: 2, past: 2 });
    expect(PAST_DAYS).toBe(60);
  });
  it('words and dates of a row', () => {
    const sec = byKey('s1')!;
    expect(sec).toMatchObject({ word: 'Απόσπαση', detail: '401 ΓΣΝΑ', from: '2026-12-01', to: '' });
    expect(byKey('s2')).toMatchObject({ word: 'ΣΧΟΛΕΙΟ', to: '2027-02-01' });
    expect(byKey('o3')).toMatchObject({
      word: 'Εκτός δύναμης',
      detail: 'ΜΕΤΑΘΕΣΗ · ΑΛΦΑ ΜΟΝΑΔΑ',
      from: '2026-12-10',
      to: '',
    });
  });
  it('«Επιστροφή…» only for a started move that is in force', () => {
    expect(byKey('s1')!.back).toBe('end');
    expect(byKey('s2')!.back).toBeUndefined();
    expect(byKey('o3')!.back).toBeUndefined();
    expect(inPhase(items, 'past').every((x) => !x.back)).toBe(true);
  });
  it('«Άλλαξε» for a plain secondment in every phase (as «Ιατρικά» had it), never for an own move reason', () => {
    expect(byKey('s1')).toMatchObject({ fix: true, sid: 's1' });
    expect(byKey('s3')).toMatchObject({ fix: true, sid: 's3' });
    expect(byKey('s2')!.fix).toBe(false);
    expect(byKey('o3')!.fix).toBeUndefined();
  });
  it('an own move reason with an open move returns through the move window', () => {
    const own = person(7, {
      moves: [{ id: 'mv', dir: 'out', why: 'ΣΧΟΛΕΙΟ', on: '2026-12-01', done: true, st: 'sx' }],
    });
    const st = aps('sx', 7, { kind: 'ΣΧΟΛΕΙΟ', open: true });
    const rows = moveItems({ people: [own], statuses: [st] }, TODAY);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ phase: 'now', back: 'move', word: 'ΣΧΟΛΕΙΟ' });
  });
});

describe('hide table and tab label', () => {
  it('«Κινήσεις» is a tab of «Καταστάσεις» that can be hidden', () => {
    expect(isShown({ hide: ['@2', 'records.kin'] }, 'records', 'kin')).toBe(false);
    expect(isShown({ hide: ['@2'] }, 'records', 'kin')).toBe(true);
    const items = [
      { value: 'med', label: 'Ιατρικά' },
      { value: 'kin', label: 'Κινήσεις' },
    ];
    expect(shownTabs({ hide: ['@2', 'records.kin'] }, 'records', items).map((x) => x.value)).toEqual(['med']);
    expect(pickTab({ hide: ['@2', 'records.med'] }, 'records', 'med')).toBe('pun');
  });
  it('a list saved before this tab (main #421 and rewrite lists) still reads, and the new tab shows', () => {
    expect(isShown({ hide: ['records.pun'] }, 'records', 'kin')).toBe(true);
    expect(isShown({ hide: ['@2', 'records.pun'] }, 'records', 'kin')).toBe(true);
    expect(isShown({ hide: ['@2', 'records.pun'] }, 'records', 'pun')).toBe(false);
  });
  it('the tab comes after «Αιτήσεις», with its count', () => {
    expect(STATUS_TABS).toEqual(['med', 'pun', 'leave', 'req', 'kin']);
    const labels = statusTabItems({ med: 0, pun: 0, leave: 0, req: 0, kin: 6 }).map((x) => x.label);
    expect(labels).toEqual(['Ιατρικά', 'Ποινές', 'Άδειες', 'Αιτήσεις', 'Κινήσεις (6)']);
    expect(statusTab('kin')).toBe('kin');
  });
});
