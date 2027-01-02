// «Ποιος κάνει τι» of the cadre: a service for officers only is not «Ναι» for a non-officer. Made-up people only.
import { describe, expect, it } from 'vitest';
import { serviceCell } from '../src/core/cadre/whoCadre';
import { cellTip, cellWord, flipTo } from '../src/renderer/pages/cadre/model/cadreWho';
import { apply, type Command } from '../src/shared/commands';
import { dutyCfgOf, serviceOf } from '../src/shared/cadreDuty';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';

const T = '2027-01-02';
let n = 0;
const run = (s: AppState, c: unknown) => apply(s, c as Command, { today: T, newId: () => 'w' + ++n }).state;

describe('officers-only service in the table', () => {
  it('says no for a non-officer and yes for an officer', () => {
    const service = { id: 'sa', name: 'Αξκός', short: 'ΑΥ', perDay: 1, h24: true, hkCol: '', offOnly: true };
    const cadreDuty = { groups: [{ id: 'g1', name: 'Α', services: [service] }], limits: {}, rest: 0 };
    let s = run(fakeState(4), { t: 'setSettings', settings: { cadreDuty }, text: 'δ' });
    for (const [rank, hk, last] of [
      ['ΛΧΙΑΣ', 'Λοχίες', 'ΑΛΦΑ'],
      ['ΥΠΛΓΟΣ', 'Ανθυπίλαρχοι-Ανθλγοι', 'ΒΗΤΑ'],
    ])
      s = run(s, { t: 'saveCadre', cadre: { rank, hk, last, first: 'Ο' } });
    for (const c of s.cadreList) s = run(s, { t: 'setCadreDutyOf', cid: c.id, person: { group: 'g1' } });
    const svc = serviceOf(dutyCfgOf(s.settings), 'sa')!.svc;
    const [nco, officer] = s.cadreList.slice(-2).map((c) => serviceCell(s, c, svc, T));
    expect(nco.kind).not.toBe('yes');
    expect(cellWord(nco)).not.toBe('Ναι');
    expect(cellTip(nco, true)).toContain('μόνο για αξιωματικούς');
    expect(flipTo(nco)).toBeNull();
    expect(officer.kind).toBe('yes');
  });
});
