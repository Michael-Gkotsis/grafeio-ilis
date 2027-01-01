// New look of «Κινήσεις», step 2: the order of the reason bands, the day bands and the «Εκτός για» words.
import { describe, expect, it } from 'vitest';
import { bandDay, itemMoves, moveItems, outFor, type MoveBand } from '../src/renderer/pages/weapons/model/movesLook';
import type { WeaponMove } from '../src/shared/domain';
import type { DutyMove } from '../src/shared/weapons';

const T = '2027-01-01';
const mv = (id: string, reason: string, outDay: string, outTime: string, weapon = id, inDay?: string): WeaponMove => ({
  id,
  pid: 1,
  weapon,
  reason,
  outDay,
  outTime,
  note: '',
  ...(inDay ? { inDay, inTime: '10:00' } : {}),
});
const auto = (id: string): DutyMove => ({
  ...mv(id, 'ΠΥΛΗ', T, '12:45'),
  inDay: T,
  inTime: '13:15',
  auto: true,
  row: {} as DutyMove['row'],
});
const bands = (items: ReturnType<typeof moveItems>) => items.filter((x): x is MoveBand => x.kind === 'band');

describe('«Εκτός τώρα» in bands by reason', () => {
  const rows = [
    auto('a1'),
    mv('e1', 'ΕΚΠ', T, '11:00'),
    mv('v2', 'ΒΟΛΗ', T, '09:10', '110044'),
    mv('v1', 'ΒΟΛΗ', T, '09:10', '110035'),
    mv('r1', 'ΕΠΙΣΚΕΥΗ', '2026-12-30', '10:20'),
  ];
  const items = moveItems('open', rows, T, true);
  it('repair first, then by the oldest exit, the armed duties last', () => {
    expect(bands(items).map((b) => b.title)).toEqual(['ΕΠΙΣΚΕΥΗ', 'ΒΟΛΗ', 'ΕΚΠ', 'ΥΠΗΡΕΣΙΑ']);
    expect(itemMoves(items).map((m) => m.id)).toEqual(['r1', 'v1', 'v2', 'e1', 'a1']);
  });
  it('the band says how many and since when; «Είσοδος όλων» takes the hand moves only', () => {
    const [rep, voli, , duty] = bands(items);
    expect(voli.sub).toBe('2 όπλα από 09:10');
    expect(voli.ids).toEqual(['v1', 'v2']);
    expect(rep.sub).toBe('1 όπλο από 30/12/2026 10:20');
    expect(rep.ids).toEqual([]);
    expect(duty.sub).toContain('μπαίνει μόνο του στο τέλος του νούμερου');
    expect(duty.ids).toEqual([]);
  });
  it('with «Υπηρεσίες» closed the automatic band does not name duties', () => {
    const duty = bands(moveItems('open', [auto('a1'), auto('a2')], T, false))[0];
    expect(duty.title + duty.sub).not.toMatch(/ΥΠΗΡΕΣ|υπηρεσ|νούμερο/);
  });
});

describe('the other views', () => {
  it('«Όλες»: a band before each day, newest first', () => {
    const rows = [mv('b', 'ΕΚΠ', T, '09:00'), mv('a', 'ΕΚΠ', '2026-12-31', '09:00')];
    const items = moveItems('all', rows, T, true);
    expect(items.map((x) => (x.kind === 'band' ? x.title + ' ' + x.sub : x.m.id))).toEqual([
      'Σήμερα 1 κίνηση',
      'b',
      'Χθες 1 κίνηση',
      'a',
    ]);
    expect(bandDay('2026-12-29', T)).toBe('Τρί 29/12/2026');
  });
  it('«Σήμερα»: no bands', () => {
    expect(bands(moveItems('day', [mv('a', 'ΕΚΠ', T, '09:00')], T, true))).toEqual([]);
  });
});

describe('«Εκτός για»', () => {
  const of = (day: string, time: string, reason = 'ΒΟΛΗ') => outFor(mv('x', reason, day, time), T, '14:32');
  it('hours and minutes today, days before', () => {
    expect(of(T, '09:10').text).toBe('5 ώρες 22′');
    expect(of(T, '13:32').text).toBe('1 ώρα');
    expect(of(T, '14:10').text).toBe('22′');
    expect(of(T, '16:00').text).toBe('—');
    expect(of('2026-12-31', '23:00')).toEqual({ text: '1 μέρα', bad: false });
  });
  it('red from 2 days, but not for a repair', () => {
    expect(of('2026-12-30', '10:20')).toEqual({ text: '2 μέρες', bad: true });
    expect(of('2026-12-30', '10:20', 'ΕΠΙΣΚΕΥΗ')).toEqual({ text: '2 μέρες', bad: false });
  });
  it('an armed duty says until when', () => {
    expect(outFor(auto('a'), T, '14:32')).toEqual({ text: 'ως 13:15', bad: false });
  });
});
