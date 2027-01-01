// @vitest-environment jsdom
// «Θάλαμοι» in the view of ONE office below: giving a place is there (it becomes an order), drawing is not; and what the
// office below says when an order about a bed comes too late.
//
// Covering for: src/renderer/pages/rooms/, core/commands/handlers/orders.ts with the commands of the places.
import { afterEach, describe, expect, it } from 'vitest';
import type { Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import type { Order } from '../src/core/org/orders';
import type { ChildOffice } from '../src/core/org';
import { buttons, click, close, open, page, place } from './support/rooms-page';
import { cadre, roomPlan, slot, step, whoOn, world } from './support/room-world';

afterEach(close);

const child = { office: { id: 'a', level: 'company', name: '1ος Λόχος' } as ChildOffice };
const base = (): AppState => {
  const s = world([1, 1, 1], { roomPlans: [roomPlan('r1', 1, 2, 3)], cadreList: [cadre('k')] });
  return step(s, { t: 'giveBed', who: 'p:1', plan: 'r1', item: 'b1', slot: 1 });
};
const DRAW = ['Σχεδίαση', 'Σχεδίασέ τον', '+ Νέος θάλαμος στελεχών'];

describe('the view of one office below', () => {
  it('has the buttons of the places and none of the drawing', () => {
    open(base(), {}, child);
    expect(buttons('Μοίρασε όσους λείπουν')).toHaveLength(1);
    for (const label of DRAW) expect(buttons(label), label).toHaveLength(0);
    close();
    open(base(), { rmTab: 'nobed' }, child);
    expect(buttons('Βρες κρεβάτι').length).toBeGreaterThan(0);
  });

  it('an office two steps down and a total stay read only', () => {
    open(base(), {}, { ...child, below: true });
    expect(buttons('Μοίρασε όσους λείπουν')).toHaveLength(0);
    close();
    open(base(), { rmId: 1 }, { ...child, below: true });
    expect(buttons('Μοίρασε όσους λείπουν')).toHaveLength(0);
  });

  it('a bed for a chosen man goes out as one command; «Άκυρο» leaves the page as it was', async () => {
    open(base(), { rmId: 1, rmWho: 'p:2' }, child);
    expect(buttons('Σχεδίαση')).toHaveLength(0);
    page.cancel = true;
    const before = document.body.textContent;
    await click(place('b2', 0));
    expect(page.commands.map((c) => c.t)).toEqual(['giveBed']);
    expect(document.body.textContent).toBe(before);
    page.cancel = false;
    await click(place('b2', 0));
    expect(page.commands.map((c) => c.t)).toEqual(['giveBed', 'giveBed']);
    expect(document.body.textContent).not.toContain('Πάτα ένα κρεβάτι');
    expect(document.body.textContent).toContain('Άλλο κρεβάτι…');
  });
});

describe('an order about a bed that comes too late', () => {
  let n = 0;
  const order = (cmd: Command): Order => ({
    id: 'o' + ++n,
    at: '2027-01-01T09:0' + n,
    to: 'a',
    toName: '1ος Λόχος',
    cmd,
    text: 'Κρεβάτι',
  });
  const bed = (who: 'p:2' | 'p:3', item: string, at = 0): Command => ({
    t: 'giveBed',
    who,
    plan: 'r1',
    item,
    slot: at,
  });
  const take = (s: AppState, orders: Order[]) => step(s, { t: 'takeOrders', from: 'u', fromName: 'Μονάδα', orders });

  it('says why for each and does the others', () => {
    let s = base();
    // taken since: p:3 sleeps where the unit wanted p:2
    s = step(s, bed('p:3', 'b2'));
    const gone = { ...s, people: s.people.map((p) => (p.id === 2 ? { ...p, active: false } : p)) };
    const taken = take(s, [order(bed('p:2', 'b2')), order(bed('p:2', 'b9')), order(bed('p:2', 'b2', 1))]);
    expect(taken.ordersIn!.map((d) => [d.ok, d.why])).toEqual([
      [false, expect.stringMatching(/^Στη θέση .+ είναι: .*[^.]\.$/)],
      [false, 'Η θέση δεν υπάρχει.'],
      [true, undefined],
    ]);
    expect(whoOn(taken, 'r1', 'b2', 1)).toEqual(['p:2']);
    expect(slot(taken, 'r1', 'b2', 0).who).toEqual(['p:3']);
    const left = take(gone, [order(bed('p:2', 'b1'))]);
    expect(left.ordersIn![0]).toMatchObject({ ok: false, why: 'Δεν βρέθηκε το άτομο στη δύναμη.' });
    const dropped = take({ ...s, roomPlans: [] }, [order(bed('p:2', 'b1'))]);
    expect(dropped.ordersIn![0]).toMatchObject({ ok: false, why: 'Η θέση δεν υπάρχει.' });
  });
});
