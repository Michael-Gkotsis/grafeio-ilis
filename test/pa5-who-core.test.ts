// PA.5 «Ποιος κάνει τι» of the cadre: the field `skip`, its rule in the eligibility, the fill and `availShare`, the command
// `setCadreSkip` (and its undo), `cleanPerson`, and the cells of the table (`serviceCell`, `memberChips`, `limitShort`). Fake names only.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Store } from '../src/main/db';
import { apply, type Command } from '../src/shared/commands';
import type { AppState, CadreDutyCfg } from '../src/shared/domain';
import {
  autoFill,
  cleanPerson,
  dutyCfgOf,
  eligibility,
  personOf,
  serviceOf,
  RESTRICTION_CODES,
} from '../src/shared/cadreDuty';
import { availShare } from '../src/core/cadre/dutyAvail';
import { limitShort, memberChips, serviceCell } from '../src/core/cadre/whoCadre';
import { fakeState } from './fixtures';
import { seededFills } from './support/pa4-fill-seeds';

let n = 0;
const T = '2026-12-15';
const run = (s: AppState, c: Command) => apply(s, c, { today: T, newId: () => 'k' + ++n }).state;
const CFG = {
  groups: [
    {
      id: 'g1',
      name: 'Α',
      services: [
        { id: 'sa', name: '24ωρη', short: 'Α24', perDay: 1, h24: true, hkCol: '' },
        { id: 'sb', name: 'Ημερήσια', short: 'ΗΜ', perDay: 1, h24: false, hkCol: '' },
      ],
    },
    { id: 'g2', name: 'Β', services: [{ id: 'sc', name: 'Βραδινή', short: 'ΒΡ', perDay: 1, h24: false, hkCol: '' }] },
  ],
  limits: { off: { base: 30, extra: 0 }, nco: { base: 4, extra: 1 } },
  rest: 0,
  carry: false,
  fairHol: false,
} as unknown as CadreDutyCfg;

function world() {
  let s = run(fakeState(20), { t: 'setSettings', settings: { cadreDuty: CFG }, text: 'δ' });
  for (const l of ['ΑΛΦΑ', 'ΒΗΤΑ', 'ΓΑΜΑ'])
    s = run(s, { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: l, first: 'Ο' } });
  for (const c of s.cadreList) s = run(s, { t: 'setCadreDutyOf', cid: c.id, person: { group: 'g1' } });
  return s;
}
const svc = (s: AppState, id: string) => serviceOf(dutyCfgOf(s.settings), id)!.svc;

const BASE_HASHES = [
  '5327138d6b9ceb27fe6235d02e990389b76a9e58',
  '3702b381d678e90981e1716954977f598ca11dd1',
  '3aaef543c9e1c59df29f07984094a69cf1f79aec',
  'f8bf43c4cea3cd35132a5aa859c769aab10ac9a8',
  'f816ee4ab7ac59c030f87d19529e15aec0dec541',
  '7446f0fc735b6ecbafc6cacbe75474eafeb96529',
  'f0589271d871f8da1ae3e9c27d28f6b18cca25d1',
  '8a561333eb24f76c83218a161d0897f78fc82dfc',
];

describe('with no `skip` everything is as before', () => {
  it('the 8 seeded fills have the hashes of main (the same as before PA.4 and PA.5)', () => {
    expect(seededFills({ apply, autoFill }, [1, 2, 3, 4, 5, 6, 7, 8])).toEqual(BASE_HASHES);
  });
});

describe('the rule `skip`', () => {
  it('the eligibility gives the code `skip`, a restriction, with the short name of the service', () => {
    let s = world();
    const a = s.cadreList[0];
    s = run(s, { t: 'setCadreSkip', cid: a.id, svc: 'sb', on: true });
    const r = eligibility(s, a, '2026-12-20', svc(s, 'sb')).find((x) => x.code === 'skip');
    expect(r?.text).toBe('Δεν κάνει ΗΜ (Ποιος κάνει τι)');
    expect(RESTRICTION_CODES).toContain('skip');
    expect(eligibility(s, a, '2026-12-20', svc(s, 'sa')).some((x) => x.code === 'skip')).toBe(false);
  });
  it('the fill never puts him on that service, and puts him on the other one', () => {
    let s = world();
    const a = s.cadreList[0];
    s = run(s, { t: 'setCadreSkip', cid: a.id, svc: 'sb', on: true });
    const add = autoFill(s, '2026-12').add;
    expect(add.filter((x) => x.cid === a.id && x.svc === 'sb')).toEqual([]);
    expect(add.filter((x) => x.cid === a.id && x.svc === 'sa').length).toBeGreaterThan(0);
    expect(add.filter((x) => x.cid !== a.id && x.svc === 'sb').length).toBeGreaterThan(0);
  });
  it('availShare: skipping every service of his group leaves no part of the month; one service leaves all of it', () => {
    let s = world();
    const a = s.cadreList[0];
    expect(availShare(s, a, '2026-12')).toBe(1);
    s = run(s, { t: 'setCadreSkip', cid: a.id, svc: 'sa', on: true });
    expect(availShare(s, a, '2026-12')).toBe(1);
    s = run(s, { t: 'setCadreSkip', cid: a.id, svc: 'sb', on: true });
    expect(availShare(s, a, '2026-12')).toBe(0);
  });
});

