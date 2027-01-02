// Own fields go down with «Κοινές ρυθμίσεις» (stage 5a): new, linked by name and by key, kept type, full list, undo, diff.
import { describe, expect, it } from 'vitest';
import { apply } from '../src/shared/commands';
import { DEFAULT_RULES } from '../src/core/model/dutyRules';
import type { OwnField } from '../src/core/model/ownField';
import { readOrg, type ChildOffice, type OrgFile } from '../src/core/org';
import { commonApply, commonOf } from '../src/core/org/common';
import { commonDiff, withCommonSent } from '../src/core/org/commonDiff';
import { sentFields, takeFields } from '../src/core/people/ownTake';
import { commonChoices, startFields } from '../src/renderer/pages/exchange/model/common';
import { orderRows } from '../src/renderer/pages/exchange/model/orders';
import { fakeState } from './fixtures';

const ctx = { today: '2026-12-16', newId: () => 'n1' };
const field = (id: string, name: string, x: Partial<OwnField> = {}): OwnField => ({
  id,
  desk: 'main',
  name,
  kind: 'text',
  who: 'p',
  vals: {},
  ...x,
});
const list = (id: string, name: string, items: string[], x: Partial<OwnField> = {}) =>
  field(id, name, { kind: 'list', items, ...x });
const base = (ownFields?: OwnField[]) => ({ ...fakeState(3), ...(ownFields && { ownFields }) });
const take = (state: ReturnType<typeof base>, unit: OwnField[]) =>
  apply(
    state,
    { t: 'takeCommon', fromName: 'Μονάδα', ...commonOf(state.settings, state.rules, ['fields'], unit) },
    ctx,
  );

describe('the payload', () => {
  it('holds definitions only: no value, desk, place or hidden field', () => {
    const unit = [
      list('u1', 'Δίπλωμα', ['Β', 'Γ'], { desk: 'd2', ord: 3, vals: { 'p:1': 'Β' }, up: 'top' }),
      field('u2', 'Κρυφό', { hidden: true }),
    ];
    const json = JSON.stringify(sentFields(unit));
    expect(json).toBe('[{"key":"top","name":"Δίπλωμα","kind":"list","who":"p","items":["Β","Γ"]}]');
    const s = base();
    expect(commonOf(s.settings, s.rules, ['fields'], [])).toEqual({});
    expect(commonChoices(s.settings).map((c) => c.part)).not.toContain('fields');
    expect(commonChoices(s.settings, unit).at(-1)?.label).toBe('Δικά μου πεδία (1)');
  });
  it('the start ticks: all, or the ones sent to that office', () => {
    const unit = [field('u1', 'Α'), field('u2', 'Β')];
    expect(startFields(unit, undefined)).toEqual(['u1', 'u2']);
    const kid = {
      id: 'c1',
      level: 'company',
      name: 'x',
      common: { fields: { order: 'o', keys: ['u2'] } },
    } as ChildOffice;
    expect(startFields(unit, kid)).toEqual(['u2']);
  });
});

describe('takeCommon with fields', () => {
  it('a new field gets the sent key, the main desk and no values; one undo gives the same state', () => {
    const s = base([field('a', 'Δικό τους', { vals: { 'p:1': 'x' } })]);
    const r = take(s, [list('u1', 'Δίπλωμα', ['Β'], { desk: 'd2', vals: { 'p:1': 'Β' } })]);
    expect(r.state.ownFields).toHaveLength(2);
    expect(r.state.ownFields![0]).toBe(s.ownFields![0]); // untouched: one journal row, for the new field only
    expect(r.state.ownFields![1]).toEqual({
      id: 'u1',
      up: 'u1',
      desk: 'main',
      name: 'Δίπλωμα',
      kind: 'list',
      who: 'p',
      items: ['Β'],
      vals: {},
    });
    expect(r.text).toContain('Δικά μου πεδία');
    expect(() => take(r.state, [list('u1', 'Δίπλωμα', ['Β'])])).toThrow('ήδη ίδιες');
  });
  it('linked by name: id, values, desk and own choices stay; a new case of a choice follows', () => {
    const own = list('a', 'ΔΙΠΛΩΜΑ', ['Κανένα', 'γ'], { desk: 'd2', vals: { 'p:1': 'γ', 'p:2': 'Κανένα' }, ord: 4 });
    const f = take(base([own]), [list('u1', 'Δίπλωμα', ['Β', 'Γ'])]).state.ownFields![0];
    expect(f).toMatchObject({ id: 'a', up: 'u1', desk: 'd2', ord: 4, name: 'Δίπλωμα', items: ['Β', 'Γ', 'Κανένα'] });
    expect(f.vals).toEqual({ 'p:1': 'Γ', 'p:2': 'Κανένα' });
  });
  it('linked by key after a rename of the field and of a choice: no value is lost', () => {
    const first = take(base(), [list('u1', 'Δίπλωμα', ['Β', 'Γ'])]).state;
    const s = { ...first, ownFields: [{ ...first.ownFields![0], vals: { 'p:1': 'Γ' } }] };
    const f = take(s, [list('u1', 'Άδεια οδήγησης', ['Β', 'Γ΄'], { was: { Γ: 'Γ΄' }, who: 'pc' })]).state.ownFields![0];
    expect(f).toMatchObject({ id: 'u1', name: 'Άδεια οδήγησης', who: 'pc', items: ['Β', 'Γ΄'], was: { Γ: 'Γ΄' } });
    expect(f.vals).toEqual({ 'p:1': 'Γ΄' });
  });
  it('a type that cannot change stays and is named; a free type changes', () => {
    const own = [field('a', 'Αριθμός', { up: 'u1', vals: { 'p:1': 'abc' } }), field('b', 'Άδειο', { up: 'u2' })];
    const r = take(base(own), [field('u1', 'Νούμερο', { as: 'num' }), field('u2', 'Άδειο', { kind: 'date', warn: 5 })]);
    expect(r.state.ownFields![0]).toMatchObject({ name: 'Νούμερο', vals: { 'p:1': 'abc' } });
    expect(r.state.ownFields![0].as).toBeUndefined();
    expect(r.state.ownFields![1]).toMatchObject({ kind: 'date', warn: 5 });
    expect(r.text).toContain('δεν άλλαξε το είδος, γιατί έχει τιμές: «Νούμερο»');
  });
  it('a name of another type and a full list: left out with the reason, the others go in', () => {
    const r = take(base([field('a', 'Ύψος')]), [field('u1', 'Ύψος', { kind: 'date' }), field('u2', 'Βάρος')]);
    expect(r.state.ownFields!.map((f) => f.name)).toEqual(['Ύψος', 'Βάρος']);
    expect(r.text).toContain('δεν μπήκαν: «Ύψος» (υπάρχει πεδίο με αυτό το όνομα και άλλο είδος)');
    const full = Array.from({ length: 30 }, (_, i) => field('f' + i, 'Π' + i));
    const many = [1, 2, 3, 4, 5].map((i) => field('u' + i, 'Ν' + i));
    expect(() => take(base(full), many)).toThrow('Δεν μπήκαν: «Ν1» (υπάρχουν ήδη 30 πεδία), ');
    expect(() => take(base(full), many)).toThrow('και 2 ακόμα');
    expect(takeFields(full, sentFields(many)).list).toBe(full);
  });
  it('a renamed field frees its name for a new one', () => {
    const r = takeFields([field('a', 'Α', { up: 'u1' })], sentFields([field('u2', 'Α'), field('u1', 'Β')]));
    expect(r.left).toEqual([]);
    expect(r.list.map((f) => f.name)).toEqual(['Β', 'Α']);
  });
});

