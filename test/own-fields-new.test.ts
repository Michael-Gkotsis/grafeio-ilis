// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// biome-ignore-all lint/suspicious/noExplicitAny: test stubs
// Own fields, stage 2: «Να φαίνεται και στο «Νέος στρατιώτης»»: the commands with `own`, the guard, quick add and the forms.
import { afterEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import type { OwnField } from '../src/core/model/ownField';
import type { AppState } from '../src/core/model/state';
import { ownFieldRefusal, readOwnFields } from '../src/core/people/ownFields';
import { checkRows, emptyRow, isFilled, parsePaste, QA_COLS, toNewPerson, type QaRow } from '../src/core/people/quickAdd';
import { NewPersonDialog } from '../src/renderer/features/person-edit';
import { CadreDialog } from '../src/renderer/features/cadre-edit';
import { QuickAddDialog } from '../src/renderer/features/quick-add';
import { draftOf, emptyDraft, fieldCmd } from '../src/renderer/features/own-fields/model/view';
import { loadDraft, saveDraft } from '../src/renderer/features/quick-add/model/draft';
import { fakeState } from './fixtures';
import { $, all, btn, click, mount, press, unmount, write } from './support/own-mount';

afterEach(unmount);
// jsdom has no layout, so no scrollIntoView
HTMLElement.prototype.scrollIntoView = () => {};

const ctx: Ctx = { today: '2027-01-01', newId: () => 'new1' };
const fld = (o: Partial<OwnField> = {}): OwnField => ({ id: 'f1', desk: 'main', name: 'Ταυτότητα', kind: 'text', who: 'p', vals: {}, inNew: true, ...o });
const FIELDS = [
  fld(),
  fld({ id: 'f2', name: 'Εθελοντής', kind: 'yes', who: 'pc' }),
  fld({ id: 'f3', name: 'Λήξη', kind: 'date', who: 'c' }),
  fld({ id: 'f4', name: 'Όχι στη φόρμα', inNew: undefined }),
  fld({ id: 'f5', name: 'Άλλου γραφείου', desk: 'd3' }),
];
const state = (): AppState => ({ ...fakeState(3), ownFields: FIELDS });
const person = { last: 'Νέος', first: 'Δοκιμή', father: '', rank: 'ΣΤΡ', spec: 'ΠΖ' } as never;

describe('the data', () => {
  it('the reader keeps only `true`; the form of a field sends it on and off', () => {
    expect(readOwnFields([{ ...fld(), inNew: 'yes' }, { ...fld({ id: 'f2', name: 'Β' }), inNew: true }])!.map((f) => f.inNew)).toEqual([undefined, true]);
    const add = apply(fakeState(1), fieldCmd({ ...emptyDraft(), name: 'Α', inNew: true }, 'main'), ctx).state;
    expect(add.ownFields![0].inNew).toBe(true);
    const off = apply(add, fieldCmd({ ...draftOf(add.ownFields![0]), inNew: false }, 'main'), ctx).state;
    expect('inNew' in off.ownFields![0]).toBe(false);
    // a change that does not speak about it leaves it
    const kept = apply(add, { t: 'saveOwnField', field: { id: add.ownFields![0].id, desk: 'main', name: 'Α2', kind: 'text', who: 'pc' } } as Command, ctx).state;
    expect(kept.ownFields![0].inNew).toBe(true);
  });
});

describe('the commands with `own`', () => {
  it('addPerson writes the values under the new man in ONE step that one undo takes back', () => {
    const s = state();
    const r = apply(s, { t: 'addPerson', person, own: { vals: { f1: 'ΑΒ 1', f2: '1' } } }, ctx);
    const id = r.state.people[r.state.people.length - 1].id;
    expect(r.state.ownFields!.map((f) => f.vals['p:' + id])).toEqual(['ΑΒ 1', '1', undefined, undefined, undefined]);
    // one result with both, so the database makes one undo step of it; the input is untouched
    expect(r.state.people).toHaveLength(4);
    expect(s.ownFields).toEqual(FIELDS);
  });
  it('without `own` the result is the same as before', () => {
    const a = apply(state(), { t: 'addPerson', person }, ctx);
    const b = apply(state(), { t: 'addPerson', person, own: { vals: {} } }, ctx);
    expect(a.state.ownFields).toEqual(FIELDS);
    expect(b.state.people).toEqual(a.state.people);
  });
  it('addPeople and a new cadre member take it too; an old member does not', () => {
    const many = apply(state(), { t: 'addPeople', people: [{ ...(person as object), own: { vals: { f1: 'Χ' } } } as never] }, ctx).state;
    expect(Object.values(many.ownFields![0].vals)).toEqual(['Χ']);
    const cadre = { rank: 'Λοχίας', last: 'Στέλεχος', first: 'Δοκιμής', hk: 'Λοχίες' } as never;
    const made = apply(state(), { t: 'saveCadre', cadre, own: { vals: { f3: '2027-03-15' } } }, ctx).state;
    const c = made.cadreList[made.cadreList.length - 1];
    expect(made.ownFields![2].vals['c:' + c.id]).toBe('2027-03-15');
    const again = apply(made, { t: 'saveCadre', cadre: { ...c }, own: { vals: { f3: '2028-01-01' } } } as Command, ctx).state;
    expect(again.ownFields![2].vals['c:' + c.id]).toBe('2027-03-15');
  });
  it('a wrong value is a Greek error and nothing is saved; another desk is refused by the guard', () => {
    expect(() => apply(state(), { t: 'addPerson', person, own: { vals: { f2: 'ίσως' } } }, ctx)).toThrow(/«Εθελοντής»/);
    expect(() => apply(state(), { t: 'addPerson', person, own: { vals: { f3: '2027-01-01' } } }, ctx)).toThrow(/δεν είναι/);
    const mine = apply(state(), { t: 'addPerson', person, own: { vals: { f1: 'Χ' } } }, ctx).state;
    expect(ownFieldRefusal(FIELDS, mine.ownFields, 'main', { d3: '3ο' }, true)).toBeFalsy();
    const other = apply(state(), { t: 'addPerson', person, own: { vals: { f5: 'Χ' } } }, ctx).state;
    expect(ownFieldRefusal(FIELDS, other.ownFields, 'main', { d3: '3ο' }, true)).toContain('3ο');
  });
});

describe('quick add', () => {
  const own = FIELDS.slice(0, 2);
  const row = (o: Partial<QaRow> = {}) => emptyRow({ rank: 'ΣΤΡ', last: 'Νέος', first: 'Δοκιμή', ...o });
  it('the values are read like a cell of Excel; a bad one is a row error', () => {
    const good = row({ own: { f1: 'Χ', f2: 'ναι' } });
    expect(toNewPerson(good, '', undefined, own).own).toEqual({ vals: { f1: 'Χ', f2: '1' } });
    expect(toNewPerson(row(), '', undefined, own).own).toBeUndefined();
    expect(checkRows([], [row({ own: { f2: 'ίσως' } })], own)[0]).toContain('«Εθελοντής»');
    expect(isFilled(emptyRow({ own: { f1: 'x' } }))).toBe(true);
  });
  it('a paste fills them by position after the fixed columns, or by their heading', () => {
    const line = QA_COLS.map((k): string => (k === 'last' ? 'Α' : k === 'first' ? 'Β' : '')).concat(['Χ', 'όχι']).join('\t');
    expect(parsePaste(line, 0, own)![0].own).toEqual({ f1: 'Χ', f2: 'όχι' });
    const headed = parsePaste('Επώνυμο\tΌνομα\tΤαυτότητα\nΑ\tΒ\tΧ', 0, own)!;
    expect(headed[0]).toMatchObject({ last: 'Α', own: { f1: 'Χ' } });
    expect(parsePaste(line, 0)![0].own).toBeUndefined();
  });
  it('the draft keeps them; the old reader of a draft opens it and an old draft opens here', () => {
    saveDraft([row({ own: { f1: 'Χ' } })], '2027 Α΄');
    const stored = JSON.parse(localStorage.getItem('grafeio.quickAdd')!);
    expect(Object.keys(stored)).toEqual(['rows', 'essos']);
    // what the version before does with it: emptyRow of each row, then the filled ones
    expect(stored.rows.map((r: QaRow) => emptyRow(r)).filter(isFilled)).toHaveLength(1);
    expect(loadDraft()!.rows[0].own).toEqual({ f1: 'Χ' });
    localStorage.setItem('grafeio.quickAdd', JSON.stringify({ rows: [{ last: 'Α', first: 'Β' }], essos: '' }));
    expect(loadDraft()!.rows[0]).toMatchObject({ last: 'Α' });
    expect(loadDraft()!.rows[0].own).toBeUndefined();
  });
});

describe('the forms', () => {
  const el = (c: any, p: object) => React.createElement(c, p);
  it('«Νέος στρατιώτης» asks the fields of this desk that have the switch, and sends them', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const runs: Command[] = [];
    await mount(el(NewPersonDialog, { onClose() {}, onMany() {} }), state(), runs);
    expect(all('.ownf__new-person .field__label').map((x) => x.textContent)).toEqual(['Ταυτότητα', 'Εθελοντής']);
    await write($('input[aria-label="Ταυτότητα"]'), 'Χ1');
    await write($<HTMLInputElement>('input[id$="-last"]'), 'Νέος');
    await write($<HTMLInputElement>('input[id$="-first"]'), 'Δοκιμή');
    await click(btn('Προσθήκη και επόμενος'));
    expect((runs[0] as any).own).toEqual({ vals: { f1: 'Χ1' } });
    // the next man: one empty block, never a second one or none
    expect(all('.ownf__new-person')).toHaveLength(1);
    expect($<HTMLInputElement>('input[aria-label="Ταυτότητα"]').value).toBe('');
    expect(errors.mock.calls.filter((c) => String(c[0]).includes('same key'))).toEqual([]);
    errors.mockRestore();
    expect($<HTMLInputElement>('input[aria-label="Ταυτότητα"]').value).toBe('');
  });
  it('«Νέο στέλεχος» has its own; an old member has none', async () => {
    await mount(el(CadreDialog, { c: {}, onClose() {} }), state());
    expect(all('.ownf__new-person .field__label').map((x) => x.textContent)).toEqual(['Εθελοντής', 'Λήξη']);
    unmount();
    await mount(el(CadreDialog, { c: state().cadreList[0] ?? { id: 'c1', last: 'Α', first: 'Β', rank: 'Λοχίας', hk: 'Λοχίες' }, onClose() {} }), state());
    expect(all('.ownf__new-person')).toHaveLength(0);
  });
  it('with no such field the forms and the quick table are as before', async () => {
    const s = { ...state(), ownFields: [fld({ inNew: undefined })] };
    await mount(el(NewPersonDialog, { onClose() {}, onMany() {} }), s);
    expect(all('.ownf__new-person')).toHaveLength(0);
    unmount();
    await mount(el(QuickAddDialog, { onClose() {} }), s);
    expect(all('.qa__own')).toHaveLength(0);
  });
  it('the quick table has a column for each, and Enter keeps working there', async () => {
    const runs: Command[] = [];
    await mount(el(QuickAddDialog, { onClose() {} }), state(), runs);
    expect(all('th.qa__own').map((x) => x.textContent)).toEqual(['Ταυτότητα', 'Εθελοντής']);
    const cell = $<HTMLInputElement>(`.qa [data-r="0"][data-c="${QA_COLS.length}"]`);
    await write(cell, 'Χ');
    expect($<HTMLInputElement>(`.qa [data-r="0"][data-c="${QA_COLS.length}"]`).value).toBe('Χ');
    await press(cell, 'keydown', { key: 'Enter' });
    expect(document.activeElement?.getAttribute('data-r')).toBe('1');
  });
});
