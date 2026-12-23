// The ready «Ευεργετικά Μέτρα» of the ΦΕΚ (proposal 14): the night by hours, the month limit, the couple, the privacy words
// and «Όπως το ΦΕΚ». Fake names only.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { AppState, CadreDutyCfg } from '../src/shared/domain';
import { autoFill, eligibility, serviceOf, dutyCfgOf } from '../src/shared/cadreDuty';
import { measureBlocks, svcNight } from '../src/core/cadre/measures';
import { measureItems } from '../src/core/cadre/measureList';
import { allMeasures, READY_MEASURES } from '../src/core/cadre/readyMeasures';
import { memberChips, serviceCell } from '../src/core/cadre/whoCadre';
import { endsOf } from '../src/core/ends/ends';
import { fakeState } from './fixtures';

const TODAY = '2026-12-01';
let n = 0;
const res = (s: AppState, c: Command) => apply(s, c, { today: TODAY, newId: () => 'f' + ++n });
const run = (s: AppState, c: Command) => res(s, c).state;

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
  limits: { off: { base: 40, extra: 0 }, nco: { base: 40, extra: 0 } },
  rest: 0,
  carry: false,
  fairHol: false,
} as unknown as CadreDutyCfg;

function world(members = 4): AppState {
  let s = run(fakeState(20), { t: 'setSettings', settings: { cadreDuty: CFG }, text: 'δ' });
  for (let i = 0; i < members; i++)
    s = run(s, { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΜΕΛΟΣ' + i, first: 'Ο' } });
  for (const c of s.cadreList) s = run(s, { t: 'setCadreDutyOf', cid: c.id, person: { group: 'g1' } });
  return s;
}
const svc = (s: AppState, id: string) => serviceOf(dutyCfgOf(s.settings), id)!.svc;
const give = (s: AppState, i: number, mid: string, more: object = {}) =>
  run(s, { t: 'setMemberMeasure', cid: s.cadreList[i].id, mid, on: true, from: TODAY, ...more });
const cid = (s: AppState, i: number) => s.cadreList[i].id;

describe('night and the other ready measures', () => {
  it('a 24-hour service is a night one; a service with no hours is not', () => {
    const s = world();
    expect([svcNight(s.settings, svc(s, 'sa')), svcNight(s.settings, svc(s, 'sb'))]).toEqual([true, false]);
  });
  it('the eight are listed after the four built-in ones, with nothing stored', () => {
    const s = world();
    expect(
      measureItems(s, TODAY)
        .slice(4)
        .map((i) => i.id),
    ).toEqual(READY_MEASURES.map((m) => m.id));
    expect(s.settings.measures).toBeUndefined();
  });
  it('the night measures stop the 24-hour service and leave the day one; pregnancy stops all', () => {
    const s = give(give(world(), 0, 'f:custody'), 1, 'f:preg', { to: '2027-03-01' });
    const day = '2026-12-05';
    expect(measureBlocks(s, cid(s, 0), svc(s, 'sa'), day)).toHaveLength(1);
    expect(measureBlocks(s, cid(s, 0), svc(s, 'sb'), day)).toEqual([]);
    expect(measureBlocks(s, cid(s, 1), svc(s, 'sb'), day)).toHaveLength(1);
    expect(serviceCell(s, s.cadreList[0], svc(s, 'sa'), TODAY).kind).toBe('measure');
  });
  it('«2 νυχτερινές τον μήνα»: the fill of a month gives him two, counting the ones it has just put', () => {
    const s = give(world(2), 0, 'f:parent');
    const add = autoFill(s, '2026-12').add.filter((x) => x.cid === cid(s, 0));
    expect(add.filter((x) => x.svc === 'sa')).toHaveLength(2);
    expect(add.some((x) => x.svc === 'sb')).toBe(true);
  });
  it('the couple: never both on a night the same day, in the fill and in the check, both directions', () => {
    let s = world(3);
    s = give(s, 0, 'f:couple', { with: cid(s, 1) });
    const nights = autoFill(s, '2026-12').add.filter((x) => x.svc === 'sa');
    const onA = new Set(nights.filter((x) => x.cid === cid(s, 0)).map((x) => x.date));
    expect(onA.size).toBeGreaterThan(0);
    expect(nights.filter((x) => x.cid === cid(s, 1) && onA.has(x.date))).toEqual([]);
    for (const [me, other] of [
      [0, 1],
      [1, 0],
    ]) {
      const t = run(s, { t: 'saveCadreDuty', duty: { date: '2026-12-05', svc: 'sa', cid: cid(s, other) } } as Command);
      const why = eligibility(t, t.cadreList[me], '2026-12-05', svc(t, 'sa'));
      expect(
        why.map((r) => r.text),
        String(me),
      ).toContain('Ευεργετικό μέτρο');
    }
  });
  it('the partner must be asked', () => {
    expect(() => give(world(), 0, 'f:couple')).toThrow('σύζυγο');
  });
});

describe('privacy, changes and no measures', () => {
  it('duty screens, «Λήξεις» and the history say only «Ευεργετικό μέτρο»', () => {
    let s = world();
    const r = res(s, {
      t: 'setMemberMeasure',
      cid: cid(s, 0),
      mid: 'f:preg',
      on: true,
      from: TODAY,
      to: '2026-12-08',
      why: 'κρυφό',
    });
    s = r.state;
    const said = JSON.stringify([
      r.text,
      measureBlocks(s, cid(s, 0), svc(s, 'sa'), TODAY),
      memberChips(s, TODAY).get(cid(s, 0)),
      endsOf(s, TODAY, 30),
    ]);
    expect(said).toContain('Ευεργετικό μέτρο');
    expect(said).not.toContain('Εγκυμοσύνη');
    expect(said).not.toContain('κρυφό');
  });
  it('a change is stored with the same id; without it the ready one is back', () => {
    const s = world();
    const mother = READY_MEASURES[1];
    const t = run(s, { t: 'saveMeasure', measure: { ...mother, stops: { all: true } } });
    expect(t.settings.measures?.map((m) => m.id)).toEqual(['f:mother']);
    expect(measureItems(t, TODAY).find((i) => i.id === 'f:mother')).toMatchObject({ changed: true });
    const back = run(t, { t: 'setSettings', settings: { measures: [] }, text: 'x' });
    expect(allMeasures(back.settings.measures)[1]).toEqual(mother);
    const hid = run(s, { t: 'saveMeasure', measure: { ...mother, hidden: true } });
    expect(measureItems(hid, TODAY).find((i) => i.id === 'f:mother')).toMatchObject({ hidden: true, changed: false });
  });
  it('with no measure given to anyone the fill is the same', () => {
    const s = world();
    const t = run(s, { t: 'saveMeasure', measure: { ...READY_MEASURES[0], stops: { all: true } } });
    expect(autoFill(t, '2026-12')).toEqual(autoFill(s, '2026-12'));
  });
});
