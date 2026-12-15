// PR 2.34 (M-17, Q13 = A «Ανά τύπο»): the kinds and the groups of «Οχήματα». Fake plates only. Pure: no store.
import { describe, expect, it } from 'vitest';
import type { AssetRow } from '../src/core/assets/assets';
import type { AssetCat } from '../src/core/model/assets';
import {
  activeKind,
  drawnVehicles,
  groupNote,
  kindNote,
  vehicleGroups,
  vehicleKinds,
} from '../src/renderer/pages/vehicles/model/typeVehicles';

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

describe('PR 2.34 kinds', () => {
  it('counts every kind once, in the order of the categories, a kind with no vehicle stays with 0', () => {
    const k = vehicleKinds(rows, cats, D, 30);
    expect(k.map((x) => [x.key, x.total, x.repair, x.immobile, x.due])).toEqual([
      ['tr', 6, 1, 1, 1],
      ['er', 1, 1, 0, 0],
      ['po', 0, 0, 0, 0],
    ]);
  });
  it('note: the total, then only the numbers that are not zero', () => {
    expect(kindNote({ total: 6, repair: 1, immobile: 1, due: 1 })).toBe('6 · επισκ. 1 · ακιν. 1 · συντ. 1');
    expect(kindNote({ total: 5, repair: 0, immobile: 0, due: 0 })).toBe('5');
  });
  it('maintenance after the warning days is not due', () => {
    expect(vehicleKinds(rows, cats, D, 5)[0].due).toBe(0);
  });
  it('active kind: the chosen one, else the first with vehicles, else the first', () => {
    const k = vehicleKinds(rows, cats, D, 30);
    expect(activeKind(k, 'er')).toBe('er');
    expect(activeKind(k, 'po')).toBe('tr');
    expect(activeKind(k, '')).toBe('tr');
    expect(activeKind(vehicleKinds([], cats, D, 30), '')).toBe('tr');
    expect(activeKind([], '')).toBeNull();
  });
});

describe('PR 2.34 groups', () => {
  it('repair first, then immobile, then maintenance due, then the rest; by plate inside', () => {
    const g = vehicleGroups(rows, 'tr', D, 30);
    expect(g.map((x) => x.key)).toEqual(['repair', 'immobile', 'due', 'rest']);
    expect(g.map((x) => x.title)).toEqual(['Προς επισκευή', 'Ακινησία', 'Συντήρηση σε ≤30 μέρες', 'Λοιπά οχήματα']);
    expect(g[3].rows.map((r) => r.a.plate)).toEqual(['ΕΣ 3', 'ΕΣ 7', 'ΕΣ 10']);
  });
  it('drops empty groups, shows only the chosen kind, no kind = no groups', () => {
    expect(vehicleGroups(rows, 'er', D, 30).map((x) => x.key)).toEqual(['repair']);
    expect(vehicleGroups(rows, null, D, 30)).toEqual([]);
    expect(vehicleGroups(rows, 'po', D, 30)).toEqual([]);
  });
  it('a vehicle is in one group only', () => {
    const g = vehicleGroups(rows, 'tr', D, 30);
    expect(g.reduce((s, x) => s + x.rows.length, 0)).toBe(6);
  });
  it('group note and drawn rows (open groups only, limit each)', () => {
    const g = vehicleGroups(rows, 'tr', D, 30);
    expect(groupNote(g[0])).toBe('1 όχημα');
    expect(groupNote(g[3])).toBe('3 οχήματα');
    const drawn = drawnVehicles(
      g,
      (x) => x.key !== 'immobile',
      (x) => (x.key === 'rest' ? 2 : 25),
    );
    expect(drawn.map((r) => r.a.plate)).toEqual(['ΕΣ 2', 'ΕΣ 5', 'ΕΣ 3', 'ΕΣ 7']);
  });
});
