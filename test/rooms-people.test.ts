// @vitest-environment jsdom
// «Θάλαμοι» with people: give, swap, out, φοριαμοί, στέλεχος, kept and broken, spread, filters, search, drag, read only,
// the question of the drawing mode, and the pure rules of pages/rooms/model.
//
// Covering for: src/renderer/pages/rooms/.
import { afterEach, describe, expect, it } from 'vitest';
import { roomIndex } from '../src/core/rooms/roomIndex';
import type { WhoRef } from '../src/core/model/roomPlan';
import { askAnswers, bedMove, freeByRoom, lockGive } from '../src/renderer/pages/rooms/model/acts';
import { placeBox } from '../src/renderer/pages/rooms/model/boxes';
import { cut, facesOf } from '../src/renderer/pages/rooms/model/faces';
import { findWho, noBedRows, overview } from '../src/renderer/pages/rooms/model/overview';
import {
  bedGroups,
  findIn,
  lockGroups,
  manLine,
  noBedHere,
  noLockHere,
} from '../src/renderer/pages/rooms/model/people';
import { leftLines, proposal } from '../src/renderer/pages/rooms/model/spreadView';
import { lostText } from '../src/renderer/pages/rooms/model/view';
import { lostBeds } from '../src/renderer/pages/rooms/model/draw';
import { mockRoomPlans, withMockPeople } from '../src/renderer/shared/api/roomPlansMock';
import {
  all,
  buttons,
  click,
  close,
  drag,
  key,
  open,
  page,
  place,
  press,
  q,
  row,
  setValue,
  text,
} from './support/rooms-page';
import { cadre, roomPlan, slot, step, whoOn, world } from './support/room-world';

afterEach(close);

// Θάλαμος 1: two bunks, three doors. p:1 on bed 1 lower with Φ1, p:2 on bed 1 upper; p:3 has nothing.
const base = () => {
  let s = world([1, 1, 1, 3, null], {
    roomPlans: [roomPlan('r1', 1, 2, 3), roomPlan('r2', 2, 1, 1)],
    cadreList: [cadre('k')],
  });
  s = step(s, { t: 'giveBed', who: 'p:1', plan: 'r1', item: 'b1', slot: 1 });
  s = step(s, { t: 'giveBed', who: 'p:2', plan: 'r1', item: 'b1', slot: 0 });
  return step(s, { t: 'giveLocker', who: 'p:1', on: true, plan: 'r1', item: 'l1', slot: 0 });
};
const on = (item: string, i = 0) => whoOn(page.state, 'r1', item, i);
const room = () => open(base(), { rmId: 1 });
const side = () => q('.rooms__side')!.textContent!;

