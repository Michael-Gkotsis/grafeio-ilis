// biome-ignore-all format: dense test code, one line per check
// L3.8: «Δικά μου πεδία»: the reader, the limits, the commands, the desk guard, the journal row, Έντυπα and «Αναλύσεις».
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import { Store } from '../src/main/db';
import { journalSince } from '../src/main/shared/db/journal';
import { KV_ENTRIES, KV_KEYS } from '../src/main/shared/db/kv';
import { guardChecks, ownFieldGuard, setDeskOrg } from '../src/main/app/deskGuard';
import { addDesk, readOrg, type OrgFile } from '../src/core/org';
import { fieldOf } from '../src/core/reports/fields';
import { fieldValue } from '../src/core/reports/fieldValue';
import { ownDefs } from '../src/core/reports/ownCols';
import { runQuery, checkQuery } from '../src/core/analytics/query';
import type { Query } from '../src/core/analytics/types';
import { OWN_MAX, ownFieldRefusal, ownPaper, ownText, readOwnFields } from '../src/core/people/ownFields';
import type { OwnField } from '../src/core/model/ownField';
import type { AppState } from '../src/core/model/state';
import { fakeState } from './fixtures';
import type { Database } from 'sql.js';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const D = '2026-12-16';
let n = 0;
const ctx: Ctx = { today: D, newId: () => 'q' + ++n };
const base = (): AppState => fakeState(4);
const save = (s: AppState, field: Partial<Extract<Command, { t: 'saveOwnField' }>['field']>): AppState =>
  apply(s, { t: 'saveOwnField', field: { desk: 'main', name: 'Χ', kind: 'text', who: 'pc', ...field } }, ctx).state;
const fld = (o: Partial<OwnField> = {}): OwnField => ({ id: 'f1', desk: 'main', name: 'Αρ. ταυτότητας', kind: 'text', who: 'p', vals: {}, ...o });
const throws = (s: AppState, c: Command): string => { try { apply(s, c, ctx); return ''; } catch (e) { return (e as Error).message; } };

describe('readOwnFields', () => {
  it('never throws, drops junk, cleans values and items', () => {
    expect(readOwnFields(undefined)).toEqual([]);
    expect(readOwnFields('x')).toEqual([]);
    expect(readOwnFields([null, 3, {}, { id: 'a' }, fld({ id: '' }), fld({ name: '' }), fld({ kind: 'x' as never }), fld({ who: 'q' as never }), fld({ name: 'Χ'.repeat(41) })])).toEqual([]);
    const good = { ...fld({ id: 'f9', kind: 'yes' }), junk: 1, vals: { 'p:1': '1', 'p:2': 'no', bad: '1', 'c:a': '' } };
    expect(readOwnFields([good, good])).toEqual([fld({ id: 'f9', kind: 'yes', vals: { 'p:1': '1' } })]);
    expect(readOwnFields([fld({ id: 'l', kind: 'list', items: [' Α ', '', 'Β', 5 as never] })])[0].items).toEqual(['Α', 'Β']);
    expect(readOwnFields([fld({ id: 'd', kind: 'date', vals: { 'p:1': '2026-12-01', 'p:2': '1/2' } })])[0].vals).toEqual({ 'p:1': '2026-12-01' });
    expect(readOwnFields(Array.from({ length: 40 }, (_, i) => fld({ id: 'f' + i, name: 'N' + i })))).toHaveLength(OWN_MAX.fields);
  });
  it('is a kv key with entries by id, at the end of the list', () => {
    expect(KV_KEYS.slice(-8)).toEqual(['ownFields', 'tableViews', 'roomPlans', 'deskClash', 'paperLog', 'weaponPlans', 'wishes', 'apart']);
    expect(KV_ENTRIES.ownFields).toBe('ids');
  });
});

