// PR 2.8: the state of a paper (core/forms/paperState.ts), the «Σήμερα» tasks and the «Ιστορικό» grouping.
import { describe, expect, it } from 'vitest';
import { changedLine, paperOf, paperState, type PaperRec } from '../src/core/forms/paperState';
import { donePaper, paperTasks } from '../src/renderer/pages/today/model/paperTasks';
import { groupAudit } from '../src/renderer/pages/history/model/view';
import type { AuditEntry } from '../src/shared/domain';

const T = '2026-12-09';
const rec = (o: Partial<PaperRec> = {}): PaperRec & { file: string } => ({
  kind: 'froura',
  date: '2026-12-10',
  at: '07:35',
  madeDay: T,
  file: 'a.xlsx',
  ...o,
});

describe('paperState', () => {
  it('has the four states with their words', () => {
    expect(paperState(undefined, T)).toMatchObject({ mark: 'none', text: 'Δεν βγήκε', again: false });
    expect(paperState(rec(), T)).toMatchObject({ mark: 'made', text: 'Βγήκε 07:35', tone: 'ok' });
    expect(paperState(rec({ printedAt: '07:40', printedDay: T }), T)).toMatchObject({
      mark: 'printed',
      text: 'Τυπώθηκε 07:40',
    });
    const old = paperState(rec({ printedAt: '07:40', printedDay: T, changed: true }), T);
    expect(old).toMatchObject({ mark: 'changed', text: 'Άλλαξε μετά την εκτύπωση', tone: 'warn', again: true });
  });
  it('a change of a paper that was never printed is not «Άλλαξε»', () => {
    expect(paperState(rec({ changed: true }), T).mark).toBe('made');
  });
  it('names the date of a stamp of another day', () => {
    expect(paperState(rec({ madeDay: '2026-12-08' }), T).text).toBe('Βγήκε 08/12 07:35');
  });
});

describe('paperOf', () => {
  it('finds the duty paper of that day only, never another kind or the month paper', () => {
    const list = [
      rec({ kind: 'check', date: '2026-12-01' }),
      rec({ kind: 'hkai', date: '2026-12-10' }),
      rec({ kind: 'froura', date: '2026-12-11' }),
    ];
    expect(paperOf(list, 'froura', '2026-12-10')).toBeUndefined();
    expect(paperOf(list, 'froura', '2026-12-11')?.kind).toBe('froura');
  });
  it('a ΠΣΚ file covers its three days', () => {
    const psk = rec({ kind: 'frouraPsk', date: '2026-12-11' });
    expect(paperOf([psk], 'froura', '2026-12-13')).toBe(psk);
    expect(paperOf([psk], 'froura', '2026-12-14')).toBeUndefined();
  });
});

describe('«Σήμερα»', () => {
  const changed = rec({ printedAt: '07:35', printedDay: T, changed: true });
  it('says the printed paper is old and offers to print it again', () => {
    const out: string[] = [];
    const tasks = paperTasks([changed], T, '2026-12-10', (f) => out.push(f));
    expect(tasks).toHaveLength(1);
    expect(tasks[0].title).toBe('Το χαρτί της ΦΡΟΥΡΑΣ που τύπωσες 07:35 άλλαξε');
    tasks[0].fn();
    expect(out).toEqual(['a.xlsx']);
    expect(changedLine('ΦΡΟΥΡΑΣ', changed, T)).toContain('07:35');
  });
  it('no task for a paper that is current, and «Έγινε» only for the duty paper of tomorrow that is not old', () => {
    expect(paperTasks([rec()], T, '2026-12-10', () => {})).toEqual([]);
    expect(donePaper([changed], '2026-12-10')).toBeUndefined();
    expect(donePaper([rec({ kind: 'check', date: '2026-12-01' })], '2026-12-01')).toBeUndefined();
    expect(donePaper([rec()], '2026-12-10')).toBeDefined();
  });
});

describe('«Ιστορικό» grouping', () => {
  const e = (id: number, at: string, text = 'Βγήκε ΦΡΟΥΡΑ.xlsx'): AuditEntry =>
    ({ id, at, day: T, text, files: ['ΦΡΟΥΡΑ.xlsx'], source: 'app', undoable: false, undone: false }) as AuditEntry;
  it('the same line six times in one minute is one line with a count', () => {
    const g = groupAudit([1, 2, 3, 4, 5, 6].map((i) => e(i, '07:35')));
    expect(g).toHaveLength(1);
    expect(g[0].count).toBe(6);
  });
  it('another minute or another text stays apart', () => {
    const g = groupAudit([e(1, '07:36'), e(2, '07:35'), e(3, '07:35', 'Άλλο'), e(4, '07:35')]);
    expect(g.map((x) => x.count)).toEqual([1, 1, 1, 1]);
  });
});