describe('the rules', () => {
  it('lists who misses a bed and a φοριαμός here, and finds by name or ΑΣΜ', () => {
    const s = base();
    const plan = s.roomPlans![0];
    expect(noBedHere(s, plan, '2027-01-01').map((r) => [r.who, r.note])).toEqual([
      ['p:3', ''],
      ['p:5', 'χωρίς θάλαμο'],
    ]);
    expect(noLockHere(s, plan).map((r) => r.who)).toEqual(['p:2', 'p:3', 'p:5']);
    const groups = bedGroups(s, 'r1');
    expect(groups.map((g) => g.title)).toEqual(['Χωρίς κρεβάτι', 'Με κρεβάτι']);
    expect(groups[1].rows.map((r) => r.note)).toEqual(['κρεβάτι 1 κάτω', 'κρεβάτι 1 άνω']);
    expect(findIn(groups, s.people[2].last).flatMap((g) => g.rows.map((r) => r.who))).toContain('p:3');
    const lock = lockGroups(s, []);
    expect(lock.map((g) => g.title)).toEqual(['Χωρίς φοριαμό', 'Με φοριαμό', 'Στελέχη']);
    expect(manLine(s, 'p:1', 'r1')).toBe('Κρεβάτι 1 κάτω · Φοριαμός Φ1');
  });

  it('says what a press on a place does', () => {
    const s = base();
    const at = (id: string, i: number) => roomIndex(s).slots.find((x) => x.item.id === id && x.i === i)!;
    expect(bedMove(at('b2', 0), 'p:3')).toMatchObject({ cmd: { t: 'giveBed', who: 'p:3' } });
    expect(bedMove(at('b1', 1), 'p:3')).toEqual({ ask: true });
    expect(bedMove(at('b1', 1), 'p:1')).toBeNull();
    expect(lockGive(at('l1', 0), 'p:1')).toBeNull();
    expect(askAnswers(s, at('b1', 1), 'p:3').answers.map((a) => a.cmd)).toMatchObject([{ mode: 'out' }]);
    expect(askAnswers(s, at('b1', 1), 'p:2').answers.map((a) => a.label)[0]).toBe('Αλλαγή μεταξύ τους');
    const off = step(s, { t: 'setPlace', plan: 'r1', item: 'b2', slot: 0, st: 'off' });
    const slots = roomIndex(off).slots;
    expect(bedMove(slots.find((x) => x.item.id === 'b2' && x.i === 0)!, 'p:3')).toMatchObject({
      why: 'Το κρεβάτι είναι χαλασμένο.',
    });
    expect(freeByRoom(s, 'r1', true)).toEqual([{ room: 2, name: 'Θάλαμος 2', free: 2 }]);
  });

  it('shows each state with words or a mark, not by colour alone', () => {
    let s = base();
    s = step(s, { t: 'setPlace', plan: 'r1', item: 'b2', slot: 0, st: 'off' });
    s = step(s, { t: 'giveLocker', who: 'c:k', on: true, plan: 'r1', item: 'l2', slot: 0 });
    s = step(s, { t: 'giveLocker', who: 'p:2', on: true, plan: 'r1', item: 'l1', slot: 0 });
    const plan = s.roomPlans![0];
    const face = facesOf(s, plan);
    const of = (id: string, i = 0) => face(plan.items.find((x) => x.id === id)!, i)!;
    expect(of('b2', 0)).toMatchObject({ state: 'off', text: 'Χαλασμένο' });
    expect(of('b2', 1)).toMatchObject({ state: 'free', text: 'Ελεύθερο' });
    expect(of('b1', 1).label).toContain(s.people[0].last);
    expect(of('l1')).toMatchObject({ state: 'share', sub: '2 άτομα' });
    expect(of('l2')).toMatchObject({ state: 'cadre', sub: 'στέλεχος', mark: true });
    expect(of('l3').state).toBe('free');
    expect(cut('ΠΑΠΑΔΟΠΟΥΛΟΣ', 60, 10)).toBe('ΠΑΠΑΔ…');
  });

  it('places the level boxes inside the piece', () => {
    const bed = base().roomPlans![0].items[0];
    const top = placeBox(bed, 0, 1);
    expect(placeBox(bed, 1, 1).y).toBeGreaterThan(top.y);
    expect(top.x).toBeGreaterThan(bed.x);
  });

  it('proposes φοριαμοί also to the people who only now get a bed', () => {
    const s = base();
    const p = proposal(s, s.roomPlans![0], { move: false, share: false });
    expect(p.beds.map((g) => g.who)).toEqual(['p:3', 'p:5']);
    expect(p.lockers.map((g) => g.who)).toEqual(['p:2', 'p:3']);
    expect(p.rows.map((r) => r.who)).toEqual(['p:3', 'p:5', 'p:2']);
    expect(p.left.map((x) => x.who)).toEqual(['p:5']);
    const shared = proposal(s, s.roomPlans![0], { move: false, share: true });
    expect(shared.lockers.map((g) => g.who)).toContain('p:5');
  });

  it('with «σε άλλον θάλαμο» sends only the people of this room away', () => {
    // θάλαμος 1 has two beds for three, θάλαμος 2 has two beds and one man of its own with no bed
    const s = world([1, 1, 1, 2], { roomPlans: [roomPlan('r1', 1, 1, 0), roomPlan('r2', 2, 1, 0)] });
    expect(proposal(s, s.roomPlans![0], { move: false, share: false }).left.map((x) => x.who)).toContain('p:3');
    const moved = proposal(s, s.roomPlans![0], { move: true, share: false });
    expect(moved.beds.map((g) => g.who)).toEqual(['p:1', 'p:2', 'p:3']);
    expect(moved.rows.find((r) => r.who === 'p:3')?.moves).toBe('→ Θάλαμος 2');
  });

  it('counts the cards and finds a man', () => {
    const s = base();
    const o = overview(s);
    expect(o.cards.find((c) => c.room === 1)!.count).toMatchObject({ taken: 2, beds: 4, noBed: 1 });
    expect(o.cards.find((c) => c.room === 3)!.people).toBe(1);
    expect(noBedRows(s, '').map((r) => [r.who, r.go])).toEqual([
      ['p:3', 1],
      ['p:5', 1], // p:4 is in a θάλαμος that nobody drew
    ]);
    expect(findWho(s, s.people[0].last)[0]).toMatchObject({ room: 1 });
  });

  it('folds who is left into one line for each reason', () => {
    const left = (why: string, n: number) =>
      Array.from({ length: n }, (_, i) => ({ who: `p:${i}` as WhoRef, name: `Α${i}`, why }));
    expect(leftLines([...left('Ο Θάλαμος 4 δεν έχει κάτοψη', 14), ...left('Δεν υπάρχει ελεύθερο κρεβάτι', 7)])).toEqual(
      ['Ο Θάλαμος 4 δεν έχει κάτοψη: 14 άτομα', 'Δεν υπάρχει ελεύθερο κρεβάτι: Α0, Α1, Α2, Α3, Α4 και 2 ακόμα'],
    );
    expect(leftLines([])).toEqual([]);
  });

  it('a φοριαμός offers first the men of its θάλαμος', () => {
    const s = base();
    const none = lockGroups(s, [], s.roomPlans![0])[0].rows.map((r) => r.who);
    expect(none).toEqual(['p:2', 'p:3', 'p:5', 'p:4']);
  });

  it('says who loses a bed when the drawing changes', () => {
    const s = base();
    const plan = s.roomPlans![0];
    expect(lostBeds(s, plan)).toEqual([]);
    expect(lostBeds(s, { ...plan, items: plan.items.filter((i) => i.id !== 'b1') })).toEqual(['p:1', 'p:2']);
    const names = ['α', 'β', 'γ', 'δ', 'ε', 'ζ', 'η'];
    expect(lostText(names)).toContain('7 άτομα μένουν χωρίς κρεβάτι: α, β, γ, δ');
    expect(lostText(names)).toContain('και 2 ακόμα.');
    expect(lostText([])).toBe('');
  });

  it('fills the sample drawings of the browser mode', () => {
    const s = world(Array(20).fill(1));
    const plans = withMockPeople(mockRoomPlans(s), s);
    const who = plans[0].items.flatMap((i) => i.slots ?? []).flatMap((x) => x.who ?? []) as WhoRef[];
    expect(new Set(who).size).toBeGreaterThan(5);
    expect(plans[0].items.flatMap((i) => i.slots ?? []).some((x) => (x.who?.length ?? 0) > 1)).toBe(true);
  });
});