describe('saveOwnField', () => {
  it('adds with a random id and the history line; the name is unique among visible fields', () => {
    const r = apply(base(), { t: 'saveOwnField', field: { desk: 'main', name: ' Ταυτότητα ', kind: 'text', who: 'p' } }, ctx);
    const f = r.state.ownFields![0];
    expect(f).toMatchObject({ name: 'Ταυτότητα', kind: 'text', who: 'p', desk: 'main', vals: {} });
    expect(f.id.startsWith('f')).toBe(true);
    expect(r.text).toBe('Δικό μου πεδίο «Ταυτότητα»: νέο');
    expect(throws(r.state, { t: 'saveOwnField', field: { desk: 'main', name: 'ΤΑΥΤΌΤΗΤΑ', kind: 'text', who: 'p' } })).toBe('Υπάρχει ήδη πεδίο με αυτό το όνομα');
    expect(throws(base(), { t: 'saveOwnField', field: { desk: 'main', name: ' ', kind: 'text', who: 'p' } })).toContain('όνομα');
    expect(throws(base(), { t: 'saveOwnField', field: { desk: 'main', name: 'Λ', kind: 'list', items: [], who: 'p' } })).toContain('επιλογές');
    expect(throws(base(), { t: 'saveOwnField', field: { desk: 'main', name: 'Λ', kind: 'list', items: Array.from({ length: 101 }, (_, i) => 'i' + i), who: 'p' } })).toContain('100');
  });
  it('changes name, items, who and hides without touching the values; hidden frees the name', () => {
    let s = save(base(), { name: 'Ομάδα', kind: 'list', items: ['Α', 'Β'] });
    const id = s.ownFields![0].id;
    s = apply(s, { t: 'setOwnVals', who: 'p:1', vals: { [id]: 'Α' } }, ctx).state;
    s = save(s, { id, name: 'Ομάδα 2', kind: 'list', items: ['Β', 'Γ'], who: 'p' });
    expect(s.ownFields![0]).toMatchObject({ name: 'Ομάδα 2', who: 'p', items: ['Β', 'Γ'], vals: { 'p:1': 'Α' } });
    expect(ownText(s.ownFields![0], 'p:1')).toBe('Α (παλιό)');
    const h = apply(s, { t: 'saveOwnField', field: { id, desk: 'main', name: 'Ομάδα 2', kind: 'list', items: ['Β', 'Γ'], who: 'p', hidden: true } }, ctx);
    expect(h.state.ownFields![0]).toMatchObject({ hidden: true, vals: { 'p:1': 'Α' } });
    expect(h.text).toBe('Δικό μου πεδίο «Ομάδα 2»: κρύφτηκε');
    expect(save(h.state, { name: 'Ομάδα 2' }).ownFields).toHaveLength(2); // the name is free again
    expect(apply(h.state, { t: 'saveOwnField', field: { id, desk: 'main', name: 'Ομάδα 2', kind: 'list', items: ['Β', 'Γ'], who: 'p' } }, ctx).text).toContain('επανήλθε');
  });
  it('refuses a change of kind once a value exists, allows it before', () => {
    let s = save(base(), { name: 'Κ', kind: 'text' });
    const id = s.ownFields![0].id;
    expect(save(s, { id, name: 'Κ', kind: 'date' }).ownFields![0].kind).toBe('date');
    s = apply(s, { t: 'setOwnVals', who: 'p:1', vals: { [id]: 'τιμή' } }, ctx).state;
    expect(throws(s, { t: 'saveOwnField', field: { id, desk: 'main', name: 'Κ', kind: 'date', who: 'pc' } })).toContain('Το είδος δεν αλλάζει');
    expect(throws(s, { t: 'saveOwnField', field: { id: 'nope', desk: 'main', name: 'Κ', kind: 'text', who: 'pc' } })).toBe('Το πεδίο δεν υπάρχει');
  });
  it('at most 30 fields', () => {
    let s = base();
    for (let i = 0; i < OWN_MAX.fields; i++) s = save(s, { name: 'Πεδίο ' + i });
    expect(throws(s, { t: 'saveOwnField', field: { desk: 'main', name: 'Ένα ακόμα', kind: 'text', who: 'pc' } })).toContain('30');
  });
});

