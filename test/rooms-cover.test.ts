// @vitest-environment jsdom
// «Θάλαμοι › Πίνακας» and «Απόψε»: the lines add up and agree with the cards and the page of a θάλαμος, the day moves
// the night numbers, ουλαμοί, στελέχη, read only, no κάτοψη at all.
//
// Covering for: src/renderer/pages/rooms/model/{cover,night}.ts, ui/{CoverTab,NightBar,Sleepers}.tsx.
import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import type { AppState } from '../src/core/model/state';
import type { Status, TypeKey } from '../src/core/model/status';
import { coverageOf } from '../src/core/rooms/coverage';
import { tonightOf } from '../src/core/rooms/tonight';
import { coverPercent, coverTable, hasPlatoons, tonightTotal } from '../src/renderer/pages/rooms/model/cover';
import { facesOf } from '../src/renderer/pages/rooms/model/faces';
import { nightLine, nightTag } from '../src/renderer/pages/rooms/model/night';
import { footOf, overview } from '../src/renderer/pages/rooms/model/overview';
import { all, buttons, click, close, open, page, press, q, setValue, text } from './support/rooms-page';
import { cadre, roomPlan, step, world } from './support/room-world';

afterEach(close);

const TODAY = '2027-01-01';
const NEXT = '2027-01-10';
const status = (pid: number, type: TypeKey, from: string, to: string): Status => ({
  id: 's' + pid + type,
  pid,
  type,
  from,
  to,
});

// Θάλαμος 1: two bunks, two doors (p1, p2, p3; one bed broken). Θάλαμος 2: one bunk, one bed kept (p4; p5 has none).
// Θάλαμος 3: no κάτοψη (p6). p7 has no θάλαμος. One στέλεχος with a bed, one with none.
function sample(): AppState {
  let s = world([1, 1, 1, 2, 2, 3, null], {
    roomPlans: [roomPlan('r1', 1, 2, 2), roomPlan('r2', 2, 1, 1), roomPlan('st', null, 1, 0)],
    cadreList: [cadre('k', { livesIn: true }), cadre('m', { livesIn: true })],
    statuses: [status(1, 'LEAVE', TODAY, '2027-01-05'), status(2, 'NOS', NEXT, NEXT)],
  });
  s = { ...s, settings: { ...s.settings, rooms: { n: 8, per: 4 } } };
  const give = (who: `p:${number}` | `c:${string}`, plan: string, item: string, slot: number) => {
    s = step(s, { t: 'giveBed', who, plan, item, slot });
  };
  give('p:1', 'r1', 'b1', 0);
  give('p:2', 'r1', 'b1', 1);
  give('p:3', 'r1', 'b2', 0);
  give('p:4', 'r2', 'b1', 0);
  give('c:k', 'st', 'b1', 0);
  s = step(s, { t: 'setPlace', plan: 'r1', item: 'b2', slot: 1, st: 'off' });
  s = step(s, { t: 'setPlace', plan: 'r2', item: 'b1', slot: 1, st: 'hold', txt: 'νέο' });
  for (const who of ['p:1', 'p:2'] as const)
    s = step(s, { t: 'giveLocker', who, on: true, plan: 'r1', item: 'l1', slot: 0 });
  return s;
}

const lines = (s: AppState, day = TODAY, o = {}) => coverTable(s, day, o).sections.flatMap((x) => x.lines);
const cells = (name: string) => {
  const tr = all('.cover__table tr').find((r) => r.querySelector('th')?.textContent === name)!;
  return [...tr.querySelectorAll('td')].map((td) => td.textContent);
};
const dayField = () => q<HTMLInputElement>('input[aria-label="Μέρα"]')!;
const later = () => act(async () => void (await new Promise((r) => setTimeout(r, 5))));

