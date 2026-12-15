// PA.6a «Σ.Ι. και καταστάσεις» of the cadre: the rules (`si`, status per service), the defaults equal to today, the reader, the cell
// helpers, the command and the cell «Σ.Ι.» of «Ποιος κάνει τι». Fake names only.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { AppState, CadreDutyCfg } from '../src/shared/domain';
import { autoFill, dutyCfgOf, eligibility, serviceOf, RESTRICTION_CODES } from '../src/shared/cadreDuty';
import { availShare } from '../src/core/cadre/dutyAvail';
import {
  cadreSiRows,
  cadreStRows,
  readCadreWho,
  resetTable,
  setAll,
  setCell,
  siBlock,
  siDoes,
  stDoes,
} from '../src/core/cadre/cadreWhoRules';
import { serviceCell } from '../src/core/cadre/whoCadre';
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
const absent = (s: AppState, cid: string, kind: string): AppState => ({
  ...s,
  cadreAbs: [{ id: 'z1', cid, kind, from: '2026-12-20', to: '2026-12-20' }],
});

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

describe('with no Σ.Ι. and no `cadreWho` everything is as before', () => {
  it('the 8 seeded fills have the hashes of main', () => {
    expect(seededFills({ apply, autoFill }, [1, 2, 3, 4, 5, 6, 7, 8])).toEqual(BASE_HASHES);
  });
  it('the reasons of a member: no `si`; a status blocks every service, with the old text', () => {
    let s = world();
    const a = s.cadreList[0];
    s = absent(s, a.id, 'ey');
    for (const id of ['sa', 'sb']) {
      const codes = eligibility(s, a, '2026-12-20', svc(s, id)).map((x) => x.code);
      expect(codes).toContain('state');
      expect(codes).not.toContain('si');
    }
    expect(eligibility(s, a, '2026-12-20').some((x) => x.code === 'state')).toBe(true);
  });
});

describe('the rule `si`', () => {
  it('the code is a restriction; the text names the service and the Σ.Ι.', () => {
    let s = world();
    const a = s.cadreList[0];
    s = run(s, { t: 'saveCadre', cadre: { ...a, si: 'Ι3 ΧΩΡΙΣ ΟΠΛΟ' } });
    s = run(s, { t: 'setCadreWho', cadreWho: setCell(undefined, 'si', 'Ι3 ΧΩΡΙΣ ΟΠΛΟ', 'sb', false) });
    const r = eligibility(s, s.cadreList[0], '2026-12-20', svc(s, 'sb')).find((x) => x.code === 'si');
    expect(r?.text).toBe('Δεν κάνει ΗΜ (Σ.Ι. Ι3 ΧΩΡΙΣ ΟΠΛΟ)');
    expect(RESTRICTION_CODES).toContain('si');
    expect(eligibility(s, s.cadreList[0], '2026-12-20', svc(s, 'sa')).some((x) => x.code === 'si')).toBe(false);
    expect(siBlock(s, s.cadreList[1], svc(s, 'sb'))).toBeNull(); // another member has no Σ.Ι.
  });
  it('the fill never puts him on that service; availShare follows', () => {
    let s = world();
    const a = s.cadreList[0];
    s = run(s, { t: 'saveCadre', cadre: { ...a, si: 'Ι1' } });
    s = run(s, { t: 'setCadreWho', cadreWho: setCell(undefined, 'si', 'Ι1', 'sb', false) });
    const add = autoFill(s, '2026-12').add;
    expect(add.filter((x) => x.cid === a.id && x.svc === 'sb')).toEqual([]);
    expect(add.filter((x) => x.cid === a.id && x.svc === 'sa').length).toBeGreaterThan(0);
    expect(availShare(s, s.cadreList[0], '2026-12')).toBe(1);
    s = run(s, { t: 'setCadreWho', cadreWho: setAll(s.settings.cadreWho, 'si', cadreSiRows(), ['sa', 'sb'], false) });
    expect(availShare(s, s.cadreList[0], '2026-12')).toBe(0);
  });
  it('a cell of «Ποιος κάνει τι» is `si` with the tip', () => {
    let s = world();
    s = run(s, { t: 'saveCadre', cadre: { ...s.cadreList[0], si: 'Ι4' } });
    s = run(s, { t: 'setCadreWho', cadreWho: setCell(undefined, 'si', 'Ι4', 'sa', false) });
    expect(serviceCell(s, s.cadreList[0], svc(s, 'sa'), T)).toEqual({
      kind: 'si',
      text: 'Σ.Ι. Ι4: δεν κάνει Α24 (Σ.Ι. και καταστάσεις)',
    });
    expect(serviceCell(s, s.cadreList[0], svc(s, 'sb'), T).kind).toBe('yes');
  });
  it('saveCadre keeps `si` when the command does not send it; an empty string clears it', () => {
    let s = world();
    const a = s.cadreList[0];
    s = run(s, { t: 'saveCadre', cadre: { ...a, si: ' Ι2 ' } });
    expect(s.cadreList[0].si).toBe('Ι2');
    const { si: _si, ...noSi } = s.cadreList[0];
    s = run(s, { t: 'saveCadre', cadre: noSi });
    expect(s.cadreList[0].si).toBe('Ι2');
    s = run(s, { t: 'saveCadre', cadre: { ...noSi, si: '' } });
    expect(s.cadreList[0].si).toBeUndefined();
  });
});