describe('setOwnVals', () => {
  const world = () => {
    let s = base();
    s = save(s, { name: 'Κείμενο' }); s = save(s, { name: 'Μέρα', kind: 'date' }); s = save(s, { name: 'Ναι', kind: 'yes' }); s = save(s, { name: 'Λίστα', kind: 'list', items: ['Α', 'Β'] });
    s = save(s, { name: 'Μόνο στελέχη', who: 'c' });
    return { s, ids: Object.fromEntries(s.ownFields!.map((f) => [f.name, f.id])) };
  };
  it('sets and clears many values of one person in ONE result; unset is no key, never «Όχι»', () => {
    const { s, ids } = world();
    const r = apply(s, { t: 'setOwnVals', who: 'p:2', vals: { [ids['Κείμενο']]: '  γεια  ', [ids['Μέρα']]: '2026-12-01', [ids['Ναι']]: '1', [ids['Λίστα']]: 'Β' } }, ctx);
    const by = Object.fromEntries(r.state.ownFields!.map((f) => [f.name, f]));
    expect(by['Κείμενο'].vals).toEqual({ 'p:2': 'γεια' });
    expect(ownText(by['Μέρα'], 'p:2')).toBe('01/12/2026');
    expect(ownText(by['Ναι'], 'p:2')).toBe('Ναι');
    expect(ownText(by['Ναι'], 'p:3')).toBe(''); // not set: nothing, not «Όχι»
    expect(Object.keys(by['Ναι'].vals)).toEqual(['p:2']);
    const c = apply(r.state, { t: 'setOwnVals', who: 'p:2', vals: { [ids['Κείμενο']]: null, [ids['Ναι']]: null } }, ctx).state;
    expect(c.ownFields!.find((f) => f.name === 'Κείμενο')!.vals).toEqual({});
    expect(apply(c, { t: 'setOwnVals', who: 'p:2', vals: { [ids['Κείμενο']]: null } }, ctx).state).toBe(c); // no change
  });
  it('refuses a wrong value, a hidden or missing field, a field not for the person, a bad person', () => {
    const { s, ids } = world();
    expect(throws(s, { t: 'setOwnVals', who: 'p:1', vals: { [ids['Μέρα']]: '1/2' } })).toContain('ημερομηνία');
    expect(throws(s, { t: 'setOwnVals', who: 'p:1', vals: { [ids['Λίστα']]: 'Ζ' } })).toContain('λίστα');
    expect(throws(s, { t: 'setOwnVals', who: 'p:1', vals: { [ids['Ναι']]: 'ναι' } })).toContain('Ναι');
    expect(throws(s, { t: 'setOwnVals', who: 'p:1', vals: { zz: 'x' } })).toBe('Το πεδίο δεν υπάρχει');
    expect(throws(s, { t: 'setOwnVals', who: 'p:1', vals: { [ids['Μόνο στελέχη']]: 'x' } })).toContain('δεν είναι γι’ αυτό το άτομο');
    expect(throws(s, { t: 'setOwnVals', who: '12', vals: {} })).toContain('άτομο');
    const hid = apply(s, { t: 'saveOwnField', field: { id: ids['Κείμενο'], desk: 'main', name: 'Κείμενο', kind: 'text', who: 'pc', hidden: true } }, ctx).state;
    expect(throws(hid, { t: 'setOwnVals', who: 'p:1', vals: { [ids['Κείμενο']]: 'x' } })).toBe('Το πεδίο δεν υπάρχει');
  });
});

