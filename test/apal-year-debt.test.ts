// With «λήγουν στο τέλος της χρονιάς» a debt of απαλλαγές ends with the year too: the card, «Πάρ’ την ως» and «Λήξεις»
// say the same. Made-up names.
import { describe, expect, it } from 'vitest';
import { apalDue, openDue } from '../src/core/cadre/apalDue';
import { apalLedger, apalLeft } from '../src/core/cadre/balance';
import { apalEnds } from '../src/core/ends/apalEnds';
import { emptyState, type AppState } from '../src/core/model/state';
import { apply, type Command } from '../src/shared/commands';

let n = 0;
const TODAY = '2027-01-04';
const run = (s: AppState, c: Command) => apply(s, c, { today: TODAY, newId: () => 'a' + ++n }).state;
const service = { id: 'sa', name: 'ΑΥΔΜ', short: 'ΑΥ', perDay: 1, h24: true, hkCol: '' };

function world(): AppState {
  let s = emptyState();
  s = run(s, {
    t: 'setSettings',
    settings: {
      cadreDuty: {
        groups: [{ id: 'g1', name: 'Α', services: [service] }],
        limits: { off: { base: 40, extra: 0 }, nco: { base: 40, extra: 0 } },
        rest: 0,
        carry: false,
        fairHol: false,
      },
      cadreLeave: { apalExpire: 'year' },
    },
    text: 'x',
  });
  s = run(s, { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΔΟΚΙΜΟΣ', first: 'Α' } });
  const cid = s.cadreList![0].id;
  s = run(s, { t: 'setCadreDutyOf', cid, person: { group: 'g1' } });
  const add = ['2026-12-07', '2027-01-02'].map((date) => ({ date, svc: 'sa', cid }));
  s = run(s, { t: 'setCadreDuties', add, del: [], text: 'x' });
  // two days taken, one earned: 1 owed at the end of 2026
  return run(s, { t: 'addCadreAbs', abs: { cid, kind: 'apal', from: '2026-12-10', to: '2026-12-11', note: '' } });
}

describe('a debt at the end of the year', () => {
  it('is not paid by the first duty of the new year', () => {
    const s = world();
    const c = s.cadreList![0];
    expect(apalLeft(s, c, 2027, TODAY)).toBe(1);
    const due = apalDue(apalLedger(s, c, TODAY), s.settings, 'year', TODAY);
    expect(openDue(due, TODAY)).toMatchObject({ n: 1 });
    expect(apalEnds(s, TODAY, '2027-02-04')).toHaveLength(1);
  });
});
