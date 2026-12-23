// PA.4 «Ευεργετικά Μέτρα»: readers, the four built-in measures read from the old fields, the two commands (and their undo),
// `measureBlocks` for every kind of «what it stops», and the rows of «Λήξεις». Fake names only.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Store } from '../src/main/db';
import { apply, type Command } from '../src/shared/commands';
import type { AppState, Cadre, CadreDutyCfg, CadreDutyPerson } from '../src/shared/domain';
import { cleanPerson, dutyCfgOf, personOf, serviceOf } from '../src/shared/cadreDuty';
import { measureItems, activeMembers, BUILTIN_MEASURES } from '../src/core/cadre/measureList';
import { measureBlocks, monthsEnd, memberEnd, svcEndMin } from '../src/core/cadre/measures';
import { cleanStops, readMeasures, readMemberMeasures } from '../src/core/cadre/measureRead';
import { endsOf } from '../src/core/ends/ends';
import { fakeState } from './fixtures';

let n = 0;
const T = '2026-12-15';
const run = (s: AppState, c: Command) => apply(s, c, { today: T, newId: () => 'z' + ++n }).state;
const CFG = {
  groups: [
    {
      id: 'g1',
      name: 'Α',
      services: [
        { id: 'sa', name: '24ωρη', short: 'Α24', perDay: 1, h24: true, hkCol: '' },
        { id: 'sb', name: 'Ημερήσια', short: 'ΗΜ', perDay: 1, h24: false, hkCol: '' },
        { id: 'sc', name: 'Βραδινή', short: 'ΒΡ', perDay: 1, h24: false, hkCol: '' },
      ],
    },
  ],
} as unknown as CadreDutyCfg;

function world(): { s: AppState; a: Cadre; b: Cadre } {
  let s = run(fakeState(10), { t: 'setSettings', settings: { cadreDuty: CFG }, text: 'δ' });
  for (const l of ['ΑΛΦΑ', 'ΒΗΤΑ'])
    s = run(s, { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: l, first: 'Ο' } });
  return { s, a: s.cadreList[0], b: s.cadreList[1] };
}
const svc = (s: AppState, id: string) => serviceOf(dutyCfgOf(s.settings), id)!.svc;
const SAVE = (name: string, stops: object, length: object = { t: 'none' }, extra: object = {}): Command =>
  ({ t: 'saveMeasure', measure: { name, stops, length, ...extra } }) as Command;

describe('readers never throw and drop junk', () => {
  it('readMeasures keeps good entries, drops no id / no name / nothing stopped / a double id', () => {
    const raw = [
      {
        id: 'm1',
        name: ' Ένα ',
        stops: { all: true, bogus: 1 },
        length: { t: 'months', n: 6 },
        warn: 400.4,
        ask: true,
      },
      { id: 'm1', name: 'Διπλό', stops: { all: true } },
      { id: '', name: 'Χωρίς id', stops: { all: true } },
      { id: 'm2', name: '', stops: { all: true } },
      { id: 'm3', name: 'Τίποτα', stops: {} },
      { id: 'm4', name: 'Λάθος', stops: { dows: [9, -1, 'x'], endsAfter: '25:99', except: [] } },
      null,
      'x',
      {
        id: 'm5',
        name: 'Ώρα',
        stops: { endsAfter: '22:00', dows: [6, 0, 6] },
        length: { t: 'months', n: 0 },
        hidden: true,
      },
    ];
    expect(readMeasures(raw)).toEqual([
      { id: 'm1', name: 'Ένα', stops: { all: true }, length: { t: 'months', n: 6 }, warn: 365, ask: true },
      { id: 'm5', name: 'Ώρα', stops: { endsAfter: '22:00', dows: [0, 6] }, length: { t: 'none' }, hidden: true },
    ]);
    expect(readMeasures(undefined)).toEqual([]);
    expect(readMeasures({ a: 1 })).toEqual([]);
    expect(cleanStops(5)).toBeNull();
  });
  it('readMemberMeasures drops a wrong from, to before from, a double; a wrong `to` alone is dropped', () => {
    const raw = [
      { mid: 'm1', from: '2026-12-01', to: '2027-02-14', why: ' α ' },
      { mid: 'm1', from: '2026-12-02' },
      { mid: 'm2', from: '2026-02-30' },
      { mid: 'm3', from: '2026-12-10', to: '2026-12-01' },
      { mid: 'm4', from: '2026-12-10', to: 'x' },
      { from: '2026-12-10' },
      7,
    ];
    expect(readMemberMeasures(raw)).toEqual([
      { mid: 'm1', from: '2026-12-01', to: '2027-02-14', why: 'α' },
      { mid: 'm4', from: '2026-12-10' },
    ]);
    expect(readMemberMeasures('x')).toEqual([]);
  });
  it('cleanPerson keeps the measures (so «Στοιχεία υπηρεσιών» and the group commands never lose them) and drops junk ones', () => {
    const p = {
      group: 'g1',
      measures: [
        { mid: 'm1', from: '2026-12-01' },
        { mid: '', from: 'x' },
      ],
    } as unknown as CadreDutyPerson;
    expect(cleanPerson(p)).toEqual({ group: 'g1', measures: [{ mid: 'm1', from: '2026-12-01' }] });
    expect(cleanPerson({ measures: [] })).toBeNull();
  });
});