describe('the desk guard', () => {
  const org = (self: string): OrgFile => {
    const a = addDesk({ ...readOrg(null, () => 'office-1'), desk: 'main' }, '3ο Γραφείο', ['people'], 'd3');
    if (!a.ok) throw new Error(a.error);
    return { ...a.org, desk: self };
  };
  const names = { main: 'Κύριο γραφείο', d3: '3ο Γραφείο' };
  it('ownFieldRefusal: another desk\'s field or a new field of another desk is refused; own desk and no desks pass', () => {
    const mine = fld({ desk: 'd3' });
    const val = { ...mine, vals: { 'p:1': 'x' } };
    expect(ownFieldRefusal([mine], [val], 'main', names, true)).toBe('Αυτό το πεδίο το αλλάζει το 3ο Γραφείο.');
    expect(ownFieldRefusal([mine], [val], 'd3', names, true)).toBe('');
    expect(ownFieldRefusal([], [fld({ desk: 'd3' })], 'main', names, true)).toContain('3ο Γραφείο');
    expect(ownFieldRefusal([mine], [], 'main', names, true)).toContain('3ο Γραφείο'); // a removal too
    expect(ownFieldRefusal([mine], [val], 'main', names, false)).toBe('');
    expect(ownFieldRefusal([mine, fld({ id: 'f2' })], [mine, { ...fld({ id: 'f2' }), name: 'Β' }], 'main', names, true)).toBe(''); // only own desk's field changed
    expect(ownFieldRefusal([mine], [{ ...mine }], 'main', names, true)).toBe(''); // equal copy = no change
  });
  it('main: ownFieldGuard judges only with desks, and a PC with no desks computes nothing', () => {
    const prev = base();
    const next = { ...prev, ownFields: [fld({ desk: 'd3' })] };
    setDeskOrg(null);
    const c0 = guardChecks();
    expect(ownFieldGuard(prev, next)).toBeNull();
    expect(guardChecks()).toBe(c0);
    setDeskOrg(org('main'));
    expect(ownFieldGuard(prev, next)).toBe('Αυτό το πεδίο το αλλάζει το 3ο Γραφείο.');
    expect(ownFieldGuard(prev, prev)).toBeNull();
    setDeskOrg(org('d3'));
    expect(ownFieldGuard(prev, next)).toBeNull();
    setDeskOrg(null);
  });
});

