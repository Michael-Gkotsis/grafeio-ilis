// «Πάρ’ την ως» (proposal 7): the last day of an απαλλαγή, which one was taken, and the «Λήξεις» row. Fake names only.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { apalDue, dueCell, dueDay, openDue } from '../src/core/cadre/apalDue';
import { apalLedger, leaveCfgOf, type ApalRow } from '../src/core/cadre/balance';
import { endsOf } from '../src/core/ends/ends';
import { rowAction, whatText } from '../src/renderer/pages/ends/model/view';
import { fakeState } from './fixtures';

const TODAY = '2026-12-23';
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: TODAY, newId: () => 'a' + ++n }).state;
const st = () => fakeState(5).settings;
const duty = (d: string, gain = 1): ApalRow => ({ d, what: 'x', gain, take: 0, left: 0, kind: 'duty' });
const took = (d: string, take = 1): ApalRow => ({ d, what: 'Απαλλαγή', gain: 0, take, left: 0, kind: 'apal' });
const dues = (rows: ApalRow[]) => {
  const m = apalDue(rows, st());
  return rows.filter((r) => r.kind === 'duty').map((r) => [r.d, m.get(r)?.due, m.get(r)?.taken]);
};

describe('the last day of one duty', () => {
  it('the next day, when it is a working day (Sunday → Monday)', () => {
    expect(dueDay(st(), '2026-12-22')).toBe('2026-12-23');
    expect(dueDay(st(), '2026-12-13')).toBe('2026-12-14');
  });
  it('before a day off: the last working day of the next week; Christmas is not one', () => {
    expect(dueDay(st(), '2026-12-19')).toBe('2026-12-24'); // Saturday; Friday 25/12 is a holiday
    expect(dueDay(st(), '2026-12-11')).toBe('2026-12-18'); // Friday
    expect(dueDay(st(), '2026-12-24')).toBe('2026-12-31'); // the day before Christmas
  });
  it('a next week with no working day: the first working day after it', () => {
    const s = st();
    const off = {
      ...s,
      holidays: Object.fromEntries(['21', '22', '23', '24'].map((d) => ['2026-12-' + d, 'Δική μας'])),
    };
    expect(dueDay(off, '2026-12-19')).toBe('2026-12-28');
  });
  it('a run of 2 or more days: one month after its last day, cut to the end of a short month', () => {
    expect(dues([duty('2026-12-19'), duty('2026-12-20')])).toEqual([
      ['2026-12-19', '2027-01-20', null],
      ['2026-12-20', '2027-01-20', null],
    ]);
    expect(dues([duty('2027-01-30'), duty('2027-01-31')])[1][1]).toBe('2027-02-28');
  });
});

describe('which one was taken: the oldest first', () => {
  it('each take uses the oldest free one; the opening balance is used before and has no day', () => {
    expect(dues([duty('2026-12-02'), duty('2026-12-09'), took('2026-12-14')])).toEqual([
      ['2026-12-02', '2026-12-03', '2026-12-14'],
      ['2026-12-09', '2026-12-10', null],
    ]);
    const start: ApalRow = { d: '2026-01-01', what: 'Αρχικό υπόλοιπο', gain: 1, take: 0, left: 1, kind: 'start' };
    const rows = [start, duty('2026-12-02'), took('2026-12-14')];
    expect(apalDue(rows, st()).has(start)).toBe(false);
    expect(dues(rows)).toEqual([['2026-12-02', '2026-12-03', null]]);
  });
  it('a gain of 2 with one taken still shows the day; taken before it was earned counts', () => {
    const rows = [duty('2026-12-05', 2), took('2026-12-07')];
    const x = apalDue(rows, st()).get(rows[0]);
    expect([x?.taken, x?.free]).toEqual([null, 1]);
    expect(dues([took('2026-12-01'), duty('2026-12-02')])).toEqual([['2026-12-02', '2026-12-03', '2026-12-01']]);
  });
  it('the words: taken, the day, bold today and tomorrow, past', () => {
    const at = (due: string, taken: string | null = null) => dueCell({ due, free: 1, taken }, TODAY);
    expect(at('2026-12-24')).toEqual({ text: 'Πέμ 24/12', warn: true });
    expect(at('2026-12-28')).toEqual({ text: 'Δευ 28/12', warn: false });
    expect(at('2026-12-21')).toEqual({ text: 'ως 21/12, πέρασε', warn: true });
    expect(at('2026-12-24', '2026-12-14')).toEqual({ text: 'πήρε 14/12', warn: false });
    expect(dueCell(undefined, TODAY)).toEqual({ text: '', warn: false });
  });
  it('the past days do not count as open', () => {
    const rows = [duty('2026-12-02'), duty('2026-12-22'), duty('2026-12-23')];
    // 22 and 23 are one run: both due 23/01
    expect(openDue(apalDue(rows, st()), TODAY)).toEqual({ n: 2, first: '2027-01-23' });
  });
});

/** Two members: one with duties, one with none. */
function world(dates: string[]): AppState {
  let s = fakeState(8);
  for (const last of ['ΔΟΚΙΜΗΣ', 'ΑΛΛΟΣ'])
    s = run(s, { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last, first: 'Ο' } });
  const cid = s.cadreList[0].id;
  return {
    ...s,
    cadreDuties: dates.map((date, i) => ({ id: 'd' + i, date, cid, svc: 'x' })) as AppState['cadreDuties'],
  };
}

describe('«Λήξεις» and «Σήμερα»', () => {
  it('one row per member, with the earliest day; the button opens the card on the leave tab', () => {
    const s = world(['2026-12-05', '2026-12-19', '2026-12-22']);
    const rows = endsOf(s, TODAY, 30).filter((r) => r.kind === 'apal');
    expect(rows).toHaveLength(1);
    expect(rows[0].day).toBe('2026-12-23'); // the duty of 22/12 → today; 05 and 19/12: 07/12 passed, 24/12
    expect(whatText(rows[0])).toBe('Απαλλαγή · 2 μέρες, η πρώτη ως Τετ 23/12');
    expect(rowAction(rows[0])).toMatchObject({ t: 'cadre', id: s.cadreList[0].id, tab: 'leave' });
  });
  it('days that passed make no row, however many there are', () => {
    const old = Array.from({ length: 20 }, (_, i) => '2026-11-' + String(i * 1 + 1).padStart(2, '0'));
    expect(endsOf(world(old), TODAY, 30).filter((r) => r.kind === 'apal')).toEqual([]);
  });
  it('2 days of warning by default, and nothing with the switch off', () => {
    const s = world(['2026-12-19']); // due 24/12
    const step = (day: string) => endsOf(s, day, 30).find((r) => r.kind === 'apal')?.step;
    expect(step('2026-12-21')).toBe(0); // 3 days ahead: listed, not yet warned
    expect(step('2026-12-22')).toBeGreaterThan(0);
    const off = run(s, {
      t: 'setSettings',
      settings: { cadreLeave: { ...leaveCfgOf(s.settings), apalDue: false } },
      text: 'x',
    });
    expect(leaveCfgOf(off.settings).apalDue).toBe(false);
    expect(endsOf(off, TODAY, 30).filter((r) => r.kind === 'apal')).toEqual([]);
    expect(apalLedger(off, off.cadreList[0], TODAY)).toEqual(apalLedger(s, s.cadreList[0], TODAY));
  });
});
