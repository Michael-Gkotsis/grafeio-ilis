// The pure view rules of the duty totals on the screen: columns, short headings, order, sums and notes.
import { describe, expect, it } from 'vitest';
import type { TallyRow } from '../src/core/cadre/dutyTally';
import {
  cellText,
  columnsOf,
  meanText,
  nextSort,
  notesOf,
  shortHead,
  sortRows,
  splitOf,
  sumOf,
} from '../src/renderer/widgets/duty-totals/model/totalsView';

const row = (over: Partial<TallyRow> & { key: string; name: string }): TallyRow => ({
  rank: '',
  active: true,
  days: [],
  hand: [],
  before: false,
  total: 0,
  week: 0,
  hol: 0,
  cells: {},
  last: '',
  next: '',
  ...over,
});
const off = () => false;

describe('the columns', () => {
  it('has a column for each day, week or month of the period', () => {
    expect(columnsOf('d', [], '2026-11-30', '2026-12-02', off).map((c) => c.id)).toHaveLength(3);
    expect(columnsOf('w', [], '2026-11-30', '2026-12-07', off).map((c) => c.id)).toEqual(['2026-11-30', '2026-12-07']);
    const months = columnsOf('m', [], '2026-12-01', '2027-01-31', off);
    expect(months.map((c) => c.tip)).toEqual(['Δεκέμβριος 2026', 'Ιανουάριος 2027']);
  });
  it('shortens only a long service name', () => {
    expect(shortHead('ΘΑΛ.')).toBe('ΘΑΛ.');
    expect(shortHead('Φυλάκιο πυρομαχικών')).toBe('Φυλάκιο πυρομ.');
  });
  it('takes the totals for an unknown split', () => {
    expect(splitOf('zz')).toBe('s');
    expect(splitOf('w')).toBe('w');
  });
});

describe('the order and the sums', () => {
  const rows = [row({ key: 'a', name: 'Β', total: 1 }), row({ key: 'b', name: 'Α', total: 3 })];
  it('goes most first, then least, then the order of the list', () => {
    const one = nextSort(null, '_t');
    expect(sortRows(rows, one).map((r) => r.key)).toEqual(['b', 'a']);
    const two = nextSort(one, '_t');
    expect(sortRows(rows, two).map((r) => r.key)).toEqual(['a', 'b']);
    expect(nextSort(two, '_t')).toBeNull();
    expect(sortRows(rows, nextSort(null, '_name')).map((r) => r.name)).toEqual(['Α', 'Β']);
  });
  it('has no NaN with nobody', () => {
    expect(sumOf([], '_t')).toBe(0);
    expect(meanText(0, 0)).toBe('');
    expect(meanText(sumOf(rows, '_t'), rows.length)).toBe('2,0');
  });
  it('leaves an empty day empty and marks an empty sum', () => {
    expect(cellText(rows[0], '2026-12-01', 'd')).toBe('');
    expect(cellText(rows[0], 'x', 's')).toBe('·');
  });
});

describe('the notes', () => {
  it('says each one only when it applies', () => {
    expect(notesOf([row({ key: 'a', name: 'Α' })], 's', '2026-12-31', '2026-12-23')).toEqual([]);
    const full = row({ key: 'a', name: 'Α', before: true, hand: [{ ym: '2026-12', total: 1, hol: 0, cells: {} }] });
    const out = notesOf([full], 'd', '2026-12-31', '2026-12-23').join(' ');
    expect(out).toContain('με το χέρι μετρούν μόνο στα σύνολα');
    expect(out).toContain('από πριν από την εφαρμογή');
  });
});
