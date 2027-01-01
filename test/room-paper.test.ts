// The rows of the papers of the θάλαμοι: list, footer, coverage, labels and the measures of a sheet.
import { describe, expect, it } from 'vitest';
import { coverTable, labelsOf, paperRooms, planFoot, planLines, planTitle } from '../src/core/rooms/paper';
import { PAGE_W, ROW_MIN, BODY_PT, planSheet } from '../src/core/rooms/paperLayout';
import { bigRoom, paperWorld } from './support/room-paper-world';

const s = paperWorld();
const plan = s.roomPlans![0];
const surname = (id: number) => s.people.find((p) => p.id === id)!.last.toUpperCase();

describe('the list beside a κάτοψη', () => {
  const lines = planLines(s, plan);
  it('has each level in order, with free, broken and kept places', () => {
    expect(lines.slice(0, 4).map((l) => l.code)).toEqual(['1Α', '1Κ', '2Α', '2Κ']);
    expect(lines[0].name).toContain(surname(1));
    expect(lines[0].lockers).toBe('Φ1, Φ2');
    expect(lines[1].lockers).toBe('Φ2');
    expect(lines[2]).toMatchObject({ name: 'ΧΑΛΑΣΜΕΝΟ', empty: true });
    expect(lines[3]).toMatchObject({ name: 'ΚΡΑΤΗΜΕΝΟ: ΑΝΑΜΟΝΗ', empty: true });
    expect(planLines(s, s.roomPlans![1]).map((l) => l.name)).toEqual(['ΕΛΕΥΘΕΡΟ', 'ΕΛΕΥΘΕΡΟ']);
  });
  it('is blank to write by hand: same places, no names', () => {
    const blank = planLines(s, plan, false);
    expect(blank).toHaveLength(4);
    expect(blank[0]).toEqual({ code: '1Α', name: '', lockers: '' });
    expect(planFoot(s, plan, false)).toBe('ΚΡΕΒΑΤΙΑ 4 · ΦΟΡΙΑΜΟΙ 3');
  });
  it('counts the places under the list and names the θάλαμος', () => {
    expect(planFoot(s, plan)).toBe(
      'ΚΡΕΒΑΤΙΑ 4 · ΠΙΑΣΜΕΝΑ 2 · ΕΛΕΥΘΕΡΑ 0 · ΚΡΑΤΗΜΕΝΑ 1 · ΧΑΛΑΣΜΕΝΑ 1 · ΦΟΡΙΑΜΟΙ 3 · ΕΛΕΥΘΕΡΟΙ 1',
    );
    expect(planTitle(s, plan)).toBe('ΚΑΤΟΨΗ ΘΑΛΑΜΟΥ 1');
    expect(planTitle(s, { ...plan, kind: 'c', name: 'Στελεχών' })).toBe('ΚΑΤΟΨΗ: ΣΤΕΛΕΧΩΝ');
  });
});

