// PR 2.9 (P-105 a, b; P-109; P-038): what ended since the last use, who came back, the hour of a note reminder, the
// alert of the Excel files and the history line of expired records.
import { describe, expect, it } from 'vitest';
import { cameBack, sinceDay } from '../src/renderer/pages/today/model/endedSince';
import { endRows, scanRecords } from '../src/renderer/pages/today/model/view';
import { alertSig, sourceAlertLines } from '../src/renderer/widgets/sources-alert/model/view';
import { apply, type Command } from '../src/shared/commands';
import { personMap } from '../src/shared/rules';
import { handleExpire } from '../src/core/commands/handlers/auto';
import { shortName } from '../src/shared/domain';
import type { AppState, AuditEntry, Status } from '../src/shared/domain';
import type { SourceStatus } from '../src/shared/api';
import { fakeState } from './fixtures';

const MON = '2026-12-21';
const audit = (id: number, day: string, source: AuditEntry['source'] = 'app'): AuditEntry =>
  ({ id, day, at: '10:00', text: 'x', files: [], source, undoable: true, undone: false }) as AuditEntry;
const st = (o: Partial<Status>) =>
  ({ id: 'a', pid: 1, type: 'LEAVE', from: '2026-12-10', to: '2026-12-19', ...o }) as Status;

describe('sinceDay', () => {
  it('is the day of the last real action of the previous session, never later than yesterday or older than a week', () => {
    expect(sinceDay([audit(1, '2026-12-18'), audit(2, '2026-12-19', 'auto'), audit(3, MON)], 2, MON)).toBe(
      '2026-12-18',
    );
    expect(sinceDay([], 0, MON)).toBe('2026-12-20');
    expect(sinceDay([audit(1, '2026-10-01')], 1, MON)).toBe('2026-12-14');
    expect(sinceDay([audit(1, MON)], 1, MON)).toBe('2026-12-20');
  });
});

describe('who came back', () => {
  const s: AppState = {
    ...fakeState(6),
    statuses: [st({}), st({ id: 'b', pid: 2, to: '2026-12-20' }), st({ id: 'c', pid: 3, to: '2026-12-10' })],
  };
  const pm = personMap(s.people);
  it('names the men whose leave ended since the last use, once each, and not the older ones', () => {
    expect(cameBack(s, pm, MON, '2026-12-18').map((x) => x.pid)).toEqual([1, 2]);
  });
  it('does not name a man who is away again on a longer leave', () => {
    const again = { ...s, statuses: [...s.statuses, st({ id: 'd', pid: 1, from: '2026-12-20', to: '2026-12-30' })] };
    expect(cameBack(again, pm, MON, '2026-12-18').map((x) => x.pid)).toEqual([2]);
  });
  it('shows them in «Λήγουν» with the day they came back, and the older expired records with their day', () => {
    const med = st({ id: 'm', pid: 4, type: 'EY', from: '2026-12-17', to: '2026-12-18' });
    const scan = scanRecords({ ...s, statuses: [...s.statuses, med] }, pm, MON, '2026-12-22', '2026-12-18');
    const rows = endRows(scan, () => '', MON);
    expect(rows.find((r) => r.s.id === 'm')?.when).toBe('έληξε Παρ 18/12, αφαιρέθηκε αυτόματα');
    expect(rows.filter((r) => r.when.startsWith('γύρισε')).map((r) => r.when)).toEqual([
      'γύρισε Κυρ 20/12',
      'γύρισε Δευ 21/12',
    ]);
  });
});

describe('note reminder with an hour', () => {
  const ctx = { today: '2026-12-09', newId: () => 'u1' };
  const run = (s: AppState, c: Command) => apply(s, c, ctx);
  it('saves the hour with the reminder, rejects a wrong hour, and drops it with the reminder', () => {
    const s = run(fakeState(3), { t: 'addNote', note: { text: 'Κλήση', rem: '2026-12-10', remAt: '14:30' } });
    expect(s.state.notes?.[0]).toMatchObject({ rem: '2026-12-10', remAt: '14:30' });
    expect(s.text).toContain('14:30');
    expect(() => run(fakeState(3), { t: 'addNote', note: { text: 'x', rem: '2026-12-10', remAt: '25:00' } })).toThrow(
      /ώρα/,
    );
    const id = s.state.notes![0].id;
    const moved = run(s.state, { t: 'editNote', id, patch: { remAt: '16:00' } });
    expect(moved.state.notes?.[0].remAt).toBe('16:00');
    const none = run(moved.state, { t: 'editNote', id, patch: { rem: '' } });
    expect(none.state.notes?.[0].remAt).toBeUndefined();
  });
  it('an older note with no hour is unchanged', () => {
    const s = run(fakeState(3), { t: 'addNote', note: { text: 'Παλιά', rem: '2026-12-10' } });
    expect(s.state.notes?.[0]).not.toHaveProperty('remAt');
  });
});

describe('the alert of the Excel files', () => {
  const duties = (o: Partial<SourceStatus>): SourceStatus =>
    ({
      kind: 'duties',
      file: 'C:/x/ΥΠΗΡΕΣΙΕΣ.xlsx',
      exists: true,
      changed: false,
      synced: true,
      at: '',
      month: '2026-11',
      ...o,
    }) as SourceStatus;
  const lines = (o: Partial<SourceStatus>) => sourceAlertLines({ sources: [duties(o)], forms: [] }, '2026-12-09');
  it('offers «Νέος μήνας» only when the file has no sheet of the month (P-038)', () => {
    expect(lines({}).join()).toContain('«Νέος μήνας»');
    const there = lines({ monthSheet: true }).join();
    expect(there).not.toContain('«Νέος μήνας»');
    expect(there).toContain('έχει ήδη φύλλο για τον Δεκέμβριο');
  });
  it('closing is remembered by the words: the same alert stays closed, a new one shows again', () => {
    expect(alertSig([], [])).toBe('');
    const a = alertSig(['α'], []);
    expect(alertSig(['α'], [])).toBe(a);
    expect(alertSig(['α', 'β'], [])).not.toBe(a);
  });
});

describe('history line of expired records', () => {
  it('names the men', () => {
    const s: AppState = { ...fakeState(6), statuses: [st({ type: 'EY', to: '2026-12-08', from: '2026-12-01' })] };
    const r = handleExpire(s, { t: 'expire' }, { today: '2026-12-09', newId: () => 'u' }, personMap(s.people));
    expect(r.text).toMatch(/^Έληξαν και αφαιρέθηκαν 1 καταχώρηση: /);
    expect(r.text).toContain(shortName(s.people[0]));
  });
});
