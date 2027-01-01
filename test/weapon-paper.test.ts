// The pure rules of the two papers of the weapons room: the table of a room, the pages of a rack, the warning, the sheet.
import { describe, expect, it } from 'vitest';
import { armoryNow, lostText, rackPages, roomTable } from '../src/core/armory/paper';
import { roomSheet } from '../src/core/armory/paperLayout';
import { rackName } from '../src/core/armory/words';
import type { Cadre } from '../src/core/model/cadreRecord';
import type { AppState } from '../src/core/model/state';
import { armoryWorld, rack, room } from './support/armory-paper-world';

const DAY = '2027-01-01';
const HM = '10:00';
const of = (s: AppState) => armoryNow(s, DAY, HM);

describe('the table of a room', () => {
  const plan = room([rack('a', 'Α'), rack('g', 'Γ', { k: 'stand2', sides: 2, per: 30 })]);
  const s = armoryWorld([plan], 5, (i) => ['Α', i + 1]);

  it('has one row for each rack and ΣΥΝΟΛΟ', () => {
    const t = roomTable(of(s), plan);
    expect(t.rows).toEqual([
      { name: 'ΟΠΛΟΒΑΣΤΟΣ Α', places: 30, weapons: 5, free: 25 },
      { name: 'ΔΙΠΛΟΣ Γ', places: 60, weapons: 0, free: 60 },
    ]);
    expect(t.total).toEqual({ name: 'ΣΥΝΟΛΟ', places: 90, weapons: 5, free: 85 });
    expect(rackName(plan.items[1]!)).toBe('Διπλός Γ');
  });
});

describe('the pages of a rack', () => {
  const plan = room([rack('g', 'Γ', { k: 'stand2', sides: 2, per: 30 }), rack('a', 'Α')]);

  it('gives each side of a double rack a page with its numbers in the title', () => {
    const s = armoryWorld([plan], 2, (i) => ['Γ', i === 0 ? 1 : 31]);
    const pages = rackPages(s, of(s).racks[0]!);
    expect(pages.map((p) => p.title)).toEqual(['ΔΙΠΛΟΣ Γ (1–30)', 'ΔΙΠΛΟΣ Γ (31–60)']);
    expect(pages.map((p) => p.rows.length)).toEqual([30, 30]);
    expect(pages[1]!.rows[0]).toMatchObject({ at: 'Γ 31', room: 'Θ2' });
  });

  it('writes two weapons at one place, an empty place, a στέλεχος and another unit', () => {
    const s = armoryWorld([plan], 2, () => ['Α', 1]);
    s.cadreList = [
      {
        id: 'k',
        pid: 900,
        active: true,
        rank: 'Λοχίας',
        last: 'Νίκου',
        first: 'Α',
        weapon: 'C1',
        rack: 'Α',
        wpos: '2',
      } as Cadre,
    ];
    s.assets = [
      { id: 'x', cat: 'pistolia', no: 'E9', type: '', rack: 'Α', wpos: '3', holder: { k: 'unit', name: 'Άλλη' } },
    ] as never;
    const a = of(s);
    const rows = rackPages(s, a.racks.find((r) => r.item.id === 'a')!).flatMap((p) => p.rows);
    expect(rows.slice(0, 2).map((r) => r.at)).toEqual(['Α 1', 'Α 1']);
    expect(rows.find((r) => r.no === 'C1')).toMatchObject({ rank: 'ΛΟΧΙΑΣ', name: 'ΝΙΚΟΥ Α', room: '' });
    expect(rows.at(-1)).toEqual({ at: 'Α 30', no: '', rank: '', name: '', room: '' });
    const other = rows.find((r) => r.no === 'E9');
    expect(other?.name).toBe('ΣΕ ΑΛΛΗ ΜΟΝΑΔΑ Ή ΠΡΟΣΩΠΟ');
  });
});

describe('the warning', () => {
  const s = (lost: number) => armoryWorld([room([rack('a', 'Α')])], 5, (i) => (i < lost ? null : ['Α', i + 1]));

  it('is empty with none, singular with 1, plural with 5', () => {
    expect(lostText(of(s(0)))).toBe('');
    expect(lostText(of(s(1)))).toBe('1 όπλο δεν έχει θέση στην κάτοψη και δεν είναι στο χαρτί.');
    expect(lostText(of(s(5)))).toBe('5 όπλα δεν έχουν θέση στην κάτοψη και δεν είναι στο χαρτί.');
  });
});

describe('the sheet of a room', () => {
  it('draws alone when there is no rack', () => {
    const lay = roomSheet(1);
    expect(lay.pages).toEqual([]);
    expect(lay.cols).toHaveLength(6);
  });
  it('holds a short table on one page and cuts a long one', () => {
    expect(roomSheet(2).pages).toEqual([[0, 2]]);
    expect(roomSheet(9).pages).toEqual([[0, 9]]);
    const long = roomSheet(40);
    expect(long.pages.length).toBeGreaterThan(1);
    expect(long.pages.at(-1)![1]).toBe(40);
    expect(long.rowH).toBeGreaterThanOrEqual(11);
  });
});
