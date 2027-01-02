// The fill of the cadre puts nobody on a «Μόνο στελέχη» seat on a day its duty is not in force.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import { blocksOf, type AppState, type CadreDutyCfg } from '../src/shared/domain';
import { autoFill } from '../src/core/cadre/dutyFill';
import { fakeState } from './fixtures';

let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: '2026-12-01', newId: () => 'f' + ++n }).state;
const cfg: Partial<CadreDutyCfg> = {
  groups: [
    {
      id: 'g',
      name: 'Αξιωματικοί',
      services: [{ id: 'sv', name: 'ΑΥΔΜ', short: 'ΑΥΔΜ', perDay: 1, h24: true, hkCol: '' }],
    },
  ],
  rest: 0,
};

/** Three members, one «Μόνο στελέχη» seat in force from 20/01 to 25/01. */
function office(): { s: AppState; k: string } {
  let s = run(fakeState(10), { t: 'setSettings', settings: { cadreDuty: cfg }, text: 'δοκιμή' });
  for (const last of ['ΑΛΦΑ', 'ΒΗΤΑ', 'ΓΑΜΜΑ'])
    s = run(s, { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last, first: 'ΔΟΚΙΜΗ' } });
  for (const c of s.cadreList) s = run(s, { t: 'setCadreDutyOf', cid: c.id, person: { group: 'g' } });
  s = run(s, {
    t: 'addBlock',
    phase: s.settings.phase,
    name: 'Αξκός Υπηρεσίας',
    armed: false,
    n: 1,
    hrs: '',
    who: 'cadre',
    cadreGroup: 'g',
    from: '2027-01-20',
  });
  const b = blocksOf(s.settings).find((x) => x.name === 'Αξκός Υπηρεσίας')!;
  s = run(s, {
    t: 'editBlock',
    phase: s.settings.phase,
    id: b.id,
    name: b.name,
    armed: false,
    hrs: {},
    to: '2027-01-25',
  });
  return { s, k: b.posts[0].k };
}

const inForce = (d: string) => d >= '2027-01-20' && d <= '2027-01-25';

describe('fill of cadre seats with dates', () => {
  it('fills the seat only on the days the duty is in force', () => {
    const { s, k } = office();
    const r = autoFill(s, '2027-01', { seatsOnly: true });
    expect((r.seats || []).map((x) => x.date).filter((d) => !inForce(d))).toEqual([]);
    expect((r.seats || []).filter((x) => x.k === k)).toHaveLength(6);
    expect(r.seatEmpty).toEqual([]);
  });
  it('does not put a hand entry of the schedule on a seat of a day without the duty', () => {
    const { s, k } = office();
    const after = run(s, {
      t: 'setCadreDuties',
      add: [{ date: '2027-01-05', svc: 'sv', cid: s.cadreList[0].id }],
      del: [],
      text: 'x',
    });
    expect(after.guards['2027-01-05']?.[k]).toBeUndefined();
    expect(after.cadreDuties).toHaveLength(1);
  });
});
