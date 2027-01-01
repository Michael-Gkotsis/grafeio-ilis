// Values of own fields travel with a soldier who moves to another office (stage 5a).
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { OwnField } from '../src/core/model/ownField';
import { carriedValues, planCarry } from '../src/core/people/ownTake';
import { cardOf } from '../src/core/people/officeCard';
import { moveCommands, type MovePlan } from '../src/renderer/features/office-move';
import { carryWords } from '../src/renderer/features/office-move/model/useCarryLine';
import { fakeState } from './fixtures';

const D = '2026-12-16';
const ctx = { today: D, newId: () => 'n1' };
const field = (id: string, name: string, x: Partial<OwnField> = {}): OwnField => ({
  id,
  desk: 'main',
  name,
  kind: 'text',
  who: 'p',
  vals: {},
  ...x,
});
const a = fakeState(3);
const man = { ...a.people[0], asm: 'ΑΣ-1' };
const key = 'p:' + man.id;
const fromFields = [
  field('a1', 'Δίπλωμα', { kind: 'list', items: ['Β', 'Γ'], vals: { [key]: 'Γ' } }),
  field('a2', 'Τηλέφωνο θείου', { as: 'phone', vals: { [key]: '6912345678' } }),
  field('a3', 'Μόνο εδώ', { vals: { [key]: 'x' } }),
  field('a4', 'Κρυφό', { hidden: true, vals: { [key]: 'y' } }),
];
const toFields = [
  field('b1', 'ΔΙΠΛΩΜΑ', { kind: 'list', items: ['Β'] }),
  field('b2', 'Θείος', { up: 'a2', as: 'phone' }),
];
const plan: MovePlan = { kind: 'transfer', from: { id: 'A', name: '1ος' }, to: { id: 'B', name: '2ος' }, on: D };
const order = (fields?: OwnField[]) =>
  moveCommands(man, { ...plan, fields }).arrive as Extract<Command, { t: 'arriveFrom' }>;
const b = (ownFields?: OwnField[]) => ({ ...fakeState(2), people: [], ...(ownFields && { ownFields }) });

describe('the command', () => {
  it('carries visible values beside the card, and without fields is the same as before', () => {
    const c = order(fromFields);
    expect(c.own?.map((o) => o.name)).toEqual(['Δίπλωμα', 'Τηλέφωνο θείου', 'Μόνο εδώ']);
    expect(c.person).toEqual(cardOf(man));
    expect(JSON.stringify(order())).toBe(JSON.stringify(order([field('z', 'Άδειο')])));
    expect('own' in order()).toBe(false);
  });
  it('values that would not fit in the order do not go and are named', () => {
    const big = Array.from({ length: 30 }, (_, i) =>
      field('l' + i, 'Π' + i, { as: 'many', kind: 'text', vals: { [key]: 'ψ'.repeat(3000) } }),
    );
    const r = carriedValues(big, man.id);
    expect(r.own.length + r.over.length).toBe(30);
    expect(JSON.stringify(r.own).length).toBeLessThan(41_000);
    expect(r.over.length).toBeGreaterThan(0);
  });
});

describe('arriveFrom with values', () => {
  it('writes them on the new man, adds a missing choice, makes no field and names what it lacks', () => {
    const r = apply(b(toFields), order(fromFields), ctx);
    const id = 'p:' + r.state.people[0].id;
    expect(r.state.ownFields).toHaveLength(2);
    expect(r.state.ownFields![0]).toMatchObject({ items: ['Β', 'Γ'], vals: { [id]: 'Γ' } });
    expect(r.state.ownFields![1].vals).toEqual({ [id]: '6912345678' });
    expect(r.text).toContain('Δεν υπάρχουν εδώ: «Μόνο εδώ»');
  });
  it('a list that takes no new choices: the man arrives, the value is named', () => {
    const r = apply(b([{ ...toFields[0], grow: false }]), order(fromFields), ctx);
    expect(r.state.people).toHaveLength(1);
    expect(r.state.ownFields![0].vals).toEqual({});
    expect(r.text).toContain('Δεν ταιριάζει η τιμή: «Δίπλωμα»');
  });
  it('a man back in the strength: the values that came win, on his old number', () => {
    const old = { ...man, id: 77, active: false, outOn: '2026-11-01' };
    const own = [{ ...toFields[0], vals: { 'p:77': 'Β' } }];
    const r = apply({ ...b(own), people: [old] }, order(fromFields), ctx);
    expect(r.state.ownFields![0].vals).toEqual({ 'p:77': 'Γ' });
  });
  it('an older command without values, and an office with no fields: no own fields appear', () => {
    const r = apply(b(), order(), ctx);
    expect(r.state.ownFields).toBeUndefined();
    const with5 = apply(b(), order(fromFields), ctx);
    expect(with5.state.ownFields).toBeUndefined();
    expect(with5.state.people).toEqual(r.state.people);
  });
  it('a wrong value never throws', () => {
    const p = planCarry(
      [field('n', 'Ν', { as: 'num' })],
      [{ key: 'x', name: 'Ν', kind: 'text', as: 'num', val: 'abc' }],
    );
    expect(p).toMatchObject({ go: [], bad: ['Ν'] });
  });
  it('a field with the same name but another type is not «missing»', () => {
    const p = planCarry([field('n', 'Ν', { kind: 'date' })], [{ key: 'x', name: 'Ν', kind: 'text', val: 'abc' }]);
    expect(p).toMatchObject({ go: [], missing: [], bad: ['Ν'] });
  });
  it('the line of the dialog', () => {
    expect(carryWords(fromFields, toFields, man.id)).toBe(
      'Πάνε και τα πεδία: «Δίπλωμα», «Τηλέφωνο θείου». Δεν υπάρχουν εκεί: «Μόνο εδώ».',
    );
    expect(carryWords(undefined, toFields, man.id)).toBe('');
  });
});