describe('the table (pure)', () => {
  it('has lines that add up, and columns that add up to the total', () => {
    const t = coverTable(sample(), TODAY);
    const all = t.sections.flatMap((x) => x.lines);
    for (const l of [...all, t.total].filter((x) => x.drawn && !x.rest))
      expect(l.beds).toBe(l.taken + l.free + l.off + l.hold);
    for (const k of ['beds', 'taken', 'free', 'off', 'hold', 'noBed', 'lockers', 'shared', 'noLocker'] as const)
      expect(all.reduce((n, l) => n + l[k], 0)).toBe(t.total[k]);
    expect([t.off, t.hold]).toEqual([true, true]);
    expect(all.map((l) => l.name)).toEqual([
      'Θάλαμος 1',
      'Θάλαμος 2',
      'Θάλαμος 3',
      'Χωρίς θάλαμο',
      'Στελεχών',
      'Χωρίς θάλαμο',
    ]);
  });

  it('says the same numbers as core, the cards and the night', () => {
    const s = sample();
    const t = coverTable(s, TODAY);
    const { all: total } = coverageOf(s).total;
    expect(t.total).toMatchObject({
      beds: total.beds,
      taken: total.taken,
      noBed: total.noBed,
      noLocker: total.noLocker,
    });
    const soldiers = coverTable(s, TODAY, { kind: 's' });
    const cards = overview(s, { s: true, c: false });
    expect(soldiers.total).toMatchObject({
      beds: cards.total.beds,
      taken: cards.total.taken,
      free: cards.total.free,
      noBed: cards.total.noBed,
      shared: cards.total.shared,
    });
    const first = soldiers.sections[0].lines[0];
    expect(footOf(cards.cards[0].count!)).toEqual(footOf(first));
    expect(coverPercent(first)).toBe(Math.round((100 * 3) / 3));
    expect(soldiers.total.tonight).toEqual(tonightTotal(s, TODAY, 's'));
    expect(t.total.tonight).toEqual({ in: 4, of: 5 });
    expect(coverTable(s, NEXT).total.tonight).toEqual({ in: 4, of: 5 });
    expect(coverTable(s, '2027-01-07').total.tonight).toEqual({ in: 5, of: 5 });
  });

  it('keeps only the asked kind', () => {
    expect(coverTable(sample(), TODAY, { kind: 'c' }).sections.map((x) => x.title)).toEqual(['Στελέχη']);
    expect(coverTable(sample(), TODAY, { kind: 's' }).sections.map((x) => x.title)).toEqual([undefined]);
  });

  it('sums by ουλαμός only when there are two', () => {
    const s = sample();
    expect(hasPlatoons(s)).toBe(true);
    const u = lines(s, TODAY, { platoon: true, kind: 's' });
    expect(u.map((l) => l.name)).toEqual(['1ος Ουλαμός', '2ος Ουλαμός', 'Χωρίς θάλαμο']);
    const rooms = lines(s, TODAY, { kind: 's' });
    expect(u[0].beds).toBe(rooms[0].beds + rooms[1].beds + rooms[2].beds);
    expect(u[1].drawn).toBe(false);
    const one = { ...s, settings: { ...s.settings, rooms: { n: 4, per: 4 } } };
    expect(hasPlatoons(one)).toBe(false);
  });
});

describe('«Απόψε» (pure)', () => {
  it('colours the bed and says the word, the φοριαμός does not change', () => {
    const s = sample();
    const plan = s.roomPlans![0];
    const night = tonightOf(s, TODAY);
    const face = facesOf(s, plan, { night });
    const bed = face(plan.items[0], 0)!;
    expect([bed.state, bed.tag]).toEqual(['leave', 'Άδεια']);
    expect(bed.label).toContain('Κανονική άδεια ως 05/01');
    expect(face(plan.items[0], 1)).toMatchObject({ state: 'in', tag: undefined });
    expect(face(plan.items[2], 0)).toEqual(facesOf(s, plan)(plan.items[2], 0));
    expect(face(plan.items[1], 1)!.state).toBe('off');
  });

  it('has a word for each state', () => {
    expect(nightTag({ in: true, why: 'duty', txt: 'Θ2β' })).toBe('Θ2β');
    expect(nightTag({ in: true, why: 'duty', txt: 'Σκοπιά Μονάδας' })).toBe('Υπηρεσία');
    expect(nightTag({ in: false, why: 'exit', txt: 'ΔΝ' })).toBe('Έξοδος');
    expect(nightTag({ in: false, why: 'hospital' })).toBe('Νοσοκ.');
    expect(nightTag({ in: false, why: 'away', txt: 'ΑΓΝ' })).toBe('Λείπει');
    expect(nightLine({ in: true })).toBe('Κοιμάται εδώ');
    expect(nightLine({ in: true, why: 'duty', txt: 'Θ2β' })).toBe('Υπηρεσία: Θ2β');
  });
});