describe('the four built-in measures are read from the fields that exist today', () => {
  it('the list shows them first, with the members, and nothing is written or moved', () => {
    const { s: s0, a, b } = world();
    let s = run(s0, {
      t: 'setCadreDutyOf',
      cid: a.id,
      person: { group: 'g1', none: { until: '2027-01-31' }, noDow: [6, 0] },
    });
    s = run(s, {
      t: 'setCadreDutyOf',
      cid: b.id,
      person: { only: { services: ['sb'] }, no24: { why: 'μητέρα', until: '2026-12-01' } },
    });
    const before = JSON.stringify(s);
    const items = measureItems(s, T);
    expect(items.map((i) => i.name)).toEqual([
      'Καμία υπηρεσία',
      'Μόνο κάποιες υπηρεσίες',
      'Όχι 24ωρες',
      'Όχι κάποιες μέρες',
      // the ready measures of the ΦΕΚ (proposal 14)
      'Μονογονέας',
      'Μητέρα παιδιού ως 2 ετών',
      'Αποκλειστική επιμέλεια τέκνου',
      'Σύζυγος με αναπηρία ή σε νοσοκομείο',
      'Εγκυμοσύνη',
      'Εξωσωματική',
      'Γονέας, ως 2 νυχτερινές τον μήνα',
      'Ζευγάρι γονέων που υπηρετούν',
    ]);
    expect(items.slice(0, 4).every((i) => i.basic)).toBe(true);
    expect(items.slice(4).every((i) => i.ready && !i.basic && !i.members.length)).toBe(true);
    expect(items[0].members).toEqual([{ cid: a.id, from: '', to: '2027-01-31', why: '', state: 'live' }]);
    expect(items[1].members[0]).toMatchObject({ cid: b.id, services: ['sb'], to: '', state: 'live' });
    expect(items[2].members[0]).toMatchObject({ cid: b.id, why: 'μητέρα', to: '2026-12-01', state: 'ended' });
    expect(items[3].members[0]).toMatchObject({ cid: a.id, days: [0, 6] });
    expect(activeMembers(s, T)).toBe(2);
    expect(JSON.stringify(s)).toBe(before); // reading changes nothing
    expect(BUILTIN_MEASURES.map((x) => x.id)).toEqual(['b:none', 'b:only', 'b:no24', 'b:noDow']);
  });
  it('a state with no new data loads, saves and reads back byte-equal in the database (no new key, no new field)', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pa4-'));
    const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
    let st = new Store(dir, WASM);
    await st.open();
    st.commit(run(st.state, { t: 'setSettings', settings: { cadreDuty: CFG }, text: 'δ' }));
    st.commit(run(st.state, { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΑΛΦΑ', first: 'Ο' } }));
    const cid = st.state.cadreList[0].id;
    st.commit(
      run(st.state, { t: 'setCadreDutyOf', cid, person: { group: 'g1', no24: { until: '2027-01-01' }, noDow: [1] } }),
    );
    const bytes = JSON.stringify([st.state.settings, st.state.cadreDutyOf]);
    measureItems(st.state, T);
    st.close();
    st = new Store(dir, WASM);
    await st.open();
    expect(JSON.stringify([st.state.settings, st.state.cadreDutyOf])).toBe(bytes);
    expect(st.state.settings.measures).toBeUndefined();
    expect(personOf(st.state, cid).measures).toBeUndefined();
    st.close();
  });
  it('setMemberMeasure on a built-in measure writes exactly what «Στοιχεία υπηρεσιών» writes (the same fields, the same result)', () => {
    const { s, a } = world();
    const viaCmd = (c: object) => run(s, { t: 'setMemberMeasure', cid: a.id, ...c } as Command).cadreDutyOf![a.id];
    const viaCard = (person: CadreDutyPerson) => run(s, { t: 'setCadreDutyOf', cid: a.id, person }).cadreDutyOf![a.id];
    expect(viaCmd({ mid: 'b:none', on: true })).toEqual(viaCard({ none: {} }));
    expect(viaCmd({ mid: 'b:none', on: true, to: '2027-01-31' })).toEqual(viaCard({ none: { until: '2027-01-31' } }));
    expect(viaCmd({ mid: 'b:only', on: true, services: ['sb'], to: '2027-01-31' })).toEqual(
      viaCard({ only: { services: ['sb'], until: '2027-01-31' } }),
    );
    expect(viaCmd({ mid: 'b:no24', on: true, why: ' μητέρα ' })).toEqual(viaCard({ no24: { why: 'μητέρα' } }));
    expect(viaCmd({ mid: 'b:noDow', on: true, days: [6, 0] })).toEqual(viaCard({ noDow: [6, 0] }));
    expect(() => viaCmd({ mid: 'b:only', on: true, services: [] })).toThrow();
    expect(() => viaCmd({ mid: 'b:noDow', on: true, days: [] })).toThrow();
  });
  it('taking a built-in measure keeps his group and his other measures; the last field gone clears the record', () => {
    const { s: s0, a } = world();
    let s = run(s0, { t: 'setCadreDutyOf', cid: a.id, person: { group: 'g1', no24: {}, noDow: [1] } });
    s = run(s, { t: 'setMemberMeasure', cid: a.id, mid: 'b:no24', on: false });
    expect(s.cadreDutyOf![a.id]).toEqual({ group: 'g1', noDow: [1] });
    s = run(s, { t: 'setCadreDutyOf', cid: a.id, person: { noDow: [1] } });
    s = run(s, { t: 'setMemberMeasure', cid: a.id, mid: 'b:noDow', on: false });
    expect(s.cadreDutyOf![a.id]).toBeUndefined();
  });
});

describe('the other commands that write a member keep his measures', () => {
  it('setCadreMember (groups) and the card of «Στοιχεία υπηρεσιών» never drop `measures`', () => {
    let { s, a } = world();
    s = run(s, SAVE('Θηλασμός', { all: true }));
    s = run(s, { t: 'setMemberMeasure', cid: a.id, mid: 'm1', on: true, from: '2026-12-01' });
    s = run(s, { t: 'setCadreMember', gid: 'g1', cid: a.id, on: true });
    expect(s.cadreDutyOf![a.id]).toEqual({ group: 'g1', measures: [{ mid: 'm1', from: '2026-12-01' }] });
    s = run(s, { t: 'setCadreMember', gid: 'g1', cid: a.id, on: false });
    expect(s.cadreDutyOf![a.id]).toEqual({ measures: [{ mid: 'm1', from: '2026-12-01' }] });
  });
});

describe('commands and undo', () => {
  it('saveMeasure: add (m1, m2…), change, hide; names are checked; each is one command', () => {
    let { s } = world();
    s = run(s, SAVE('Θηλασμός', { h24: true, endsAfter: '22:00' }, { t: 'months', n: 6 }, { warn: 14 }));
    expect(s.settings.measures).toEqual([
      { id: 'm1', name: 'Θηλασμός', stops: { h24: true, endsAfter: '22:00' }, length: { t: 'months', n: 6 }, warn: 14 },
    ]);
    s = run(s, SAVE('Δεύτερο', { all: true }));
    expect(s.settings.measures!.map((m) => m.id)).toEqual(['m1', 'm2']);
    s = run(s, {
      t: 'saveMeasure',
      measure: { id: 'm1', name: 'Θηλασμός Β', stops: { h24: true }, length: { t: 'none' } },
    });
    expect(s.settings.measures![0]).toEqual({
      id: 'm1',
      name: 'Θηλασμός Β',
      stops: { h24: true },
      length: { t: 'none' },
    });
    s = run(s, { t: 'saveMeasure', measure: { ...s.settings.measures![1], hidden: true } });
    expect(s.settings.measures![1].hidden).toBe(true);
    s = run(s, { t: 'saveMeasure', measure: { ...s.settings.measures![1], hidden: undefined } });
    expect(s.settings.measures![1].hidden).toBeUndefined();
    const bad = (m: object) => () => run(s, { t: 'saveMeasure', measure: m } as Command);
    expect(bad({ name: ' ', stops: { all: true }, length: { t: 'none' } })).toThrow();
    expect(bad({ name: 'Χωρίς', stops: {}, length: { t: 'none' } })).toThrow();
    expect(bad({ name: 'όχι 24ωρες', stops: { all: true }, length: { t: 'none' } })).toThrow(/ήδη/); // a built-in name
    expect(bad({ name: 'ΔΕΥΤΕΡΟ', stops: { all: true }, length: { t: 'none' } })).toThrow(/ήδη/); // same name, other letters
    expect(bad({ id: 'zz', name: 'Χ', stops: { all: true }, length: { t: 'none' } })).toThrow();
    expect(bad({ name: 'Χ', stops: { all: true }, length: { t: 'months', n: 0 } })).toThrow();
    expect(bad({ name: 'Χ', stops: { all: true }, length: { t: 'none' }, warn: -1 })).toThrow();
  });
  it('setMemberMeasure (own): give, change, end; the reason when the measure asks; a day when it says «until»', () => {
    let { s, a, b } = world();
    s = run(s, SAVE('Με αιτία', { all: true }, { t: 'until' }, { ask: true }));
    expect(() => run(s, { t: 'setMemberMeasure', cid: a.id, mid: 'm1', on: true, to: '2027-01-01', why: '' })).toThrow(
      /αιτία/,
    );
    expect(() => run(s, { t: 'setMemberMeasure', cid: a.id, mid: 'm1', on: true, why: 'x' })).toThrow(/πότε/);
    expect(() =>
      run(s, { t: 'setMemberMeasure', cid: a.id, mid: 'm1', on: true, from: '2027-02-01', to: '2027-01-01', why: 'x' }),
    ).toThrow();
    expect(() => run(s, { t: 'setMemberMeasure', cid: a.id, mid: 'nope', on: true })).toThrow();
    s = run(s, { t: 'setMemberMeasure', cid: a.id, mid: 'm1', on: true, to: '2027-01-01', why: ' γνωμάτευση ' });
    expect(s.cadreDutyOf![a.id].measures).toEqual([{ mid: 'm1', from: T, to: '2027-01-01', why: 'γνωμάτευση' }]);
    s = run(s, {
      t: 'setMemberMeasure',
      cid: a.id,
      mid: 'm1',
      on: true,
      from: '2026-12-01',
      to: '2027-03-01',
      why: 'παράταση',
    });
    expect(s.cadreDutyOf![a.id].measures).toEqual([
      { mid: 'm1', from: '2026-12-01', to: '2027-03-01', why: 'παράταση' },
    ]);
    s = run(s, { t: 'setCadreDutyOf', cid: a.id, person: { ...s.cadreDutyOf![a.id], group: 'g1' } });
    expect(s.cadreDutyOf![a.id].measures).toHaveLength(1); // the card keeps them
    s = run(s, { t: 'setMemberMeasure', cid: a.id, mid: 'm1', on: false });
    expect(s.cadreDutyOf![a.id]).toEqual({ group: 'g1' });
    expect(b.id).not.toBe(a.id);
  });
  it('a measure that members still have cannot be hidden; the others can', () => {
    let { s, a } = world();
    s = run(s, SAVE('Θηλασμός', { all: true }));
    s = run(s, { t: 'setMemberMeasure', cid: a.id, mid: 'm1', on: true });
    expect(() => run(s, { t: 'saveMeasure', measure: { ...s.settings.measures![0], hidden: true } })).toThrow(/ακόμα/);
    s = run(s, { t: 'setMemberMeasure', cid: a.id, mid: 'm1', on: false });
    expect(
      run(s, { t: 'saveMeasure', measure: { ...s.settings.measures![0], hidden: true } }).settings.measures![0].hidden,
    ).toBe(true);
  });
  it('undo: each command is one patch of the keys that already exist (`settings`, `cadreDutyOf`) and reverts', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pa4-'));
    const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
    const st = new Store(dir, WASM);
    await st.open();
    st.commit(run(st.state, { t: 'setSettings', settings: { cadreDuty: CFG }, text: 'δ' }));
    st.commit(run(st.state, { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΑΛΦΑ', first: 'Ο' } }));
    const cid = st.state.cadreList[0].id;
    const p1 = st.commit(run(st.state, SAVE('Θηλασμός', { h24: true })));
    const p2 = st.commit(run(st.state, { t: 'setMemberMeasure', cid, mid: 'm1', on: true, from: '2026-12-01' }));
    const p3 = st.commit(run(st.state, { t: 'setMemberMeasure', cid, mid: 'b:no24', on: true }));
    expect(p1.kvd ?? []).toEqual([]); // the settings are a plain `kv` row, as for every other setting
    expect(p1.kv.put.map((r) => r[0])).toEqual(['settings']);
    expect(p2.kvd).toMatchObject([{ key: 'cadreDutyOf' }]);
    expect(p3.kvd).toMatchObject([{ key: 'cadreDutyOf' }]);
    expect(st.state.cadreDutyOf![cid]).toEqual({ measures: [{ mid: 'm1', from: '2026-12-01' }], no24: {} });
    st.revert(p3);
    expect(st.state.cadreDutyOf![cid]).toEqual({ measures: [{ mid: 'm1', from: '2026-12-01' }] });
    st.revert(p2);
    expect(st.state.cadreDutyOf![cid]).toBeUndefined();
    st.revert(p1);
    expect(st.state.settings.measures).toBeUndefined();
    st.close();
  });
});

describe('measureBlocks', () => {
  const given = (stops: object, length: object = { t: 'none' }, mm: object = {}, hol?: object) => {
    let { s, a } = world();
    if (hol) s = run(s, { t: 'setSettings', settings: hol, text: 'δ' });
    s = run(s, SAVE('Μέτρο', stops, length));
    s = run(s, { t: 'setMemberMeasure', cid: a.id, mid: 'm1', on: true, from: '2026-12-10', ...mm });
    return {
      s,
      a,
      hit: (id: string | undefined, d: string) => measureBlocks(s, a.id, id ? svc(s, id) : undefined, d).length > 0,
    };
  };
  it('all: every service and no service, from the first day to the last; the day after it is free', () => {
    const { hit } = given({ all: true }, { t: 'until' }, { to: '2026-12-20' });
    expect(hit('sa', '2026-12-09')).toBe(false);
    expect(hit('sa', '2026-12-10')).toBe(true);
    expect(hit('sb', '2026-12-15')).toBe(true);
    expect(hit(undefined, '2026-12-15')).toBe(true);
    expect(hit('sa', '2026-12-20')).toBe(true);
    expect(hit('sa', '2026-12-21')).toBe(false); // ends by itself the next day
  });
  it('except: every service that is not in the list; without a service nothing (like «μόνο»)', () => {
    const { hit } = given({ except: ['sb'] });
    expect(hit('sa', '2026-12-12')).toBe(true);
    expect(hit('sc', '2026-12-12')).toBe(true);
    expect(hit('sb', '2026-12-12')).toBe(false);
    expect(hit(undefined, '2026-12-12')).toBe(false);
  });
  it('h24: only the 24-hour services', () => {
    const { hit } = given({ h24: true });
    expect(hit('sa', '2026-12-12')).toBe(true);
    expect(hit('sb', '2026-12-12')).toBe(false);
  });
  it('weekdays and holidays need no service; holidays are the official and the own ones', () => {
    const { hit } = given({ dows: [6, 0] });
    expect(hit('sb', '2026-12-12')).toBe(true); // Saturday
    expect(hit('sb', '2026-12-13')).toBe(true); // Sunday
    expect(hit('sb', '2026-12-14')).toBe(false); // Monday
    expect(hit(undefined, '2026-12-12')).toBe(true);
    const h = given(
      { holidays: true },
      { t: 'none' },
      { from: '2026-12-01' },
      { holidays: { '2026-12-16': 'Γιορτή μονάδας' } },
    );
    expect(h.hit('sa', '2026-12-25')).toBe(true); // Christmas, official
    expect(h.hit('sa', '2026-12-16')).toBe(true); // own
    expect(h.hit('sa', '2026-12-17')).toBe(false);
  });
  it('endsAfter: a 24-hour service ends the next day (after any time of the day it starts); the edge is «not after»', () => {
    const { s, a } = given({ endsAfter: '22:00' });
    expect(svcEndMin(s.settings, svc(s, 'sa'))).toBe(14 * 60 + 1440); // dutyStart 14:00 of the next day
    expect(measureBlocks(s, a.id, svc(s, 'sa'), '2026-12-12')).toHaveLength(1);
    expect(measureBlocks(s, a.id, svc(s, 'sb'), '2026-12-12')).toHaveLength(0); // no hours known: never stopped by the hour
  });
  it('endsAfter with a service tied to a «Μόνο στελέχη» post that has hours (evening and overnight)', () => {
    const cfg = {
      groups: [
        {
          id: 'g1',
          name: 'Α',
          services: [
            { id: 'sd', name: 'Βράδυ', short: 'ΒΡ', perDay: 1, h24: false, hkCol: '' },
            { id: 'se', name: 'Νύχτα', short: 'ΝΥ', perDay: 1, h24: false, hkCol: '' },
          ],
        },
      ],
    } as unknown as CadreDutyCfg;
    let { s, a } = world();
    s = run(s, { t: 'setSettings', settings: { cadreDuty: cfg }, text: 'δ' });
    s = run(s, {
      t: 'addBlock',
      phase: s.settings.phase,
      name: 'Βραδινός',
      armed: false,
      n: 1,
      hrs: '14:00-22:00',
      who: 'cadre',
      cadreGroup: 'g1',
      cadreAs: 'sd',
    });
    s = run(s, {
      t: 'addBlock',
      phase: s.settings.phase,
      name: 'Νυχτερινός',
      armed: false,
      n: 1,
      hrs: '22:00-06:00',
      who: 'cadre',
      cadreGroup: 'g1',
      cadreAs: 'se',
    });
    expect(svcEndMin(s.settings, cfg.groups[0].services[0])).toBe(22 * 60);
    expect(svcEndMin(s.settings, cfg.groups[0].services[1])).toBe(6 * 60 + 1440); // overnight: ends the next morning
    s = run(s, SAVE('Μέτρο', { endsAfter: '22:00' }));
    s = run(s, { t: 'setMemberMeasure', cid: a.id, mid: 'm1', on: true, from: '2026-12-01' });
    const at = (id: string) =>
      measureBlocks(
        s,
        a.id,
        cfg.groups[0].services.find((v) => v.id === id),
        '2026-12-05',
      ).length;
    expect(at('sd')).toBe(0); // ends at 22:00, not after 22:00
    expect(at('se')).toBe(1); // ends 06:00 of the next day
    s = run(s, { t: 'saveMeasure', measure: { ...s.settings.measures![0], stops: { endsAfter: '21:59' } } });
    expect(at('sd')).toBe(1);
  });
  it('«N months»: the last day is the day before the same day N months later; a stored `to` wins (that is «Παράταση»)', () => {
    expect(monthsEnd('2026-03-01', 6)).toBe('2026-08-31');
    expect(monthsEnd('2026-08-31', 6)).toBe('2027-02-27'); // 31/08 + 6 months clamps to 28/02, minus a day
    expect(monthsEnd('2026-12-15', 1)).toBe('2027-01-14');
    expect(monthsEnd('2026-12-15', 12)).toBe('2027-12-14');
    const { hit, s, a } = given({ all: true }, { t: 'months', n: 2 }, { from: '2026-12-10' });
    expect(hit('sa', '2027-02-09')).toBe(true);
    expect(hit('sa', '2027-02-10')).toBe(false);
    const m = readMeasures(s.settings.measures)[0];
    const mm = readMemberMeasures(s.cadreDutyOf![a.id].measures)[0];
    expect(memberEnd(m, mm)).toBe('2027-02-09');
    expect(memberEnd(m, { ...mm, to: '2027-03-31' })).toBe('2027-03-31');
    expect(memberEnd(undefined, mm)).toBeNull();
  });
  it('two measures give two reasons; a hidden measure still stops; a measure id that is gone is ignored', () => {
    let { s, a } = world();
    s = run(s, SAVE('Α', { all: true }));
    s = run(s, SAVE('Β', { h24: true }));
    s = run(s, { t: 'setMemberMeasure', cid: a.id, mid: 'm1', on: true, from: '2026-12-01' });
    s = run(s, { t: 'setMemberMeasure', cid: a.id, mid: 'm2', on: true, from: '2026-12-01', to: '2026-12-31' });
    expect(measureBlocks(s, a.id, svc(s, 'sa'), '2026-12-15').map((h) => h.mid)).toEqual(['m1', 'm2']);
    expect(measureBlocks(s, a.id, svc(s, 'sa'), '2026-12-15')[1].text).toBe('Ευεργετικό μέτρο «Β» ως 31/12/2026');
    const gone = { ...s, settings: { ...s.settings, measures: [] } };
    expect(measureBlocks(gone, a.id, svc(s, 'sa'), '2026-12-15')).toEqual([]);
    const other = world().b;
    expect(measureBlocks(s, other.id, svc(s, 'sa'), '2026-12-15')).toEqual([]);
  });
});

describe('«Λήξεις»', () => {
  it('own measure ends and the built-in `until` become rows of the kind «measure»; the days of warning follow the rules', () => {
    let { s, a, b } = world();
    s = run(s, SAVE('Θηλασμός', { h24: true }, { t: 'until' }, { warn: 14 }));
    s = run(s, { t: 'setMemberMeasure', cid: a.id, mid: 'm1', on: true, from: '2026-12-01', to: '2026-12-28' });
    s = run(s, { t: 'setCadreDutyOf', cid: b.id, person: { no24: { until: '2026-12-20' } } });
    const rows = endsOf(s, T, 30).filter((r) => r.kind === 'measure');
    expect(rows.map((r) => [r.day, r.what, r.warnDays, r.refs])).toEqual([
      ['2026-12-20', 'Όχι 24ωρες', 7, [{ t: 'measure', cid: b.id, mid: 'b:no24' }]],
      ['2026-12-28', 'Θηλασμός', 14, [{ t: 'measure', cid: a.id, mid: 'm1' }]],
    ]);
    expect(rows[0].daysLeft).toBe(5);
    // the user's own number for the item wins over the measure's own; the switch of the kind turns them all off
    const set = (endDays: object) =>
      endsOf(run(s, { t: 'setSettings', settings: { endDays }, text: 'δ' } as Command), T, 30).filter(
        (r) => r.kind === 'measure',
      );
    expect(set({ items: { measure: { ΘΗΛΑΣΜΟΣ: 3 } } }).find((r) => r.what === 'Θηλασμός')?.warnDays).toBe(3);
    expect(set({ kinds: { measure: 20 } }).map((r) => r.warnDays)).toEqual([20, 14]);
    expect(set({ kinds: { measure: false } })).toEqual([]);
  });
  it('an ended measure, a measure with no end and a measure of a member out of the strength make no row', () => {
    let { s, a, b } = world();
    s = run(s, SAVE('Θηλασμός', { h24: true }, { t: 'until' }));
    s = run(s, { t: 'setMemberMeasure', cid: a.id, mid: 'm1', on: true, from: '2026-10-01', to: '2026-12-14' });
    s = run(s, { t: 'setCadreDutyOf', cid: b.id, person: { none: {}, noDow: [1] } });
    expect(endsOf(s, T, 60).filter((r) => r.kind === 'measure')).toEqual([]);
    s = run(s, SAVE('Άλλο', { all: true }));
    s = run(s, { t: 'setMemberMeasure', cid: b.id, mid: 'm2', on: true, from: '2026-12-01', to: '2026-12-20' });
    expect(endsOf(s, T, 30).filter((r) => r.kind === 'measure')).toHaveLength(1);
    s = { ...s, cadreList: s.cadreList.map((c) => (c.id === b.id ? { ...c, active: false } : c)) };
    expect(endsOf(s, T, 30).filter((r) => r.kind === 'measure')).toEqual([]);
  });
});