describe('beds', () => {
  it('gives a free bed to a man found by the search', async () => {
    room();
    await click(place('b2', 1));
    expect(side()).toContain('Βάλε άτομο');
    await setValue(q<HTMLInputElement>('.rooms__search')!, page.state.people[2].last);
    await click(row('p:3'));
    expect(page.commands).toEqual([{ t: 'giveBed', who: 'p:3', plan: 'r1', item: 'b2', slot: 1 }]);
    expect(on('b2', 1)).toEqual(['p:3']);
    expect(q('.rooms__side-sub')!.textContent).toBe('Κρεβάτι 2 κάτω');
  });

  it('swaps two men after the question, and «Άκυρο» changes nothing', async () => {
    room();
    await click(place('b1', 1));
    await press('Βάλε άλλον εδώ…');
    await click(row('p:2'));
    expect(page.commands).toEqual([]);
    await press('Άκυρο');
    expect(page.commands).toEqual([]);
    await press('Βάλε άλλον εδώ…');
    await click(row('p:2'));
    await press('Αλλαγή μεταξύ τους');
    expect(page.commands).toMatchObject([{ t: 'giveBed', who: 'p:2', mode: 'swap' }]);
    expect([on('b1', 1), on('b1', 0)]).toEqual([['p:2'], ['p:1']]);
  });

  it('puts a man out of his bed', async () => {
    room();
    await click(place('b1', 1));
    await press('Βάλε άλλον εδώ…');
    await click(row('p:3'));
    await click(q('.rooms__answer button'));
    expect(page.commands).toMatchObject([{ t: 'giveBed', who: 'p:3', mode: 'out' }]);
    expect(on('b1', 1)).toEqual(['p:3']);
  });

  it('empties a bed and opens the card', async () => {
    room();
    await click(place('b1', 1));
    await press('Καρτέλα');
    expect(page.opened).toEqual(['p:1']);
    await press('Άδειασε το κρεβάτι');
    expect(page.commands).toEqual([{ t: 'leaveBed', who: 'p:1' }]);
    expect(on('b1', 1)).toEqual([]);
  });

  it('keeps, breaks and frees a bed', async () => {
    room();
    await click(place('b2', 0));
    await press('Κράτα το για…');
    await setValue(q<HTMLInputElement>('[aria-label="Για ποιον"]')!, 'ΝΕΟΥΣ');
    await press('Κράτα');
    expect(slot(page.state, 'r1', 'b2', 0)).toMatchObject({ st: 'hold', txt: 'ΝΕΟΥΣ' });
    expect(place('b2', 0).getAttribute('aria-label')).toContain('ΝΕΟΥΣ');
    await press('Χαλασμένο');
    expect(slot(page.state, 'r1', 'b2', 0).st).toBe('off');
    expect(q('.rooms__search')).toBeNull();
    await press('Ξανά ελεύθερο');
    expect(slot(page.state, 'r1', 'b2', 0).st).toBeUndefined();
  });

  it('in «Άλλο κρεβάτι…» a press on a free bed gives it; Esc leaves', async () => {
    room();
    await click(place('b1', 1));
    await press('Άλλο κρεβάτι…');
    expect(all('.rp__bed.is-lit')).toHaveLength(2);
    await key('Escape');
    expect(all('.rp__bed.is-lit')).toHaveLength(0);
    await press('Άλλο κρεβάτι…');
    await click(place('b2', 0));
    expect(page.commands).toMatchObject([{ t: 'giveBed', who: 'p:1', item: 'b2', slot: 0 }]);
  });

  it('opens another θάλαμο in the same mode', async () => {
    room();
    await click(place('b1', 1));
    await press('Άλλο κρεβάτι…');
    await click(q('[aria-label="Σε άλλον θάλαμο"]'));
    await click(all('[role="option"]').find((o) => o.textContent!.includes('Θάλαμος 2')));
    expect(page.params).toMatchObject({ rmId: 2 });
    expect(page.params.rmWho).toBeUndefined();
    await click(place('b1', 1));
    expect(page.commands).toMatchObject([{ t: 'giveBed', who: 'p:1', plan: 'r2' }]);
  });

  it('frames the bed and the φοριαμός of the chosen man', async () => {
    room();
    await click(place('b1', 1));
    expect(all('.rp-over__frame')).toHaveLength(2);
    expect(all('.rp-over__line')).toHaveLength(1);
  });
});

