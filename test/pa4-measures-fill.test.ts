// PA.4 «Ευεργετικά Μέτρα»: the cadre fill. With no own measure the fill is the same as before (the hashes were made with the code
// of main, before PA.4); with an own measure a member is never put on a service it stops, and he is put elsewhere as before.
// Fake names only.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { AppState, CadreDutyCfg } from '../src/shared/domain';
import { autoFill, eligibility, monthCheck, serviceOf, dutyCfgOf } from '../src/shared/cadreDuty';
import { fakeState } from './fixtures';
import { seededFills } from './support/pa4-fill-seeds';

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

let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: '2026-11-17', newId: () => 'p' + ++n }).state;

describe('no own measure: the cadre fill is the same as before PA.4', () => {
  it('8 seeded states, two months each: the full result of autoFill has the hash of main', () => {
    expect(seededFills({ apply, autoFill }, [1, 2, 3, 4, 5, 6, 7, 8])).toEqual(BASE_HASHES);
  });
  it('the seeds really fill (the check is not about empty results)', () => {
    let s = run(fakeState(20), {
      t: 'setSettings',
      settings: {
        cadreDuty: {
          groups: [
            { id: 'g1', name: 'Α', services: [{ id: 's1', name: 'Α', short: 'Α', perDay: 1, h24: true, hkCol: '' }] },
          ],
        } as Partial<CadreDutyCfg> as CadreDutyCfg,
      },
      text: 'δ',
    });
    s = run(s, { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΕΠΩΝΥΜΟ', first: 'ΟΝΟΜΑ' } });
    s = run(s, { t: 'setCadreDutyOf', cid: s.cadreList[0].id, person: { group: 'g1' } });
    expect(autoFill(s, '2026-12').add.length).toBeGreaterThan(0);
  });
});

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
  limits: { off: { base: 30, extra: 0 }, nco: { base: 30, extra: 0 } },
  rest: 0,
  carry: false,
  fairHol: false,
} as unknown as CadreDutyCfg;

function world(): AppState {
  let s = run(fakeState(20), { t: 'setSettings', settings: { cadreDuty: CFG }, text: 'δ' });
  for (let i = 0; i < 4; i++)
    s = run(s, { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΜΕΛΟΣ' + i, first: 'Ο' } });
  for (const c of s.cadreList) s = run(s, { t: 'setCadreDutyOf', cid: c.id, person: { group: 'g1' } });
  return s;
}
const apply0 = (s: AppState, ym: string) => autoFill(s, ym).add;

describe('an own measure in the fill', () => {
  it('«Όχι 24ωρες» of the measure: he is never on the 24-hour service, and is put on the other one as before', () => {
    let s = world();
    s = run(s, { t: 'saveMeasure', measure: { name: 'Θηλασμός', stops: { h24: true }, length: { t: 'none' } } });
    const who = s.cadreList[0].id;
    s = run(s, { t: 'setMemberMeasure', cid: who, mid: 'm1', on: true, from: '2026-12-01' });
    const add = apply0(s, '2026-12');
    expect(add.filter((x) => x.cid === who && x.svc === 'sa')).toEqual([]);
    expect(add.filter((x) => x.cid === who && x.svc === 'sb').length).toBeGreaterThan(0);
    // the other members are still put on both services
    expect(add.filter((x) => x.cid !== who && x.svc === 'sa').length).toBeGreaterThan(0);
  });
  it('«Όλες οι υπηρεσίες» from the 10th to the 20th: not one duty in those days, duties before and after', () => {
    let s = world();
    s = run(s, { t: 'saveMeasure', measure: { name: 'Άδεια μέτρου', stops: { all: true }, length: { t: 'until' } } });
    const who = s.cadreList[1].id;
    s = run(s, { t: 'setMemberMeasure', cid: who, mid: 'm1', on: true, from: '2026-12-10', to: '2026-12-20' });
    const mine = apply0(s, '2026-12').filter((x) => x.cid === who);
    expect(mine.filter((x) => x.date >= '2026-12-10' && x.date <= '2026-12-20')).toEqual([]);
    expect(mine.some((x) => x.date < '2026-12-10')).toBe(true);
    expect(mine.some((x) => x.date > '2026-12-20')).toBe(true);
  });
  it('a measure that ended does not change the fill at all (the same result as without it)', () => {
    const s0 = world();
    let s = run(s0, { t: 'saveMeasure', measure: { name: 'Παλιό', stops: { all: true }, length: { t: 'until' } } });
    s = run(s, {
      t: 'setMemberMeasure',
      cid: s.cadreList[2].id,
      mid: 'm1',
      on: true,
      from: '2026-10-01',
      to: '2026-11-30',
    });
    expect(autoFill(s, '2026-12')).toEqual(autoFill(s0, '2026-12'));
  });
  it('the measure is a warning reason where the app shows why a member should not take a duty, and the check of the month lists it', () => {
    let s = world();
    s = run(s, { t: 'saveMeasure', measure: { name: 'Θηλασμός', stops: { h24: true }, length: { t: 'none' } } });
    const c = s.cadreList[0];
    s = run(s, { t: 'setMemberMeasure', cid: c.id, mid: 'm1', on: true, from: '2026-12-01', why: 'γνωμάτευση' });
    const sa = serviceOf(dutyCfgOf(s.settings), 'sa')!.svc;
    const sb = serviceOf(dutyCfgOf(s.settings), 'sb')!.svc;
    const r = eligibility(s, c, '2026-12-05', sa).filter((x) => x.code === 'measure');
    expect(r).toEqual([{ code: 'measure', text: 'Ευεργετικό μέτρο «Θηλασμός» (γνωμάτευση)' }]);
    expect(eligibility(s, c, '2026-12-05', sb).some((x) => x.code === 'measure')).toBe(false);
    // a duty written by hand on a stopped service shows in the check of the month as a broken restriction
    s = run(s, { t: 'saveCadreDuty', duty: { date: '2026-12-05', svc: 'sa', cid: c.id } });
    expect(monthCheck(s, '2026-12').broken.map((b) => [b.c.id, b.d, b.reasons.map((x) => x.code)])).toContainEqual([
      c.id,
      '2026-12-05',
      ['measure'],
    ]);
  });
});
