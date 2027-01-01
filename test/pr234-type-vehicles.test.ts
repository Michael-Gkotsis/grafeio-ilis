// PR 2.34 and the new look of «Οχήματα»: the kinds (a band each) and the order inside a band. Fake plates only. Pure: no store.
import { describe, expect, it } from 'vitest';
import type { AssetRow } from '../src/core/assets/assets';
import type { AssetCat } from '../src/core/model/assets';
import {
  bandNote,
  drawnVehicles,
  groupOf,
  vehicleBands,
  type BandInput,
} from '../src/renderer/pages/vehicles/model/vehicleList';

const D = '2026-11-24';
const cats = [
  { id: 'tr', name: 'Τροχοφόρα', kind: 'vehicle' },
  { id: 'er', name: 'Ερπυστριοφόρα', kind: 'vehicle' },
  { id: 'po', name: 'Πολιτικού τύπου', kind: 'vehicle' },
] as AssetCat[];
let n = 0;
const v = (cat: string, plate: string, extra: object = {}): AssetRow => {
  n++;
  return {
    key: 'v' + n,
    stored: true,
    cat: cats.find((c) => c.id === cat),
    a: { id: 'v' + n, cat, type: 'T', no: plate, plate, state: 'ok', ...extra } as never,
  };
};
const rows = [
  v('tr', 'ΕΣ 3'),
  v('tr', 'ΕΣ 10'),
  v('tr', 'ΕΣ 2', { state: 'repair' }),
  v('tr', 'ΕΣ 5', { maint: { next: '2026-12-04' } }),
  v('tr', 'ΕΣ 6', { state: 'immobile' }),
  v('tr', 'ΕΣ 7', { maint: { next: '2027-06-01' } }),
  v('er', 'ΕΣ 9', { state: 'repair' }),
];
const input = (over: Partial<BandInput> = {}): BandInput => ({
  shown: rows,
  all: rows,
  cats,
  kind: '',
  narrowed: false,
  today: D,
  warn: 30,
  ...over,
});

describe('kinds', () => {
  it('a band for every kind, in the order of the categories, a kind with no vehicle stays with «κανένα»', () => {
    const b = vehicleBands(input());
    expect(b.map((x) => [x.key, x.note, x.rows.length])).toEqual([
      ['tr', '6, 4 διαθέσιμα, 1 προς επισκευή, 1 συντήρηση', 6],
      ['er', '1, κανένα διαθέσιμο, 1 προς επισκευή', 1],
      ['po', 'κανένα', 0],
    ]);
  });
  it('the words of a band', () => {
    expect(bandNote(2, 2)).toBe('2, διαθέσιμα');
    expect(bandNote(1, 1)).toBe('1, διαθέσιμο');
    expect(bandNote(3, 1)).toBe('3, 1 διαθέσιμο');
    expect(bandNote(3, 0)).toBe('3, κανένα διαθέσιμο');
    expect(bandNote(0, 0)).toBe('κανένα');
  });
  it('one kind chosen shows only its band; a search or a filter shows only the kinds with a match', () => {
    expect(vehicleBands(input({ kind: 'er' })).map((x) => x.key)).toEqual(['er']);
    const b = vehicleBands(input({ narrowed: true, shown: rows.filter((r) => r.a.state === 'repair') }));
    expect(b.map((x) => [x.key, x.rows.length])).toEqual([
      ['tr', 1],
      ['er', 1],
    ]);
    // the note still counts every vehicle of the kind
    expect(b[0].note).toBe('6, 4 διαθέσιμα, 1 προς επισκευή, 1 συντήρηση');
  });
});

describe('order in a band', () => {
  it('repair first, then immobile, then maintenance due, then the rest; by plate inside', () => {
    const tr = vehicleBands(input())[0].rows;
    expect(tr.map((r) => r.a.plate)).toEqual(['ΕΣ 2', 'ΕΣ 6', 'ΕΣ 5', 'ΕΣ 3', 'ΕΣ 7', 'ΕΣ 10']);
    expect(tr.map((r) => groupOf(r, D, 30))).toEqual(['repair', 'immobile', 'due', 'rest', 'rest', 'rest']);
  });
  it('maintenance after the warning days is not due', () => {
    expect(rows.filter((r) => groupOf(r, D, 5) === 'due')).toEqual([]);
  });
  it('drawn rows: open bands only, with a limit each', () => {
    const drawn = drawnVehicles(
      vehicleBands(input()),
      (b) => b.key !== 'er',
      (b) => (b.key === 'tr' ? 4 : 25),
    );
    expect(drawn.map((r) => r.a.plate)).toEqual(['ΕΣ 2', 'ΕΣ 6', 'ΕΣ 5', 'ΕΣ 3']);
  });
});