describe('a status that does the service', () => {
  it('«Ναι» removes the reason `state` only for that service; the fill and availShare follow', () => {
    let s = world();
    const a = s.cadreList[0];
    s = run(s, { t: 'setCadreWho', cadreWho: setCell(undefined, 'st', 'ey', 'sb', true, 'ey') });
    s = absent(s, a.id, 'ey');
    expect(eligibility(s, a, '2026-12-20', svc(s, 'sb')).some((x) => x.code === 'state')).toBe(false);
    expect(eligibility(s, a, '2026-12-20', svc(s, 'sa')).some((x) => x.code === 'state')).toBe(true);
    expect(eligibility(s, a, '2026-12-20').some((x) => x.code === 'state')).toBe(true); // no service: as before
    expect(availShare(s, a, '2026-12')).toBe(1);
    const add = autoFill(s, '2026-12').add;
    expect(add.some((x) => x.cid === a.id && x.date === '2026-12-20' && x.svc === 'sa')).toBe(false);
  });
});

describe('the reader, the rows and the cell helpers', () => {
  it('readCadreWho drops junk and never throws', () => {
    expect(readCadreWho(null)).toBeUndefined();
    expect(readCadreWho('x')).toBeUndefined();
    expect(readCadreWho({ si: { Ι1: { a: 'yes', b: false }, Ι2: 5, Ι3: {} }, st: [] })).toEqual({
      si: { Ι1: { b: false } },
    });
    expect(siDoes({ settings: { cadreWho: { si: { Ι1: { a: 3 } } } } } as unknown as AppState, 'Ι1', 'a')).toBe(true);
  });
  it('the rows: the Σ.Ι. of the soldiers; the kinds that are not «Υπηρεσία» and not an absence', () => {
    expect(cadreSiRows().map((r) => r.key)).toEqual(['Ι1', 'Ι2', 'Ι3', 'Ι3 ΜΕ ΟΠΛΟ', 'Ι3 ΧΩΡΙΣ ΟΠΛΟ', 'Ι4']);
    const keys = cadreStRows().map((r) => r.key);
    expect(keys).toContain('ey');
    expect(keys).not.toContain('yp');
    expect(keys).not.toContain('ka');
    expect(keys).not.toContain('nos');
  });
  it('defaults: Σ.Ι. «Ναι»; a status «Ναι» only for the column yp', () => {
    const s = { settings: {} } as AppState;
    expect(siDoes(s, 'Ι1', 'x')).toBe(true);
    expect(stDoes(s, 'yp', 'yp', 'x')).toBe(true);
    expect(stDoes(s, 'ey', 'ey', 'x')).toBe(false);
  });
  it('setCell drops a cell equal to its default, empty rows and tables; resetTable and setAll', () => {
    const a = setCell(undefined, 'si', 'Ι1', 'a', false);
    expect(a).toEqual({ si: { Ι1: { a: false } } });
    expect(setCell(a, 'si', 'Ι1', 'a', true)).toBeUndefined();
    const b = setCell(a, 'st', 'ey', 'a', true, 'ey');
    expect(b).toEqual({ si: { Ι1: { a: false } }, st: { ey: { a: true } } });
    expect(setCell(b, 'st', 'ey', 'a', false, 'ey')).toEqual(a);
    expect(resetTable(b, 'si')).toEqual({ st: { ey: { a: true } } });
    expect(resetTable(resetTable(b, 'si'), 'st')).toBeUndefined();
    expect(setAll(b, 'si', cadreSiRows(), ['a'], true)).toEqual({ st: { ey: { a: true } } });
  });
});

describe('the command setCadreWho', () => {
  it('writes only settings.cadreWho; undefined removes the key; the text is the one given', () => {
    const s = world();
    const w = setCell(undefined, 'si', 'Ι1', 'sa', false);
    const r = apply(s, { t: 'setCadreWho', cadreWho: w, text: 'τ' }, { today: T, newId: () => 'q' });
    expect(r.text).toBe('τ');
    expect(r.state.settings.cadreWho).toEqual(w);
    expect({ ...r.state, settings: { ...r.state.settings, cadreWho: undefined } }).toEqual({
      ...s,
      settings: { ...s.settings, cadreWho: undefined },
    });
    const off = run(r.state, { t: 'setCadreWho', cadreWho: undefined });
    expect('cadreWho' in off.settings).toBe(false);
  });
});
