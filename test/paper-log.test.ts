// «Τυπώθηκε 07:35 · 1ο Γραφείο»: the log of the papers of the desks (core/forms/paperLog.ts).
import { describe, it, expect, vi } from 'vitest';
import { loggedMade, notePaper, otherPapers, readPaperLog, type PaperLogRec } from '../src/core/forms/paperLog';
import { missedDay } from '../src/core/forms/madeDays';
import { paperNow, paperOf, paperState, type PaperRec } from '../src/core/forms/paperState';
import { comparePrints, coveredKeys, hasDesks, rowDeskArea, type OrgFile } from '../src/core/org';
import { makeWorld, orgFor, round } from './support/desk-sync-world';

const mock = vi.hoisted(() => ({ org: null as unknown, commit: vi.fn(), state: {} as { paperLog?: unknown } }));
vi.mock('../src/main/app/paths', () => ({ DATA: '/nowhere' }));
vi.mock('../src/main/app/state', () => ({ store: { state: mock.state, commit: mock.commit, flush: () => {} } }));
vi.mock('../src/main/features/org/orgDisk', () => ({ loadOrg: () => mock.org }));

const today = '2026-12-16';
const names = { main: '1ο Γραφείο', d2: '2ο Γραφείο' };
const seats = { '2026-12-17': { a: 1, b: 2 } };
const guards = { '2026-12-17': { a: 1, b: 2 } };
const made = (desk: string, list: PaperLogRec[] = [], at = '2026-12-16T07:30') =>
  notePaper(list, { desk, kind: 'froura', day: '2026-12-17', at }, today);
const printed = (desk: string, list: PaperLogRec[], at = '2026-12-16T07:35') =>
  notePaper(list, { desk, kind: 'froura', day: '2026-12-17', at, print: { hash: 'h', seats } }, today);
const show = (list: PaperLogRec[], self: string, g: typeof guards | Record<string, never> = guards) =>
  paperState(paperOf(otherPapers(list, self, names, g as typeof guards), 'froura', '2026-12-17'), today).text;

describe('the log', () => {
  it('one record for each desk, kind and day; a paper made again writes nothing', () => {
    const one = made('main')!;
    expect(made('main', one, '2026-12-16T09:00')).toBeNull();
    const two = printed('main', one)!;
    expect(two).toHaveLength(1);
    expect(printed('main', two)).toBeNull();
    expect(made('d2', two)!).toHaveLength(2);
    expect(notePaper([], { desk: 'main', kind: 'check', day: today, at: today + 'T08:00' }, today)).toBeNull();
    expect(readPaperLog([...two, { id: 'x' }, 5])).toEqual(two);
  });
  it('drops only the old records of this desk', () => {
    const old = (desk: string): PaperLogRec => ({
      id: desk,
      desk,
      kind: 'hkai',
      day: '2026-11-01',
      made: '2026-11-01T08:00',
    });
    expect(made('main', [old('main'), old('d2')])!.map((r) => r.id)).toEqual(['d2', 'main:froura:2026-12-17']);
  });
  it('shows on the other desk, both ways: made, printed, changed duties', () => {
    for (const [from, to] of [
      ['main', 'd2'],
      ['d2', 'main'],
    ] as const) {
      const one = made(from)!;
      expect(show(one, to)).toBe('Βγήκε 07:30 · ' + names[from]);
      const two = printed(from, one)!;
      expect(show(two, to)).toBe('Τυπώθηκε 07:35 · ' + names[from]);
      expect(show(two, to, { '2026-12-17': { a: 9, b: 2 } } as never)).toBe(
        'Άλλαξε μετά την εκτύπωση · ' + names[from],
      );
      expect(show(two, from)).toBe('Δεν βγήκε'); // its own record is not «another desk»
    }
  });
  it('without printed seats it never says «Άλλαξε»', () => {
    const list = notePaper([], { desk: 'd2', kind: 'hkai', day: today, at: today + 'T07:00', print: {} }, today)!;
    expect(paperState(otherPapers(list, 'main', names, {})[0], today).mark).toBe('printed');
  });
  it('a ΗΚΑΙ another desk made yesterday is not missed', () => {
    const log: PaperLogRec[] = [{ id: 'a', desk: 'd2', kind: 'hkai', day: '2026-12-15', made: '2026-12-15T07:00' }];
    const own = { hkai: ['2026-12-14'] };
    expect(missedDay(own, 'hkai', '2026-12-15')).toBe(true);
    expect(missedDay(loggedMade(own, log), 'hkai', '2026-12-15')).toBe(false);
  });
});