describe('the screen', () => {
  it('opens the tab, follows the day, the kind and the ουλαμοί, and opens a θάλαμος and the list', async () => {
    open(sample());
    expect(q('.cover')).toBeNull();
    await press('Πίνακας');
    expect(cells('Σύνολο').at(-1)).toBe('4 από 5');
    expect(cells('Θάλαμος 3')).toEqual(['Δεν έχει κάτοψη']);
    await setValue(dayField(), '07/01/2027');
    expect(page.params.rmDay).toBe('2027-01-07');
    expect(cells('Σύνολο').at(-1)).toBe('5 από 5');
    await click(q('.cover__tools button'));
    await click(all('[role="option"]').find((o) => o.textContent === 'Ανά ουλαμό')!);
    expect(text('.cover__table tbody th[scope="row"]')).toContain('1ος Ουλαμός');
    await click(q('.cover__go'));
    expect(page.params.rmTab).toBe('nobed');
    await press('Πίνακας');
    await click(q('.cover__tools button'));
    await click(all('[role="option"]').find((o) => o.textContent === 'Ανά θάλαμο')!);
    await click(buttons('Θάλαμος 1')[0]);
    expect(page.params.rmId).toBe(1);
  });

  it('shows only the asked kind', async () => {
    open(sample(), { rmTab: 'table', rmK: 'c' });
    expect(text('.cover__table tbody th[scope="row"]')).toEqual(['Στελεχών', 'Χωρίς θάλαμο']);
    expect(q('.cover__tools button[aria-label="Γραμμές"]')).toBeNull();
  });

  it('read only: the numbers and the presses that only look', async () => {
    open(sample(), { rmTab: 'table' }, { office: { id: 'x', name: 'Άλλος' } as never });
    expect(cells('Θάλαμος 1')).toContain('2 από 3');
    await click(buttons('Θάλαμος 2')[0]);
    expect(page.params.rmId).toBe(2);
    expect(page.commands).toEqual([]);
  });

  it('no κάτοψη at all: one sentence and the button to draw', async () => {
    open(world([1, 2]), { rmTab: 'table' });
    expect(q('.cover__table')).toBeNull();
    expect(q('.rooms__nothing')!.textContent).toContain('Κανένας θάλαμος δεν έχει κάτοψη.');
    await press('Σχεδίασε θάλαμο');
    expect(page.params).toMatchObject({ rmId: 1, rmDraw: '1' });
  });

  it('«Απόψε» on one θάλαμος: head, keys, the man line, and the same numbers as the table', async () => {
    open(sample(), { rmId: 1 });
    const head = () => q('.rooms__counts')!.textContent;
    expect(head()).toBe('3 από 3 κρεβάτια · 1 από 2 φοριαμοί');
    await press('Απόψε');
    expect(page.params.rmN).toBe('1');
    expect(head()).toBe('2 από 3 κοιμούνται εδώ');
    expect(text('.rooms__night .rooms__legend li')).toEqual(['Κοιμάται εδώ', 'Άδεια, έξοδος']);
    expect(all('.rp__bed--leave').length).toBeGreaterThan(0);
    await click(q('[data-plan-item="b1"] [data-plan-place="0"]'));
    expect(q('.rooms__tonight')!.textContent).toBe('Κανονική άδεια ως 05/01');
    await setValue(dayField(), '10/01/2027');
    expect(text('.rooms__night .rooms__legend li')).toEqual(['Κοιμάται εδώ', 'Νοσοκομείο']);
    expect(q('.rooms__tonight')!.textContent).toBe('Κοιμάται εδώ');
    await press('Ποιος μένει');
    expect(q('.rooms__sheet .rp__bed--leave')).toBeNull();
    expect(head()).toBe('3 από 3 κρεβάτια · 1 από 2 φοριαμοί');
  });

  it('the number line ends with who sleeps tonight', async () => {
    open(sample());
    await later();
    expect(text('.rooms__sums .rooms__num').at(-1)).toBe('4 κοιμούνται απόψε');
  });
});

describe('«Άνοιξέ το στις Αναλύσεις»', () => {
  it('is on the table, and not when «Αναλύσεις» is hidden', () => {
    open(sample(), { rmTab: 'table' });
    expect(buttons('Άνοιξέ το στις Αναλύσεις')).toHaveLength(1);
    close();
    const s = sample();
    open({ ...s, settings: { ...s.settings, hide: ['analyses'] } }, { rmTab: 'table' });
    expect(buttons('Άνοιξέ το στις Αναλύσεις')).toHaveLength(0);
  });
});
