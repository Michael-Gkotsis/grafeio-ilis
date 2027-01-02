// The table and the measures of the paper of the camp (core/camp/paper.ts, paperLayout.ts). Invented men only.
import { describe, expect, it } from 'vitest';
import { campTable, campTitle, tableFor } from '../src/core/camp/paper';
import { bodyPt, campLayout, capsPx, GAP_PT, PAGE_W } from '../src/core/camp/paperLayout';
import { campDay } from '../src/core/camp/day';
import { busyPlan, DAY, place, plan, state, svc } from './support/camp-paper-world';

const tableOf = (items: Parameters<typeof plan>[0], s = state()) => campTable(campDay(s, plan(items), DAY));

const ROOM = { lines: 3, named: false };

describe('the table of who is where', () => {
  it('has one column for each group of hours that two places use, in order of the first hour', () => {
    const t = tableOf([place('1', [svc('th', ['th1'])]), place('2', [svc('th', ['th1', 'th2'])])])!;
    expect(t.head[0]).toBe('ΘΕΣΗ');
    expect(t.head).toHaveLength(2);
    expect(t.head[1]).toBe('14–16, 22–24, 06–08');
    expect(t.rows[0]!.place).toBe('ΣΚΟΠΙΆ 1'.normalize('NFD').replace(/\u0301/g, ''));
    expect(t.rows[0]!.cells).toEqual(['ΑΛΦΑΣ Γ.']);
  });

  it('writes two seats of one group together, an empty one as a dash and nothing for an empty cell', () => {
    const both = { ...state(), guards: { [DAY]: { th1: 1, mg1: 4 } } };
    const t = tableOf(
      [place('1', [svc('th', ['th1'])]), place('2', [svc('th', ['th1'])]), place('3', [svc('mg')])],
      both,
    )!;
    expect(t.rows[0]!.cells).toEqual(['ΑΛΦΑΣ Γ.']);
    expect(t.rows.at(-1)!.merged).toMatch(/^ΟΛΗ ΤΗ ΜΕΡΑ: .*ΔΕΛΤΑΣ Γ\., —/);
    const empty = { ...both, guards: {} };
    const e = tableOf([place('1', [svc('th', ['th1'])]), place('2', [svc('th', ['th1'])])], empty)!;
    expect(e.rows.map((r) => r.cells)).toEqual([[''], ['']]);
  });

  it('gives a place two rows when it has hours with no column, and a whole day with the rank', () => {
    const t = tableOf([
      place('1', [svc('th', ['th1']), { t: 'cadre', id: 'aydm', name: 'ΑΥΔΜ' }]),
      place('2', [svc('th', ['th1'])]),
    ])!;
    const [first, second] = t.rows;
    expect(first!.cells).toHaveLength(1);
    expect(second!.place).toBe('');
    expect(second!.merged).toContain('ΟΛΗ ΤΗ ΜΕΡΑ: ');
    expect(second!.merged).toContain('ΥΠΟΛΟΧΑΓΟΣ');
    expect(second!.merged).toContain('ΗΤΑΛΟΣ');
  });

  it('puts the tag of the service before the name at a place with two services', () => {
    const t = tableOf([place('1', [svc('th', ['th1']), svc('mg')]), place('2', [svc('th', ['th1'])])])!;
    expect(t.rows.map((r) => r.cells.join() + (r.merged ?? '')).join(' ')).toMatch(/\S+ ΑΛΦΑΣ Γ\./);
  });

  it('is null with no seat, and only «Με ονόματα» has one', () => {
    expect(tableOf([place('1', [])])).toBeNull();
    const p = plan([place('1', [svc('th', ['th1'])])]);
    for (const show of ['places', 'plain'] as const) expect(tableFor(state(), { day: DAY, show }, p, [p])).toBeNull();
    expect(tableFor(state(), { day: DAY, show: 'names' }, p, [p])).not.toBeNull();
  });

  it('leaves the cadre out when «Λειτουργίες» has closed them', () => {
    const p = plan([place('1', [{ t: 'cadre', id: 'aydm', name: 'ΑΥΔΜ' }])]);
    expect(tableFor(state(), { day: DAY, show: 'names', noCadre: true }, p, [p])).toBeNull();
  });
});