describe('the journal', () => {
  it('a value change writes ONE row ownFields|<id>', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gi-ownf-'));
    const st = new Store(dir, WASM);
    await st.open();
    st.setJournal({ office: 'off-1', desk: 'main' }, {});
    const s = save(st.state, { name: 'Κείμενο' });
    st.commit(s);
    const id = s.ownFields![0].id;
    const db = (st as unknown as { db: Database }).db;
    const n0 = journalSince(db, 0).length;
    st.commit(apply(st.state, { t: 'setOwnVals', who: 'p:1', vals: { [id]: 'x' } }, ctx).state);
    const rows = journalSince(db, n0);
    expect(rows.map((r) => `${r.area} ${r.tbl} ${r.key}`)).toEqual([`people kv ownFields|${id}`]);
    st.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe('Έντυπα', () => {
  const world = () => {
    let s = base();
    s = save(s, { name: 'Ταυτότητα', who: 'p' }); s = save(s, { name: 'Άδεια οδήγησης', kind: 'date', who: 'p' }); s = save(s, { name: 'Ναι', kind: 'yes', who: 'pc' });
    const [t, d, y] = s.ownFields!.map((f) => f.id);
    s = apply(s, { t: 'setOwnVals', who: 'p:1', vals: { [t]: 'αβ 12ο', [d]: '2026-05-04', [y]: '1' } }, ctx).state;
    return { s, t, d, y };
  };
  it('a column of: gives the value in CAPITALS, a date dd/mm/yyyy, yes «ΝΑΙ»; unset, hidden or gone is empty', () => {
    const { s, t, d, y } = world();
    const p = s.people.find((x) => x.id === 1)!;
    const v = (f: string, st = s) => fieldValue(st, 'people', p, f, 0, D);
    expect(v('of:' + t)).toBe('ΑΒ 12ο');
    expect(v('of:' + d)).toBe('04/05/2026');
    expect(v('of:' + y)).toBe('ΝΑΙ');
    expect(fieldValue(s, 'people', s.people[1], 'of:' + t, 0, D)).toBe(null);
    const hid = apply(s, { t: 'saveOwnField', field: { id: t, desk: 'main', name: 'Ταυτότητα', kind: 'text', who: 'p', hidden: true } }, ctx).state;
    expect(v('of:' + t, hid)).toBe(null);
    expect(v('of:fgone')).toBe(null);
    expect(ownPaper(hid.ownFields![0], 'p:1')).toBe('ΑΒ 12ο'); // the paper words of the field itself; the column hides it
  });
  it('a field for soldiers only gives nothing for a cadre member; blank kind reaches the person', () => {
    const { s, t } = world();
    const c = { id: 'cx', last: 'Κ', first: 'Λ', rank: 'ΛΧΙΑΣ' } as never;
    expect(fieldValue(s, 'cadre', c, 'of:' + t, 0, D)).toBe(null);
  });
  it('the column lists: offered for every kind that has people, `fieldOf` answers any of: key', () => {
    const { s, t, y } = world();
    expect(ownDefs(s, 'people').map((f) => f.k)).toEqual(['of:' + t, 'of:' + s.ownFields![1].id, 'of:' + y]);
    expect(ownDefs(s, 'cadre').map((f) => f.k)).toEqual(['of:' + y]);
    // stage 3a (Michael approved): the rows of duties, statuses, weapons and moves have soldiers too
    expect(ownDefs(s, 'duty').map((f) => f.k)).toEqual(ownDefs(s, 'people').map((f) => f.k));
    expect(ownDefs(s, 'blank')).toHaveLength(3);
    expect(ownDefs(s, 'people')[0]).toMatchObject({ head: 'ΤΑΥΤΟΤΗΤΑ', w: 20, al: 'left' });
    expect(ownDefs(s, 'people')[1]).toMatchObject({ w: 11 });
    expect(ownDefs(s, 'people')[2]).toMatchObject({ w: 6 });
    expect(fieldOf('people', 'of:fanything')).toBeDefined();
    expect(fieldOf('weapon', 'of:fanything')).toBeDefined();
    expect(ownDefs(base(), 'people')).toEqual([]);
  });
});

describe('«Αναλύσεις»', () => {
  const Q = (o: Partial<Query>): Query => ({ source: 'people', range: { from: D, to: D }, measure: { kind: 'count' }, ...o }) as Query;
  const world = () => {
    let s = base();
    s = save(s, { name: 'Ομάδα', kind: 'list', items: ['Α', 'Β'], who: 'p' }); s = save(s, { name: 'Δίπλωμα', kind: 'yes', who: 'p' });
    const [g, y] = s.ownFields!.map((f) => f.id);
    s = apply(s, { t: 'setOwnVals', who: 'p:1', vals: { [g]: 'Α', [y]: '1' } }, ctx).state;
    s = apply(s, { t: 'setOwnVals', who: 'p:2', vals: { [g]: 'Α' } }, ctx).state;
    s = apply(s, { t: 'setOwnVals', who: 'p:3', vals: { [g]: 'Β', [y]: '1' } }, ctx).state;
    return { s, g, y };
  };
  it('groups by an own field and filters by a yes field', () => {
    const { s, g, y } = world();
    const r = runQuery(s, Q({ by: [{ field: 'of:' + g }] }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const row = (l: string) => r.cells[r.rows.findIndex((x) => x.label === l)][0];
    expect(row('Α')).toBe(2);
    expect(row('Β')).toBe(1);
    const f = runQuery(s, Q({ filters: [{ op: 'is', field: 'of:' + y, value: true }] }));
    expect(f.ok && f.total).toBe(2);
    const both = runQuery(s, Q({ source: 'status', filters: [{ op: 'is', field: 'of:' + y, value: true }] }));
    expect(both.ok).toBe(true); // joined to every source with a person
    const no = runQuery(s, Q({ filters: [{ op: 'is', field: 'of:' + y, value: false }] }));
    expect(no.ok && no.total).toBe(0); // unset is «—», never «Όχι»
  });
  it('an unknown or hidden `of:` key is refused; the check with no rows accepts the form of a key only', () => {
    const { s, g } = world();
    const bad = runQuery(s, Q({ by: [{ field: 'of:fnothing' }] }));
    expect(bad.ok).toBe(false);
    const hid = apply(s, { t: 'saveOwnField', field: { id: g, desk: 'main', name: 'Ομάδα', kind: 'list', items: ['Α', 'Β'], who: 'p', hidden: true } }, ctx).state;
    expect(runQuery(hid, Q({ by: [{ field: 'of:' + g }] })).ok).toBe(false);
    expect(runQuery(base(), Q({ by: [{ field: 'of:' + g }] })).ok).toBe(false);
    expect(checkQuery(Q({ by: [{ field: 'of:' + g }] }))).toBeNull();
    expect(checkQuery(Q({ by: [{ field: 'of:' }] }))).not.toBeNull();
    expect(checkQuery(Q({ by: [{ field: 'zz' }] }))).not.toBeNull();
  });
});