describe('which record a screen shows', () => {
  const rec = (x: Partial<PaperRec>): PaperRec => ({ kind: 'hkai', date: '2026-12-16', at: '07:00', ...x });
  const own = rec({});
  const other = rec({ by: '1ο Γραφείο', printedAt: '07:35', printedDay: '2026-12-16' });
  it('its own, but the print of another desk before an own file that was never printed', () => {
    expect(paperNow([own], [], 'hkai', '2026-12-16')).toBe(own);
    expect(paperNow([own], [rec({ by: '1ο Γραφείο' })], 'hkai', '2026-12-16')).toBe(own);
    expect(paperNow([own], [other], 'hkai', '2026-12-16')).toBe(other);
    const printed = rec({ printedAt: '08:00' });
    expect(paperNow([printed], [other], 'hkai', '2026-12-16')).toBe(printed);
    expect(paperNow([], [other], 'hkai', '2026-12-16')).toBe(other);
  });
});

describe('an app that does not know the key', () => {
  it('leaves the row, and the prints of the two give no verdict', () => {
    expect(rowDeskArea('kv', 'paperLog|main:hkai:2026-12-16')).toBe('any');
    expect(rowDeskArea('kv', 'paperLogOfTomorrow|x')).toBeUndefined(); // what the older app says of `paperLog`
    const mark = (keys: string) => ({ v: 1, n: 1, h: 'a'.repeat(16), keys, a: {} });
    expect(comparePrints(mark('a'.repeat(16)), mark('b'.repeat(16)))).toBeNull();
  });
  it('the office above never gets it', () => {
    expect(coveredKeys(true).kv).not.toContain('paperLog');
    expect(coveredKeys().kv).toContain('paperLog');
  });
});

describe('what main writes', () => {
  it('an office with one desk writes nothing; with desks one row, and no second for the same paper', async () => {
    const { logPaper } = await import('../src/main/features/exports/paperLog');
    const desks = orgFor('d2');
    mock.org = { ...desks, desks: [], desk: undefined } as OrgFile;
    expect(hasDesks(mock.org as OrgFile)).toBe(false);
    logPaper({ kind: 'hkai', day: '2099-01-01' }, '2099-01-01T07:00');
    expect(mock.commit).not.toHaveBeenCalled();
    mock.org = desks;
    logPaper({ kind: 'hkai', day: '2099-01-01' }, '2099-01-01T07:00');
    expect(mock.commit.mock.calls[0][0].paperLog).toMatchObject([{ id: 'd2:hkai:2099-01-01' }]);
    mock.state.paperLog = mock.commit.mock.calls[0][0].paperLog;
    logPaper({ kind: 'hkai', day: '2099-01-01' }, '2099-01-01T09:00');
    expect(mock.commit).toHaveBeenCalledTimes(1);
  });
});

describe('two desks, real rounds', () => {
  it('the record of one desk arrives at the other', async () => {
    const w = await makeWorld();
    const list = printed('d2', made('d2')!)!;
    w.d2.store.commit({ ...w.d2.store.state, paperLog: list });
    w.d2.store.flush();
    await round(w.d2, w.folder);
    await round(w.main, w.folder);
    await round(w.d3, w.folder);
    expect(w.main.store.state.paperLog).toEqual(list);
    expect(w.d3.store.state.paperLog).toEqual(list);
  });
});
