// PR 2.18 (P-030, P-259 e): the limit BY DUTY of a cadre service and the words of the over-limit reason. Fake names only.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { AppState, CadreDutyCfg } from '../src/shared/domain';
import { autoFill, dutyCfgOf, eligibility, serviceOf } from '../src/shared/cadreDuty';
import { overText, svcMonthCount, svcOver } from '../src/core/cadre/svcLimit';
import { fakeState } from './fixtures';

let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: '2026-11-17', newId: () => 'q' + ++n }).state;
const YM = '2026-12';
const dd = (i: number) => YM + '-' + String(i).padStart(2, '0');
const cfg = (limit?: number): Partial<CadreDutyCfg> => ({
  groups: [
    {
      id: 'g',
      name: 'Ομάδα',
      services: [
        { id: 'ly', name: 'Λ/Υ', short: 'ΛΥ', perDay: 1, h24: true, hkCol: '', ...(limit == null ? {} : { limit }) },
        { id: 'ot', name: 'Άλλη', short: 'ΑΛ', perDay: 1, h24: true, hkCol: '' },
      ],
    },
  ],
  limits: { off: { base: 3, extra: 1 }, nco: { base: 4, extra: 1 } },
  rest: 0,
  carry: false,
  fairHol: true,
});
function team(limit: number | undefined, k: number): AppState {
  let s = run(fakeState(30), { t: 'setSettings', settings: { cadreDuty: cfg(limit) }, text: 'δοκιμή' });
  for (let i = 0; i < k; i++)
    s = run(s, { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΕΠΩΝΥΜΟ' + i, first: 'ΟΝΟΜΑ' + i } });
  for (const c of s.cadreList) s = run(s, { t: 'setCadreDutyOf', cid: c.id, person: { group: 'g' } });
  return s;
}
const put = (s: AppState, cid: string, day: number, svc: string) =>
  run(s, { t: 'saveCadreDuty', duty: { date: dd(day), svc, cid, why: 'δοκιμή' } });

describe('limit by duty', () => {
  it('the field is kept in the settings and an older reader ignores it', () => {
    const s = team(6, 1);
    expect(serviceOf(dutyCfgOf(s.settings), 'ly')?.svc.limit).toBe(6);
    expect(serviceOf(dutyCfgOf(s.settings), 'ot')?.svc.limit).toBeUndefined();
  });
  it('a wrong limit is dropped on read', () => {
    const s = run(fakeState(30), {
      t: 'setSettings',
      settings: {
        cadreDuty: {
          ...cfg(),
          groups: [
            {
              id: 'g',
              name: 'Ο',
              services: [{ id: 'x', name: 'X', short: 'X', perDay: 1, h24: true, hkCol: '', limit: -2 }],
            },
          ],
        },
      },
      text: 'δοκιμή',
    });
    expect(serviceOf(dutyCfgOf(s.settings), 'x')?.svc.limit).toBeUndefined();
  });
  it('counts only the duties of that service', () => {
    let s = team(2, 1);
    const id = s.cadreList[0].id;
    s = put(s, id, 3, 'ly');
    s = put(s, id, 8, 'ly');
    s = put(s, id, 12, 'ot');
    expect(svcMonthCount(s, id, YM, 'ly')).toBe(2);
    expect(svcMonthCount(s, id, YM, 'ot')).toBe(1);
    expect(svcOver(s, id, { id: 'ly', limit: 2 }, dd(20))).toEqual({ after: 3, limit: 2 });
    expect(svcOver(s, id, { id: 'ot' }, dd(20))).toBeNull();
  });
  it('the reason says «N υπηρεσίες, όριο L» and the service limit replaces the group limit for that service', () => {
    let s = team(2, 1);
    const c = s.cadreList[0];
    s = put(s, c.id, 3, 'ly');
    s = put(s, c.id, 8, 'ly');
    const svcs = dutyCfgOf(s.settings).groups[0].services;
    const r = eligibility(s, c, dd(15), svcs[0]);
    expect(r.find((x) => x.code === 'over2')?.text).toBe('ΛΥ: 3 υπηρεσίες, όριο 2');
    // the other service is still judged by the group limit (4 + 1): 2 done, so no reason yet
    expect(eligibility(s, c, dd(15), svcs[1]).some((x) => x.code.startsWith('over'))).toBe(false);
  });
  it('a service with limit 6 lets a man pass the group limit of 4 + 1', () => {
    let s = team(6, 1);
    const c = s.cadreList[0];
    for (const d of [2, 4, 6, 8, 10]) s = put(s, c.id, d, 'ly');
    const ly = dutyCfgOf(s.settings).groups[0].services[0];
    expect(eligibility(s, c, dd(12), ly).some((x) => x.code.startsWith('over'))).toBe(false);
    expect(eligibility(s, c, dd(14), ly).length).toBe(0);
    s = put(s, c.id, 12, 'ly');
    expect(eligibility(s, c, dd(14), ly).find((x) => x.code === 'over2')?.text).toBe('ΛΥ: 7 υπηρεσίες, όριο 6');
  });
  it('the auto-fill never gives a member more than the service limit', () => {
    const s = team(2, 3);
    const r = autoFill(s, YM);
    const per = new Map<string, number>();
    for (const x of r.add.filter((a) => a.svc === 'ly')) per.set(x.cid, (per.get(x.cid) ?? 0) + 1);
    expect(Math.max(...per.values())).toBeLessThanOrEqual(2);
    expect(r.empty.some((e) => e.svc === 'ly')).toBe(true);
  });
  it('overText', () => {
    expect(overText(8, 6)).toBe('8 υπηρεσίες, όριο 6');
    expect(overText(8, 6, 1)).toBe('8 υπηρεσίες, όριο 6 + 1 έξτρα');
    expect(overText(1, 0)).toBe('1 υπηρεσία, όριο 0');
  });
});
