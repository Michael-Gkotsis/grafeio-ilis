// Seeded cadre states for the PA.4 check «with no own measure the cadre fill is the same as before» (test/pa4-measures-fill.test.ts).
// Purpose: `seededFills` builds a state per seed (groups, services, members, built-in restrictions, some duties) and gives the
//   sha1 of the full `autoFill` result of two months. The hashes in the test were made with the code of main (before PA.4).
// Does NOT: import the fill itself: the caller passes `apply` and `autoFill`, so the same builder ran against both versions.
// Owner layer: test/support. Fake names only.
import crypto from 'node:crypto';
import type { AppState, CadreDutyCfg } from '../../src/shared/domain';
import type { Command } from '../../src/shared/commands';
import { fakeState } from '../fixtures';

/** What the builder needs from the code under test. */
export interface FillApi {
  apply: (s: AppState, c: Command, ctx: { today: string; newId: () => string }) => { state: AppState };
  autoFill: (s: AppState, ym: string) => unknown;
}

const mulberry = (a: number) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const CFG: Partial<CadreDutyCfg> = {
  groups: [
    {
      id: 'g1',
      name: 'ΟΜΑΔΑ Α',
      services: [
        { id: 's1', name: 'Υπηρεσία Α', short: 'ΥΑ', perDay: 1, h24: true, hkCol: '' },
        { id: 's2', name: 'Υπηρεσία Β', short: 'ΥΒ', perDay: 2, h24: false, hkCol: '' },
      ],
    },
    {
      id: 'g2',
      name: 'ΟΜΑΔΑ Β',
      services: [{ id: 's3', name: 'Υπηρεσία Γ', short: 'ΥΓ', perDay: 1, h24: true, hkCol: '', days: [1, 2, 3, 4, 5] }],
    },
  ],
  limits: { off: { base: 3, extra: 1 }, nco: { base: 4, extra: 1 } },
  rest: 1,
  carry: true,
  fairHol: true,
};

/** The sha1 of the full result of `autoFill` for 2026-12 and 2027-01, for each seed. */
export function seededFills(api: FillApi, seeds: number[]): string[] {
  return seeds.map((seed) => {
    const rnd = mulberry(seed);
    let n = 0;
    const run = (s: AppState, c: Command) => api.apply(s, c, { today: '2026-11-17', newId: () => 'q' + ++n }).state;
    let s = run(fakeState(20), { t: 'setSettings', settings: { cadreDuty: CFG }, text: 'δοκιμή' });
    const members = 5 + Math.floor(rnd() * 5);
    for (let i = 0; i < members; i++)
      s = run(s, {
        t: 'saveCadre',
        cadre: {
          rank: i % 3 ? 'ΛΧΙΑΣ' : 'ΥΠΛΓΟΣ',
          hk: i % 3 ? 'Λοχίες' : 'Ανθυπίλαρχοι-Ανθλγοι',
          last: 'ΕΠΩΝΥΜΟ' + i,
          first: 'ΟΝΟΜΑ' + i,
        },
      });
    for (const c of s.cadreList) {
      const person: Record<string, unknown> = { group: rnd() < 0.7 ? 'g1' : 'g2' };
      const r = rnd();
      if (r < 0.12) person.none = rnd() < 0.5 ? {} : { until: '2026-12-20' };
      else if (r < 0.25) person.only = { services: ['s2'], ...(rnd() < 0.5 ? { until: '2027-01-10' } : {}) };
      else if (r < 0.4) person.no24 = rnd() < 0.5 ? {} : { until: '2026-12-31', why: 'δοκιμή' };
      if (rnd() < 0.2) person.noDow = [6, 0];
      s = run(s, { t: 'setCadreDutyOf', cid: c.id, person });
    }
    return crypto
      .createHash('sha1')
      .update(JSON.stringify([api.autoFill(s, '2026-12'), api.autoFill(s, '2027-01')]))
      .digest('hex');
  });
}
