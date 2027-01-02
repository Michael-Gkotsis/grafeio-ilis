// Two desks that add a soldier before they exchange never give him the same number.
// Why: the number was «biggest + 1» on each desk, so after the exchange one man took the place of the other.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import { idBlockOf, readOrg, removeDesk, addDesk, desksOf } from '../src/core/org';
import { nextPersonId } from '../src/core/people/personDelete';
import { cardOf } from '../src/core/people/officeCard';
import { act } from './support/desk-random';
import { makeWorld, orgFor, settle, type Pc } from './support/desk-sync-world';

let n = 0;
const ctx = (pc: Pc) => ({ today: '2026-12-16', newId: () => 'z' + ++n, idBlock: idBlockOf(pc.org) });
const cmd = (pc: Pc, c: unknown): void => act(pc, (s) => apply(s, c as Command, ctx(pc)).state);

const NEW = {
  rank: 'ΣΤΡ',
  spec: 'ΠΖ',
  last: 'ΝΕΟΦΕΡΤΟΣ',
  first: 'ΑΛΦΑΣ',
  father: 'Χ',
  asm: '999',
  phone: '',
  room: 1,
  si: 'Ι1',
  post: null,
  role: null,
  essos: '',
  attached: false,
  notes: '',
};

describe('soldier numbers of desks', () => {
  it('keeps both men: one added by the people desk, one taken by an order on the main desk', async () => {
    const w = await makeWorld();
    cmd(w.d2, { t: 'addPerson', person: NEW });
    const card = cardOf({ ...w.main.store.state.people[0], asm: 'ΑΣ-7788', last: 'ΠΑΠΑΣ', first: 'ΓΕΩΡΓΙΟΣ' });
    const order = {
      id: 'o1',
      at: '2026-12-16T10:00',
      to: 'office-1',
      toName: 'Λόχος',
      text: 'x',
      cmd: { t: 'arriveFrom', person: card, on: '2026-12-16', fromName: '2ος Λόχος' },
    };
    cmd(w.main, { t: 'takeOrders', from: 'U', fromName: 'Μονάδα', orders: [order] });
    await settle(w);
    await settle(w);
    for (const pc of w.all) {
      const names = pc.store.state.people.map((p) => p.last);
      expect(names).toContain('ΝΕΟΦΕΡΤΟΣ');
      expect(names).toContain('ΠΑΠΑΣ');
    }
  });

  it('an office with no desks counts as before', () => {
    const org = readOrg(null, () => 'x');
    expect(idBlockOf(org)).toBeUndefined();
    expect(nextPersonId({ people: [{ id: 7 }, { id: 200_004 }] as never, gone: [] })).toBe(200_005);
  });

  it('each block counts only its own numbers and stays under 1 000 000', () => {
    const s = { people: [{ id: 12 }, { id: 100_003 }] as never, gone: [{ id: 100_009 }] as never };
    expect(nextPersonId(s, 0)).toBe(13);
    expect(nextPersonId(s, 1)).toBe(100_010);
    expect(nextPersonId(s, 2)).toBe(200_001);
    expect(nextPersonId(s, 9)).toBeLessThan(1_000_000);
  });

  it('a desk keeps its block when another desk goes, also from a list saved with no block', () => {
    const old = orgFor('main');
    const saved = readOrg({ ...old, desks: old.desks!.map(({ block: _b, ...d }) => d) }, () => 'x');
    const d3 = desksOf(saved).find((d) => d.id === 'd3')!.block;
    expect(d3).toBe(2);
    const less = removeDesk(saved, 'd2');
    if (!less.ok) throw new Error(less.error);
    expect(desksOf(readOrg(less.org, () => 'x')).find((d) => d.id === 'd3')!.block).toBe(d3);
    const more = addDesk(less.org, '4ο Γραφείο', [], 'd4');
    if (!more.ok) throw new Error(more.error);
    expect(more.desk.block).not.toBe(d3);
  });
});