describe('φοριαμοί', () => {
  it('gives several to one man in «Φοριαμοί…» and takes one back', async () => {
    room();
    await click(place('b1', 1));
    await press('Φοριαμοί…');
    await click(place('l2'));
    await click(place('l3'));
    expect([on('l2'), on('l3')]).toEqual([['p:1'], ['p:1']]);
    await click(place('l2'));
    expect(on('l2')).toEqual([]);
    await press('Τέλος');
    expect(q('.rooms__side-sub')!.textContent).toContain('Φοριαμοί Φ1, Φ3');
  });

  it('shares one, takes a στέλεχος and removes him with «×»', async () => {
    room();
    await click(place('l1'));
    await click(row('p:3'));
    expect(on('l1')).toEqual(['p:1', 'p:3']);
    await click(row('c:k'));
    expect(on('l1')).toEqual(['p:1', 'p:3', 'c:k']);
    expect(q('.rp__mark')).toBeTruthy();
    await click(q('.rooms__holder--cadre .rooms__x'));
    expect(on('l1')).toEqual(['p:1', 'p:3']);
    expect(page.commands.at(-1)).toMatchObject({ t: 'giveLocker', who: 'c:k', on: false });
  });
});

describe('spread', () => {
  it('shows the proposal and applies it with one command', async () => {
    room();
    await press('Μοίρασε όσους λείπουν');
    expect(text('.rooms__table tbody tr')).toHaveLength(3);
    expect(page.commands).toEqual([]);
    await press("Βάλ' τους (3)");
    expect(page.commands.map((c) => c.t)).toEqual(['spreadPlaces']);
    expect(on('b2', 1)).toEqual(['p:3']);
  });
});

