// A cadre member with a leave over his duties (Michael 4/12): the command with `free` empties them from today on, in one command (one undo).
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/core/commands';
import { cadreDutiesIn } from '../src/core/cadre/dutyIn';
import { allPosts } from '../src/core/duty/posts';
import type { Cadre, CadreDutyCfg } from '../src/core/model/cadreRecord';
import type { AppState } from '../src/core/model/state';
import { fakeState } from './fixtures';

const D = '2026-12-04';
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: D, newId: () => 'z' + ++n }).state;
const CFG: CadreDutyCfg = {
  groups: [
    { id: 'g1', name: 'ΕΕΑΣ', services: [{ id: 's1', name: 'ΕΕΑΣ', short: 'ΕΕΑΣ', perDay: 1, h24: true, hkCol: '' }] },
  ],
  limits: { off: { base: 3, extra: 1 }, nco: { base: 4, extra: 1 } },
  rest: 1,
  carry: true,
  fairHol: true,
};
function setup(): { s: AppState; k: string } {
  let s = fakeState(10);
  s = run(s, { t: 'setSettings', settings: { cadreDuty: CFG }, text: 'δοκιμή' });
  const c = { id: 'c1', rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΑΛΦΑ', first: 'ΟΝΟΜΑ', active: true, pid: -1 } as Cadre;
  const k = allPosts(s.settings)[0].k;
  s = {
    ...s,
    cadreList: [c],
    cadreDuties: [
      { id: 'd0', date: '2026-12-02', svc: 's1', cid: 'c1' },
      { id: 'd1', date: '2026-12-09', svc: 's1', cid: 'c1' },
      { id: 'd2', date: '2026-12-20', svc: 's1', cid: 'c1' },
    ],
    guards: { '2026-12-10': { [k]: -1 }, '2026-12-03': { [k]: -1 } },
  };
  return { s, k };
}
const abs = (kind: string, from = '2026-12-01', to = '2026-12-12') => ({ cid: 'c1', kind, from, to });

describe('Στέλεχος: άδεια πάνω στις υπηρεσίες του', () => {
  it('cadreDutiesIn: μόνο μέσα στο διάστημα και από σήμερα· ποτέ για κατάσταση που δεν τον κωλύει', () => {
    const { s } = setup();
    const l = cadreDutiesIn(s, 'c1', 'ka', '2026-12-01', '2026-12-12', D);
    expect(l.map((x) => x.date + x.kind)).toEqual(['2026-12-09duty', '2026-12-10seat']);
    expect(cadreDutiesIn(s, 'c1', 'yp', '2026-12-01', '2026-12-12', D)).toEqual([]);
  });
  it('free: βγάζει τις υπηρεσίες και τις θέσεις (όχι τις περασμένες ή έξω από το διάστημα)', () => {
    const { s, k } = setup();
    const t = run(s, { t: 'addCadreAbs', abs: abs('ka'), free: true });
    expect(t.cadreDuties!.map((x) => x.id)).toEqual(['d0', 'd2']);
    expect(t.guards['2026-12-10']?.[k]).toBeUndefined();
    expect(t.guards['2026-12-03'][k]).toBe(-1);
    expect(s.cadreDuties).toHaveLength(3);
  });
  it('χωρίς free δεν αλλάζει τίποτα, ούτε με «yp»', () => {
    const { s } = setup();
    const t = run(s, { t: 'addCadreAbs', abs: abs('ka') });
    expect(t.cadreDuties).toEqual(s.cadreDuties);
    expect(t.guards).toEqual(s.guards);
    const u = run(s, { t: 'addCadreAbs', abs: abs('yp'), free: true });
    expect(u.cadreDuties).toEqual(s.cadreDuties);
    expect(u.guards).toEqual(s.guards);
  });
  it('το ιστορικό γράφει πόσες υπηρεσίες βγήκαν', () => {
    const { s } = setup();
    expect(apply(s, { t: 'addCadreAbs', abs: abs('ka'), free: true }, { today: D, newId: () => 'q' }).text).toMatch(
      /βγήκε από 2 υπηρεσίες/,
    );
  });
});
