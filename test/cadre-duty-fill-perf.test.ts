// The wall-clock check of test/cadre-duty-fill.test.ts (cadre duties, phase 3b: autoFill of a month): 60 cadre × 5 services ×
// 31 days fill under its time limit. Moved here unchanged so it runs in the `perf` project (one file at a time, nothing
// else running); the fill rules stay in test/cadre-duty-fill.test.ts. Only fake names.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { AppState, CadreDutyCfg } from '../src/shared/domain';
import { autoFill } from '../src/shared/cadreDuty';
import { fakeState } from './fixtures';

// the setup of test/cadre-duty-fill.test.ts that the check uses (copied)
const D = '2026-11-17';
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: D, newId: () => 'f' + ++n }).state;
const YM = '2026-12';
const mk = (cfg: Partial<CadreDutyCfg>) =>
  run(fakeState(30), { t: 'setSettings', settings: { cadreDuty: cfg }, text: 'δοκιμή' });
const ONE: Partial<CadreDutyCfg> = {
  groups: [
    { id: 'g', name: 'Πύλη', services: [{ id: 'sv', name: 'Πύλη', short: 'Π', perDay: 1, h24: true, hkCol: '' }] },
  ],
  limits: { off: { base: 3, extra: 1 }, nco: { base: 4, extra: 1 } },
  rest: 1,
  carry: true,
  fairHol: true,
};
// k NCOs in group g
function team(cfg: Partial<CadreDutyCfg>, k: number, grp = 'g', hk = 'Λοχίες', rank = 'ΛΧΙΑΣ') {
  let s = mk(cfg);
  for (let i = 0; i < k; i++)
    s = run(s, {
      t: 'saveCadre',
      cadre: {
        rank,
        hk,
        last: 'ΕΠΩΝΥΜΟ' + String.fromCharCode(65 + (i % 26)) + Math.floor(i / 26),
        first: 'ΟΝΟΜΑ' + i,
      },
    });
  const ids = s.cadreList.map((c) => c.id);
  for (const id of ids) s = run(s, { t: 'setCadreDutyOf', cid: id, person: { group: grp } });
  return s;
}

describe('autoFill υπηρεσιών στελεχών', () => {
  it('απόδοση: 60 στελέχη × 5 υπηρεσίες × 31 μέρες', () => {
    const cfg: Partial<CadreDutyCfg> = {
      ...ONE,
      groups: [
        {
          id: 'g',
          name: 'Ομάδα',
          services: [1, 2, 3, 4, 5].map((i) => ({
            id: 'v' + i,
            name: 'Υπ' + i,
            short: 'Υ' + i,
            perDay: 1,
            h24: true,
            hkCol: '',
          })),
        },
      ],
      limits: { off: { base: 9, extra: 1 }, nco: { base: 9, extra: 1 } },
      rest: 1,
    };
    const s = team(cfg, 60);
    const t0 = Date.now();
    const r = autoFill(s, YM);
    const ms = Date.now() - t0;
    expect(r.add.length + r.empty.length).toBe(155);
    expect(r.add.length).toBeGreaterThan(100);
    expect(ms).toBeLessThan(2000);
  });
});
