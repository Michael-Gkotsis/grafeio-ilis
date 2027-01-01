import { describe, expect, it } from 'vitest';
import { commonFields, commonValue, fieldKey, sameField } from '../src/core/people/ownCommon';
import { readOwnFields } from '../src/core/people/ownFields';
import type { OwnField } from '../src/core/model/ownField';
import { mergeStates, remapPid, type JoinOffice } from '../src/core/org';
import { endsOf } from '../src/core/ends/ends';
import { joinedEnds } from '../src/core/ends/officeEnds';
import type { AppState } from '../src/core/model/state';
import { ownFilterHas, ownFilterKey, ownMatch } from '../src/core/people/ownFilter';
import { searchPeople } from '../src/renderer/entities/person';
import { world } from './support/joined-world';

const f = (id: string, name: string, more: Partial<OwnField> = {}): OwnField => ({
  id,
  desk: 'main',
  name,
  kind: 'text',
  who: 'p',
  vals: {},
  ...more,
});

describe('fieldKey / sameField', () => {
  it('a field is found by its key, else by name and type when it has no `up`', () => {
    const unit = f('fU', 'Δίπλωμα');
    expect(fieldKey(unit)).toBe('fU');
    expect(fieldKey(f('fa', 'x', { up: 'fU' }))).toBe('fU');
    const linked = f('fa', 'Άλλο όνομα', { up: 'fU' });
    const named = f('fb', 'ΔΙΠΛΩΜΑ');
    expect(sameField([named, linked], unit)).toBe(linked);
    expect(sameField([named], unit)).toBe(named);
    expect(sameField([f('fc', 'Δίπλωμα', { hidden: true })], unit)).toBeUndefined();
    expect(sameField([f('fc', 'Δίπλωμα', { kind: 'date' })], unit)).toBeUndefined();
    expect(sameField([f('fc', 'Δίπλωμα', { up: 'fZ' })], unit)).toBeUndefined();
  });

  it('the reader keeps `up`', () => {
    const [read] = readOwnFields([f('fa', 'x', { up: 'fU' })]);
    expect(read.up).toBe('fU');
    expect('up' in readOwnFields([f('fa', 'x')])[0]).toBe(false);
  });
});

describe('commonFields', () => {
  it('takes the own field and a field of 2 or more offices, not a field of one office', () => {
    const got = commonFields([f('fo', 'Δικό μας')], [[f('a1', 'Αίμα'), f('a2', 'Μόνο ενός')], [f('b1', 'ΑΙΜΑ')]]);
    expect(got.map((c) => [c.field.id, c.field.name, !!c.field.common])).toEqual([
      ['fo', 'Δικό μας', false],
      ['a1', 'Αίμα', true],
    ]);
    expect(got[1].from.map((x) => x?.id)).toEqual(['a1', 'b1']);
    expect(got[0].from).toEqual([undefined, undefined]);
  });

  it('an own field that an office has too keeps the own id and is common', () => {
    const [c] = commonFields([f('fo', 'Δίπλωμα')], [[f('a1', 'Νέο όνομα', { up: 'fo' })]]);
    expect(c.field).toMatchObject({ id: 'fo', name: 'Δίπλωμα', common: true });
    expect(c.from[0]?.id).toBe('a1');
  });

  it('two offices with the same `up` get that key as id, and `who` is the union', () => {
    const [c] = commonFields([], [[f('a1', 'Α', { up: 'fU' })], [f('b1', 'Β', { up: 'fU', who: 'c' })]]);
    expect(c.field).toMatchObject({ id: 'fU', name: 'Α', who: 'pc' });
  });

  it('a linked and an unlinked field of the same name are one, in any order', () => {
    const linked = f('a1', 'Α', { up: 'fU' });
    const free = f('b1', 'Α');
    expect(commonFields([], [[linked], [free]])).toHaveLength(1);
    expect(commonFields([], [[free], [linked]])).toHaveLength(1);
  });

  it('joins the choices, the first office first, and follows a renamed choice', () => {
    const a = f('a1', 'Άδεια', { kind: 'list', items: ['Β', 'Γ'], was: { ΠΑΛΙΟ: 'Β' } });
    const b = f('b1', 'Άδεια', { kind: 'list', items: ['γ', 'Δ', 'Παλιό'] });
    const [c] = commonFields([], [[a], [b]]);
    expect(c.field.items).toEqual(['Β', 'Γ', 'Δ']);
    expect(commonValue(c.field, b, 'γ')).toBe('Γ');
    expect(commonValue(c.field, b, 'Παλιό')).toBe('Β');
    expect(commonValue(c.field, b, '')).toBe('');
  });

  it('same key with two types: one field when the values read as one, else the second is left out', () => {
    const text = f('fo', 'Ύψος');
    const num = f('a1', 'Ύψος', { up: 'fo', as: 'num', vals: { 'p:1': '1,75' } });
    expect(commonFields([text], [[num]])[0].from[0]).toBe(num);
    const asNum = f('fo', 'Ύψος', { as: 'num' });
    const good = f('a1', 'Ύψος', { up: 'fo', vals: { 'p:1': '1.75', 'p:2': '2' } });
    const [c] = commonFields([asNum], [[good]]);
    expect(c.from[0]).toBe(good);
    expect(commonValue(c.field, good, '1.75')).toBe('1,75');
    const bad = f('a1', 'Ύψος', { up: 'fo', vals: { 'p:1': 'ψηλός' } });
    expect(commonFields([asNum], [[bad]])[0].from[0]).toBeUndefined();
    // two offices only, unreadable: no common field
    expect(commonFields([], [[{ ...asNum, up: 'fU' }], [{ ...bad, up: 'fU' }]])).toEqual([]);
  });

  it('with no field anywhere there is nothing', () => {
    expect(commonFields(undefined, [[], undefined])).toEqual([]);
  });
});