describe('the titles', () => {
  it('say which sketch only when there are two', () => {
    const p = plan([], 'a', 'Πύλη 1ο');
    expect(campTitle('names', p, false)).toBe('ΘΕΣΕΙΣ ΥΠΗΡΕΣΙΩΝ');
    expect(campTitle('places', p, true)).toBe('ΘΕΣΕΙΣ ΥΠΗΡΕΣΙΩΝ: ΠΥΛΗ 1ο');
    expect(campTitle('plain', p, false)).toBe('ΣΧΕΔΙΟ ΣΤΡΑΤΟΠΕΔΟΥ');
  });
});

describe('the measures of the page', () => {
  const layout = (n: number) => {
    const p = busyPlan(n);
    const table = tableFor(state(), { day: DAY, show: 'names' }, p, [p]);
    return { table, lay: campLayout(table, ROOM) };
  };
  it('give the drawing at least 45% of the body, and all of it with no table', () => {
    expect(campLayout(null, ROOM).box.h).toBe(bodyPt(ROOM));
    for (const n of [1, 8, 30]) expect(layout(n).lay.box.h).toBeGreaterThanOrEqual(bodyPt(ROOM) * 0.45);
  });
  it('keep rows of 12 pt or more and one page for a short table', () => {
    for (const n of [1, 8]) {
      const { table, lay } = layout(n);
      expect(lay.pages).toHaveLength(1);
      expect(lay.rowH).toBeLessThanOrEqual(15);
      expect(lay.rowH).toBeGreaterThanOrEqual(12);
      expect(lay.pages[0]!.to).toBe(table!.rows.length);
      const used = lay.rowH + lay.pages[0]!.heights.reduce((a, b) => a + b, 0);
      expect(lay.box.h + GAP_PT + used).toBeLessThanOrEqual(bodyPt(ROOM));
    }
  });
  it('go to a second page with the rest of a long table', () => {
    const { table, lay } = layout(30);
    expect(lay.pages.length).toBeGreaterThan(1);
    expect(lay.pages.map((p) => p.to - p.from).reduce((a, b) => a + b, 0)).toBe(table!.rows.length);
    for (const page of lay.pages.slice(1))
      expect(lay.rowH + page.heights.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(bodyPt(ROOM));
  });
  it('give a longer head less room for the drawing', () => {
    const h = (room: typeof ROOM) => campLayout(null, room).box.h;
    expect(h({ ...ROOM, lines: 5 })).toBe(h(ROOM) - 28);
    expect(h({ ...ROOM, named: true })).toBe(h(ROOM) - 60);
  });
  it('widen the column of a long text and keep one line for it, then add lines to a really long one', () => {
    const table = (cell: string) => ({
      head: ['ΘΕΣΗ', '14–16', '16–18'],
      rows: [{ place: 'ΠΥΛΗ', cells: [cell, ''] }],
    });
    const long = 'ΠΡΟΣΩΡΙΝΟΣ Η Κ., ΔΕΙΓΜΑΤΑΣ Θ Κ.';
    const one = campLayout(table(long), ROOM);
    expect(one.pages[0]!.heights).toEqual([one.rowH]);
    // every length of the text: no column is a fraction of a px too narrow
    for (let n = long.length; n > 10; n--)
      expect(campLayout(table(long.slice(0, n)), ROOM).pages[0]!.heights).toEqual([one.rowH]);
    expect(one.cols[1]! + one.cols[2]!).toBeGreaterThanOrEqual(capsPx(long, 10));
    const huge = campLayout(table(Array(20).fill(long).join(' ')), ROOM);
    expect(huge.pages[0]!.heights[0]).toBeGreaterThan(huge.rowH * 2);
    expect(huge.cols.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(PAGE_W);
  });
  it('has at least four columns, for the date in the head', () => {
    expect(campLayout(null, ROOM).cols.length).toBeGreaterThanOrEqual(4);
    expect(layout(8).lay.cols.length).toBeGreaterThanOrEqual(4);
  });
});