describe('«διαφέρει» for fields', () => {
  const kid: ChildOffice = { id: 'c1', level: 'company', name: '1ος Λόχος' };
  const org: OrgFile = { self: { id: 'u', level: 'unit', name: 'Μ' }, children: [kid], remindDays: 1 };
  const sent = withCommonSent(org, 'c1', ['fields'], 'o1', ['u1', 'u2']);
  const child = { ...sent.children[0], ordersDone: ['o1'] };
  const data = (ownFields?: OwnField[]) => ({
    settings: fakeState(1).settings,
    rules: { ...DEFAULT_RULES },
    ownFields,
  });
  const unit = [list('u1', 'Δίπλωμα', ['Β', 'Γ']), field('u2', 'Ύψος'), field('u3', 'Δεν στάλθηκε')];
  it('only the sent fields; «—» where an office does not have one; nothing after a take', () => {
    const [d] = commonDiff(child, data(), data(unit));
    expect(d.lines).toEqual([
      { what: 'Πεδίο «Δίπλωμα»', ours: 'Μία από λίστα', theirs: '—' },
      { what: 'Πεδίο «Ύψος»', ours: 'Κείμενο', theirs: '—' },
    ]);
    const after = commonApply(
      data(),
      commonOf(unit.length ? data().settings : data().settings, data().rules, ['fields'], unit),
    );
    expect(commonDiff(child, after, data(unit))).toEqual([]);
    const changed = [list('u1', 'Δίπλωμα', ['Β', 'Γ', 'Δ']), { ...unit[1], hidden: true as const }];
    expect(commonDiff(child, after, data(changed))[0].lines).toEqual([
      { what: 'Πεδίο «Δίπλωμα»: Επιλογές', ours: 'Β, Γ, Δ', theirs: 'Β, Γ' },
    ]);
  });
  it('org.json keeps the keys; a second send adds to them', () => {
    const again = withCommonSent(sent, 'c1', ['fields'], 'o2', ['u3']);
    const read = readOrg(again, () => 'x');
    expect(read.children[0].common?.fields).toEqual({ order: 'o2', keys: ['u1', 'u2', 'u3'] });
    expect(withCommonSent(again, 'c1', ['rules'], 'o3').children[0].common?.fields?.order).toBe('o2');
  });
  it('an older office that got only fields: the reason is said as it is', () => {
    const cmd = { t: 'takeCommon', fields: sentFields(unit) };
    const o = { id: 'o1', at: '2026-12-16T10:00', to: 'c1', toName: 'x', cmd: cmd as never, text: 'x' };
    const bad = { ...child, ordersBad: [{ id: 'o1', why: 'Δεν ήρθαν κοινές ρυθμίσεις.' }] };
    expect(orderRows([o], bad)[0].stateText).toContain('παλιά έκδοση');
  });
});

describe('what this office turned on by itself stays', () => {
  it('keeps the warning, the question for a new man and the values of στελέχη', () => {
    const own = [
      field('f1', 'Λήξη', { kind: 'date', who: 'pc', warn: 10, inNew: true, vals: { 'c:k1': '2027-03-01' } }),
    ];
    const first = take(base(own), [field('u1', 'Λήξη', { kind: 'date' })]).state;
    expect(first.ownFields![0]).toMatchObject({ up: 'u1', who: 'pc', warn: 10, inNew: true, vals: own[0].vals });
    expect(takeFields(first.ownFields!, sentFields([field('u1', 'Λήξη', { kind: 'date' })])).list).toBe(
      first.ownFields,
    );
    const next = take(first, [field('u1', 'Λήξη', { kind: 'date', warn: 3 })]).state;
    expect(next.ownFields![0].warn).toBe(3);
  });
});