describe('«Κάλυψη θαλάμων»', () => {
  const keys = paperRooms(s).map((r) => r.key);
  const table = coverTable(s, keys, '2027-01-01');
  it('has every θάλαμος, also one with people and no κάτοψη', () => {
    expect(keys).toEqual(['a', 'b', 'r3']);
    expect(table.rows.map((r) => r[0])).toEqual(['ΘΑΛΑΜΟΣ 1', 'ΘΑΛΑΜΟΣ 2', 'ΘΑΛΑΜΟΣ 3']);
    expect(table.head).toContain('ΚΡΑΤΗΜΕΝΑ');
    const cell = (row: (string | number)[], head: string) => row[table.head.indexOf(head)];
    // 4 = 2 taken + 1 kept + 1 broken: the beds of a row add up, as on the screen
    expect(table.head).toContain('ΧΑΛΑΣΜΕΝΑ');
    expect(cell(table.rows[0], 'ΚΡΕΒΑΤΙΑ')).toBe(4);
    expect(cell(table.rows[0], 'ΚΑΛΥΨΗ')).toBe('67%');
    expect(cell(table.rows[0], 'ΚΟΙΝΟΙ')).toBe(1);
    expect(cell(table.rows[2], 'ΚΡΕΒΑΤΙΑ')).toBe('');
    // a θάλαμος with no κάτοψη is asked for no bed: as on the screen
    expect(cell(table.rows[2], 'ΧΩΡΙΣ ΚΡΕΒΑΤΙ')).toBe('');
    expect(cell(table.total, 'ΚΡΕΒΑΤΙΑ')).toBe(6);
    expect(cell(table.total, 'ΠΙΑΣΜΕΝΑ')).toBe(2);
    expect(table.total[0]).toBe('ΣΥΝΟΛΟ');
  });
  it('gives the people with no θάλαμος their own row, so each column adds up', () => {
    const more = { ...s, people: [...s.people, { ...s.people[0], id: 99, room: null }] };
    const t = coverTable(more, keys, '2027-01-01');
    const at = t.head.indexOf('ΧΩΡΙΣ ΚΡΕΒΑΤΙ');
    expect(t.rows.at(-1)!.filter((c) => c !== '')).toEqual(['ΧΩΡΙΣ ΘΑΛΑΜΟ', 1, 1]);
    expect(t.rows.reduce((n, r) => n + (+r[at] || 0), 0)).toBe(t.total[at]);
    expect(coverTable(more, ['b'], '2027-01-01').rows).toHaveLength(1);
  });
  it('totals only the chosen ones', () => {
    const two = coverTable(s, ['b'], '2027-01-01');
    expect(two.total.slice(0, 3)).toEqual(['ΣΥΝΟΛΟ', 2, 0]);
  });
});

describe('«Καρτελάκια»', () => {
  const all = { beds: true, lockers: true, free: true };
  it('has one for each bed level and each door, broken ones left out', () => {
    const labels = labelsOf(s, ['a'], all);
    expect(labels.map((l) => l.title)).toEqual(['Θ1 · 1Α', 'Θ1 · 1Κ', 'Θ1 · 2Κ', 'Θ1 · Φ1', 'Θ1 · Φ2', 'Θ1 · Φ3']);
    expect(labels[0].line1).toContain(surname(1));
    expect(labels[0].line2).toBe('ΦΟΡΙΑΜΟΣ Φ1, Φ2');
    expect(labels[4].line1 + labels[4].line2).toContain(surname(2));
    expect(labels[5].line1).toBe('ΕΛΕΥΘΕΡΟΣ');
  });
  it('leaves the free places and a kind out when asked', () => {
    expect(labelsOf(s, ['a', 'b'], { beds: true, lockers: false, free: false }).map((l) => l.title)).toEqual([
      'Θ1 · 1Α',
      'Θ1 · 1Κ',
      'Θ1 · 2Κ',
    ]);
  });
});

describe('the measures of a sheet', () => {
  it('keeps one page for up to two parts and never a row under the lowest', () => {
    for (const n of [0, 19, 40, 80, 300]) {
      const lay = planSheet(n);
      const parts = [lay.first, ...lay.more];
      expect(parts.flatMap((p) => p.parts).reduce((a, [x, y]) => a + y - x, 0)).toBe(n);
      expect(parts.every((p) => p.rowH >= ROW_MIN)).toBe(true);
      expect(lay.cols.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(PAGE_W);
      expect(lay.box.h).toBe(BODY_PT);
    }
    expect(planSheet(19).first.parts).toHaveLength(1);
    expect(planSheet(40).first.parts).toHaveLength(2);
    expect(planSheet(40).more).toHaveLength(0);
    expect(planSheet(300).more.length).toBeGreaterThan(0);
  });
  it('gives the drawing the whole width with no list', () => {
    expect(planSheet(null).box.w).toBeGreaterThan(700);
  });
  it('has every man of a θάλαμος with 40', () => {
    const big = bigRoom(40);
    expect(planLines(big, big.roomPlans![0])).toHaveLength(40);
  });
});