describe('the overview', () => {
  it('filters the cards by a number, pressed on and off', async () => {
    open(base());
    const chip = () => all('.rooms__num--press').find((b) => b.textContent!.includes('χωρίς κρεβάτι'))!;
    const before = all('.roomcard').length;
    await click(chip());
    expect(chip().getAttribute('aria-pressed')).toBe('true');
    expect(all('.roomcard').length).toBeLessThan(before);
    await click(chip());
    expect(all('.roomcard')).toHaveLength(before);
  });

  it('lights the card of a man and opens it with him chosen on Enter', async () => {
    open(base());
    const find = q<HTMLInputElement>('input[aria-label="Βρες άτομο"]')!;
    await setValue(find, page.state.people[0].asm || page.state.people[0].last);
    expect(all('.roomcard.is-found').length).toBeGreaterThan(0);
    find.focus();
    await key('Enter');
    expect(page.params.rmId).toBe(1);
    expect(q('.rooms__man')).toBeTruthy();
  });

  it('«Βρες κρεβάτι» opens a drawing in the mode of a bed', async () => {
    open(base(), { rmTab: 'nobed' });
    expect(all('.rooms__table tbody tr')).toHaveLength(2);
    await press('Βρες κρεβάτι');
    expect(page.params.rmId).toBe(1);
    await click(place('b2', 1));
    expect(page.commands).toMatchObject([{ t: 'giveBed', who: 'p:3' }]);
  });
});

describe('drag', () => {
  it('from the list to a bed, and from a name to a taken bed', async () => {
    room();
    await drag(row('p:3')!, place('b2', 1));
    expect(page.commands).toMatchObject([{ t: 'giveBed', who: 'p:3', item: 'b2', slot: 1 }]);
    await drag(place('b2', 1), place('b1', 1));
    expect(page.commands).toHaveLength(1);
    expect(side()).toContain('Αλλαγή μεταξύ τους');
  });

  it('adds a φοριαμός, refuses a broken place, and a press without movement stays a press', async () => {
    room();
    await drag(place('b1', 1), place('l2'));
    expect([on('l1'), on('l2')]).toEqual([['p:1'], ['p:1']]);
    await click(place('b2', 0));
    await press('Χαλασμένο');
    await drag(place('b1', 1), place('b2', 0));
    expect(page.commands).toHaveLength(2);
    await drag(place('b1', 1), place('b1', 1));
    expect(page.commands).toHaveLength(2);
  });
});

describe('read only', () => {
  // an office two steps down: the office right below takes orders (test/rooms-orders.test.ts)
  it('no button and no drag changes anything', async () => {
    open(base(), { rmId: 1 }, { office: { id: 'x' } as never, below: true });
    await click(place('b1', 1));
    expect(buttons('Άλλο κρεβάτι…')).toHaveLength(0);
    expect(buttons('Μοίρασε όσους λείπουν')).toHaveLength(0);
    await click(place('b2', 0));
    expect(q('.rooms__search')).toBeNull();
    await click(place('l1'));
    expect(q('.rooms__x')).toBeNull();
    await drag(place('b1', 1), place('b2', 0));
    expect(page.commands).toEqual([]);
  });
});

describe('the drawing mode', () => {
  it('asks once before a save that leaves people with no bed', async () => {
    open(base(), { rmId: 1, rmDraw: '1' });
    await press('Έτοιμη διάταξη…');
    await press("Βάλ' την");
    await press('Αποθήκευση');
    expect(page.commands).toEqual([]);
    expect(document.body.textContent).toContain('2 άτομα μένουν χωρίς κρεβάτι');
    await click(buttons('Αποθήκευση').at(-1));
    expect(page.commands.map((c) => c.t)).toEqual(['saveRoomPlan']);
  });
});
