// @vitest-environment jsdom
// The θάλαμοι of στελέχη on the screen, with real clicks.
import { afterEach, describe, expect, it } from 'vitest';
import { setupHide } from '../src/renderer/shared/lib/functions';
import { all, buttons, click, close, open, page, place, press, q, row, setValue, text } from './support/rooms-page';
import { cadre, roomPlan, step, whoOn, world } from './support/room-world';

afterEach(close);

const base = () => {
  const s = world([1, 1], {
    roomPlans: [roomPlan('r1', 1, 2, 3), roomPlan('c1', null, 2, 2)],
    cadreList: [cadre('k', { livesIn: true }), cadre('o')],
  });
  return { ...s, settings: { ...s.settings, rooms: { ...s.settings.rooms!, n: 1 } } };
};
const cards = () => all('.roomcard__head').map((h) => h.firstChild!.textContent);
const side = () => q('.rooms__side')!.textContent!;

describe('the overview', () => {
  it('has the switch and the band, and cuts the cards and the numbers', async () => {
    open(base());
    expect(q('.rooms__band')!.textContent).toBe('Στελέχη');
    expect(cards()).toEqual(['Θάλαμος 1', 'Στελεχών']);
    await press('Στελέχη');
    expect(page.params.rmK).toBe('c');
    expect(cards()).toEqual(['Στελεχών']);
    expect(q('.rooms__band')).toBeNull();
    await press('Στρατιώτες');
    expect(cards()).toEqual(['Θάλαμος 1']);
    expect(q('.rooms__add')).toBeNull();
  });

  it('shows one side with no switch when a function is closed', () => {
    const s = base();
    open({ ...s, settings: { ...s.settings, hide: setupHide('cadre') } }, { rmK: 's' });
    expect(cards()).toEqual(['Στελεχών']);
    expect(q('[aria-label="Ποιοι θάλαμοι"]')).toBeNull();
  });

  it('makes a new θάλαμος with the next name and opens the drawing', async () => {
    open(base());
    await click(q('.rooms__add'));
    const name = q<HTMLInputElement>('[aria-label="Όνομα θαλάμου"]')!;
    expect(name.value).toBe('Στελέχη Α');
    await setValue(name, 'Στελεχών');
    expect((buttons('Σχεδίασέ τον').at(-1) as HTMLButtonElement).disabled).toBe(true);
    await setValue(name, 'Αξιωματικοί');
    await click(buttons('Σχεδίασέ τον').at(-1));
    const made = page.state.roomPlans!.at(-1)!;
    expect([made.kind, made.name]).toEqual(['c', 'Αξιωματικοί']);
    expect(page.params).toMatchObject({ rmId: made.id, rmDraw: '1' });
    expect(q('.ui-dialog')!.textContent).toContain('Έτοιμη διάταξη');
  });

  it('read only: no new θάλαμος', () => {
    open(base(), {}, { office: 'x' } as never);
    expect(q('.rooms__add')).toBeNull();
  });
});

describe('one θάλαμος of στελέχη', () => {
  it('lists the men who live out, folded, and «Μένει εδώ» moves them in', async () => {
    open(base(), { rmId: 'c1' });
    expect(side()).toContain('Στελέχη χωρίς κρεβάτι');
    expect(q('.rooms__outside summary')!.textContent).toBe('Μένουν έξω 1');
    expect((q('.rooms__outside') as HTMLDetailsElement).open).toBe(false);
    await press('Μένει εδώ');
    expect(page.state.cadreList[1].livesIn).toBe(true);
    expect(q('.rooms__outside')).toBeNull();
  });

  it('a press on a free bed offers στελέχη only, and one from outside gets it and lives in', async () => {
    open(base(), { rmId: 'c1' });
    await click(place('b1', 0));
    expect(text('.rooms__group')).toEqual(['Χωρίς κρεβάτι', 'Μένουν έξω']);
    await click(row('c:o'));
    expect(whoOn(page.state, 'c1', 'b1', 0)).toEqual(['c:o']);
    expect(page.state.cadreList[1].livesIn).toBe(true);
  });

  it('a man with a door in a soldiers room has a line that opens it', async () => {
    const s = step(base(), { t: 'giveLocker', who: 'c:k', on: true, plan: 'r1', item: 'l1', slot: 0 });
    open(s, { rmId: 'c1', rmSel: 'c:k' });
    const line = q('.rooms__away')!;
    expect(line.textContent).toBe('Φ1 · Θάλαμος 1');
    await click(line);
    expect(page.params.rmId).toBe(1);
    expect(q('.rooms__side-title')!.textContent).toContain('ΝΙΚΟΥK');
  });

  it('changes the name in the drawing mode', async () => {
    open(base(), { rmId: 'c1', rmDraw: '1' });
    await setValue(q<HTMLInputElement>('[aria-label="Όνομα θαλάμου"]')!, ' Λοχίες ');
    await press('Αποθήκευση');
    expect(page.state.roomPlans![1]).toMatchObject({ id: 'c1', name: 'Λοχίες' });
  });

  it('deletes the room', async () => {
    open(base(), { rmId: 'c1' });
    await click(all('button').find((b) => b.textContent?.includes('▾') || b.getAttribute('aria-haspopup')));
    await press('Σβήσε την κάτοψη…');
    expect(q('.ui-dialog')!.textContent).toContain('Σβήνεται ο θάλαμος «Στελεχών»');
    await press('Σβήσε την κάτοψη');
    expect(page.state.roomPlans!.map((p) => p.id)).toEqual(['r1']);
    expect(page.params.rmId).toBeUndefined();
  });

  it('opens an old link with a room number', () => {
    open(base(), { rmId: 1 });
    expect(q('h1')!.textContent).toBe('Θάλαμος 1');
  });
});