describe('the command setCadreSkip', () => {
  it('turns it on and off, with the text; an empty list leaves no `skip` and no empty person', () => {
    let s = world();
    const a = s.cadreList[0];
    const r = apply(s, { t: 'setCadreSkip', cid: a.id, svc: 'sb', on: true }, { today: T, newId: () => 'q' });
    expect(r.text).toBe('Ποιος κάνει τι: ΛΧΙΑΣ ΑΛΦΑ, ΗΜ: Όχι');
    s = r.state;
    expect(personOf(s, a.id)).toEqual({ group: 'g1', skip: ['sb'] });
    s = run(s, { t: 'setCadreSkip', cid: a.id, svc: 'sb', on: true }); // twice: still one id
    expect(personOf(s, a.id).skip).toEqual(['sb']);
    const off = apply(s, { t: 'setCadreSkip', cid: a.id, svc: 'sb', on: false }, { today: T, newId: () => 'q' });
    expect(off.text).toBe('Ποιος κάνει τι: ΛΧΙΑΣ ΑΛΦΑ, ΗΜ: Ναι');
    expect(personOf(off.state, a.id)).toEqual({ group: 'g1' });
  });
  it('refuses an unknown member or service', () => {
    const s = world();
    expect(() => run(s, { t: 'setCadreSkip', cid: 'nope', svc: 'sb', on: true })).toThrow();
    expect(() => run(s, { t: 'setCadreSkip', cid: s.cadreList[0].id, svc: 'zz', on: true })).toThrow();
  });
  it('cleanPerson keeps `skip` (once each), drops an empty list', () => {
    expect(cleanPerson({ skip: ['a', 'a', 'b', ''] })).toEqual({ skip: ['a', 'b'] });
    expect(cleanPerson({ skip: [] })).toBeNull();
  });
  it('undo: one patch of the key `cadreDutyOf`, which reverts', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pa5-'));
    const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
    const st = new Store(dir, WASM);
    await st.open();
    st.commit(run(st.state, { t: 'setSettings', settings: { cadreDuty: CFG }, text: 'δ' }));
    st.commit(run(st.state, { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΑΛΦΑ', first: 'Ο' } }));
    const cid = st.state.cadreList[0].id;
    const p = st.commit(run(st.state, { t: 'setCadreSkip', cid, svc: 'sb', on: true }));
    expect(p.kvd).toMatchObject([{ key: 'cadreDutyOf' }]);
    expect(st.state.cadreDutyOf![cid]).toEqual({ skip: ['sb'] });
    st.revert(p);
    expect(st.state.cadreDutyOf?.[cid]).toBeUndefined();
    st.close();
  });
});

describe('serviceCell', () => {
  const cell = (s: AppState, i: number, id: string) => serviceCell(s, s.cadreList[i], svc(s, id), T);
  it('«—» when his groups do not have the service; «Ναι» otherwise; «Όχι» after the command', () => {
    let s = world();
    expect(cell(s, 0, 'sc').kind).toBe('none');
    expect(cell(s, 0, 'sa').kind).toBe('yes');
    s = run(s, { t: 'setCadreSkip', cid: s.cadreList[0].id, svc: 'sa', on: true });
    expect(cell(s, 0, 'sa').kind).toBe('no');
    expect(cell(s, 1, 'sa').kind).toBe('yes');
  });
  it('a member in two groups has a cell for the services of both', () => {
    let s = world();
    s = run(s, { t: 'setCadreMember', gid: 'g2', cid: s.cadreList[0].id, on: true });
    expect(cell(s, 0, 'sc').kind).toBe('yes');
  });
  it('the built-in measures make «μέτρο» with the reason of the eligibility and the id of the measure', () => {
    let s = world();
    s = run(s, { t: 'setMemberMeasure', cid: s.cadreList[0].id, mid: 'b:no24', on: true, to: '2027-01-31' });
    s = run(s, { t: 'setMemberMeasure', cid: s.cadreList[1].id, mid: 'b:only', on: true, services: ['sb'] });
    s = run(s, { t: 'setMemberMeasure', cid: s.cadreList[2].id, mid: 'b:none', on: true });
    expect(cell(s, 0, 'sa')).toEqual({ kind: 'measure', mid: 'b:no24', text: 'Όχι 24ωρες ως 31/01/2027' });
    expect(cell(s, 0, 'sb').kind).toBe('yes');
    expect(cell(s, 1, 'sa')).toMatchObject({ kind: 'measure', mid: 'b:only' });
    expect(cell(s, 1, 'sb').kind).toBe('yes');
    expect(cell(s, 2, 'sb')).toMatchObject({ kind: 'measure', mid: 'b:none' });
  });
  it('an own measure that stops the service makes «μέτρο»; one that stops only weekdays does not; a measure beats «Όχι»', () => {
    let s = world();
    s = run(s, { t: 'saveMeasure', measure: { name: 'Θηλασμός', stops: { h24: true }, length: { t: 'none' } } });
    s = run(s, {
      t: 'saveMeasure',
      measure: { name: 'ΣΚ', stops: { dows: [0, 6], holidays: true }, length: { t: 'none' } },
    });
    s = run(s, {
      t: 'setMemberMeasure',
      cid: s.cadreList[0].id,
      mid: 'm1',
      on: true,
      from: '2026-12-01',
      why: 'παιδί',
    });
    s = run(s, { t: 'setMemberMeasure', cid: s.cadreList[1].id, mid: 'm2', on: true, from: '2026-12-01' });
    s = run(s, { t: 'setCadreSkip', cid: s.cadreList[0].id, svc: 'sa', on: true });
    expect(cell(s, 0, 'sa')).toEqual({ kind: 'measure', mid: 'm1', text: 'Ευεργετικό μέτρο «Θηλασμός» (παιδί)' });
    expect(cell(s, 1, 'sa').kind).toBe('yes'); // weekday-only: not a «μέτρο» cell
    expect(cell(s, 1, 'sb').kind).toBe('yes');
  });
  it('a measure that has not started or has ended makes no «μέτρο»', () => {
    let s = world();
    s = run(s, { t: 'saveMeasure', measure: { name: 'Θηλασμός', stops: { all: true }, length: { t: 'until' } } });
    s = run(s, {
      t: 'setMemberMeasure',
      cid: s.cadreList[0].id,
      mid: 'm1',
      on: true,
      from: '2027-01-10',
      to: '2027-02-01',
    });
    s = run(s, {
      t: 'setMemberMeasure',
      cid: s.cadreList[1].id,
      mid: 'm1',
      on: true,
      from: '2026-10-10',
      to: '2026-11-01',
    });
    expect(cell(s, 0, 'sa').kind).toBe('yes');
    expect(cell(s, 1, 'sa').kind).toBe('yes');
  });
});

describe('memberChips and limitShort', () => {
  it('the measures of a member today or later, short; ended ones are left out', () => {
    let s = world();
    s = run(s, {
      t: 'saveMeasure',
      measure: { name: 'Μητέρα ανηλίκου', stops: { h24: true }, length: { t: 'until' } },
    });
    const [a, b] = s.cadreList;
    s = run(s, { t: 'setMemberMeasure', cid: a.id, mid: 'm1', on: true, from: '2026-12-01', to: '2027-02-14' });
    s = run(s, { t: 'setMemberMeasure', cid: a.id, mid: 'b:noDow', on: true, days: [5, 6] });
    s = run(s, { t: 'setMemberMeasure', cid: a.id, mid: 'b:only', on: true, services: ['sa', 'sb'] });
    s = run(s, { t: 'setMemberMeasure', cid: b.id, mid: 'b:no24', on: true, to: '2026-12-01' });
    const chips = memberChips(s, T);
    expect(chips.get(a.id)).toEqual([
      { mid: 'b:only', text: 'Μόνο Α24, ΗΜ' },
      { mid: 'b:noDow', text: 'Όχι Παρ, Σάβ' },
      { mid: 'm1', text: 'Μητέρα ανηλίκου · 14/02' },
    ]);
    expect(chips.has(b.id)).toBe(false);
  });
  it('the limit as the duty screen shows it, and whether it is his own', () => {
    let s = world();
    const a = s.cadreList[0];
    expect(limitShort(s, a, T)).toEqual({ text: '4+1', own: false });
    s = run(s, { t: 'setCadreDutyOf', cid: a.id, person: { group: 'g1', limit: 6 } });
    expect(limitShort(s, a, T)).toEqual({ text: '6+1', own: true });
  });
});