/** The offices of a seeded world, with the fields given by their place (0 = the own office). */
function offices(fields: Record<number, OwnField[]>): JoinOffice[] {
  return world(3).all.map((o, i) => ({ ...o, state: { ...o.state, ownFields: fields[i] } }));
}
const join = (list: JoinOffice[]) => mergeStates(list, list[0].state.settings);

describe('the joined state', () => {
  it('without any own field is the same to the byte', () => {
    const plain = JSON.stringify(join(offices({})));
    expect(plain).not.toContain('ownFields');
    const hidden = f('a1', 'Αίμα', { hidden: true, vals: { 'p:1': 'Α' } });
    expect(JSON.stringify(join(offices({ 0: [], 1: [hidden], 2: [hidden] })))).toBe(plain);
    // a field of one office below only is not a field of the total
    expect(join(offices({ 1: [f('a1', 'Αίμα', { vals: { 'p:1': 'Α' } })] })).ownFields).toBeUndefined();
  });

  it('has each common field once, with the values under the joined numbers and ids', () => {
    const own = f('fo', 'Αίμα', { who: 'pc', vals: { 'p:1': 'Α', 'c:k0': 'Β' } });
    const a = f('a1', 'ΑΙΜΑ', { who: 'pc', vals: { 'p:1': 'Γ', 'c:k1': 'Δ' } });
    const b = f('b1', 'Άλλο', { up: 'fo', vals: { 'p:2': 'Ε' } });
    const list = offices({ 0: [own], 1: [a], 2: [b] });
    const joined = join(list);
    const slot = (i: number) => list[i].slot as number;
    expect(joined.ownFields).toHaveLength(1);
    expect(joined.ownFields![0]).toMatchObject({ id: 'fo', name: 'Αίμα', common: true });
    expect(joined.ownFields![0].vals).toEqual({
      'p:1': 'Α',
      'c:k0': 'Β',
      ['p:' + remapPid(slot(1), 1)]: 'Γ',
      'c:c1:k1': 'Δ',
      ['p:' + remapPid(slot(2), 2)]: 'Ε',
    });
    expect(own.vals).toEqual({ 'p:1': 'Α', 'c:k0': 'Β' }); // the inputs are not changed
  });

  it('knows the own fields also when the own office is not joined', () => {
    const list = offices({ 1: [f('a1', 'Αίμα', { vals: { 'p:1': 'Α' } })] }).slice(1);
    const joined = mergeStates(list, list[0].state.settings, { ownFields: [f('fo', 'Αίμα')] });
    expect(joined.ownFields!.map((x) => [x.id, x.vals])).toEqual([
      ['fo', { ['p:' + remapPid(list[0].slot!, 1)]: 'Α' }],
    ]);
  });
});

describe('what reads the joined state', () => {
  const licence = (id: string, day: string, warn: number) =>
    f(id, 'Άδεια οδήγησης', { kind: 'date', warn, vals: { 'p:1': day } });

  it('finds and filters a man of an office below by a common field', () => {
    const list = offices({ 1: [f('a1', 'Επάγγελμα')], 2: [f('b1', 'Επάγγελμα', { vals: { 'p:1': 'Ξυλουργός' } })] });
    const joined = join(list);
    const pid = remapPid(list[2].slot!, 1);
    const found = searchPeople(joined.people, 'ξυλουργος', joined.settings, joined.ownFields);
    expect(found.map((p) => p.id)).toEqual([pid]);
    expect(ownMatch(joined.ownFields, ownFilterKey('a1', 'has'), 'p:' + pid)).toBe(true);
    expect(ownFilterHas(joined.ownFields, ownFilterKey('a1', 'has'), 'p')).toBe(true);
    expect(ownFilterHas(joined.ownFields, ownFilterKey('zz', 'has'), 'p')).toBe(false);
  });

  it('«Λήξεις» of a total reads each office by its own fields and days of warning', () => {
    const today = '2026-12-10';
    const list = offices({ 1: [licence('a1', '2027-01-05', 40)], 2: [licence('b1', '2027-01-05', 3)] });
    const ownRows = (s: AppState) => endsOf(s, today, 60).filter((r) => r.kind === 'own');
    const alone = list.flatMap((o) => ownRows(o.state).map((r) => [o.office.id, r.day, r.what]));
    const total = joinedEnds(join(list), today, 60).filter((r) => r.kind === 'own');
    expect(total.map((r) => [r.office!.id, r.day, r.what])).toEqual(alone);
    expect(total).toHaveLength(alone.length);
    expect(alone.length).toBeGreaterThan(0);
  });
});
