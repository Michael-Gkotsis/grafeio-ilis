// «Λήξεις» lists nothing of a person that ends after his planned departure. Made-up people only.
import { describe, expect, it } from 'vitest';
import { endsOf } from '../src/core/ends/ends';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';

const T = '2027-01-04';
let n = 0;
const run = (s: AppState, c: unknown) => apply(s, c as Command, { today: T, newId: () => 'e' + ++n }).state;

describe('ends after a planned departure', () => {
  it('leaves out a leave and a measure of a cadre member, but not the departure', () => {
    let s = run(fakeState(5), {
      t: 'saveCadre',
      cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΔΟΚΙΜΟΣ', first: 'Α' },
    });
    const cid = s.cadreList.at(-1)!.id;
    const abs = { cid, kind: 'ka', from: '2027-01-05', to: '2027-01-20', note: '' };
    s = run(s, { t: 'addCadreAbs', abs, replace: true });
    s = run(s, { t: 'setMemberMeasure', cid, mid: 'f:preg', on: true, from: T, to: '2027-01-25' });
    const kinds = (x: AppState) => endsOf(x, T, 30).map((r) => r.kind);
    expect(kinds(s)).toEqual(expect.arrayContaining(['cadre', 'measure']));
    s = run(s, { t: 'leaveCadre', cid, on: '2027-01-10', why: 'ΜΕΤΑΘΕΣΗ' });
    expect(kinds(s)).toEqual(['move']);
  });

  it('leaves out a leave of a soldier with a planned departure', () => {
    let s = fakeState(5);
    s = run(s, {
      t: 'declare',
      cmd: { pids: [1, 2], type: 'LEAVE', kind: 'ΚΑΝΟΝΙΚΗ', from: '2027-01-05', to: '2027-01-20' },
    });
    s = run(s, { t: 'leaveStrength', pids: [1], on: '2027-01-10', at: '12:00', why: 'ΜΕΤΑΘΕΣΗ' });
    const leave = endsOf(s, T, 30).filter((r) => r.kind === 'leave');
    expect(leave.flatMap((r) => r.who.map((w) => w.id))).toEqual([2]);
  });
});
