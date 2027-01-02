// A rank that starts on a later day is already written on the papers and screens of that day: the Ημερήσια Διαταγή
// and a form of «Έντυπα». Made-up people only.
import { describe, expect, it } from 'vitest';
import { hdAuto } from '../src/core/forms/hd';
import type { Report } from '../src/core/model/reportTypes';
import { resolveForm } from '../src/core/reports/resolveForm';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';

const today = '2027-01-02';
const from = '2027-01-10';
let id = 5000;
const run = (s: AppState, cmd: unknown) => apply(s, cmd as Command, { today, newId: () => 'n' + ++id }).state;

function planned(): AppState {
  let s = fakeState(6);
  s = run(s, {
    t: 'saveCadre',
    cadre: {
      rank: 'ΛΧΙΑΣ',
      hk: 'Λοχίες',
      last: 'ΔΟΚΙΜΟΣ',
      first: 'ΑΛΦΑΣ',
      origin: 'ΕΠΟΠ',
      spec: '',
      am: '501',
      role: '',
    },
  });
  const c = s.cadreList.at(-1)!;
  s = run(s, { t: 'setNewRanks', from, rows: [{ who: 'c', id: c.id, rank: 'ΕΠΛΧΙΑΣ Β΄' }] });
  return run(s, { t: 'addCadreAbs', abs: { cid: c.id, kind: 'ka', from, to: '2027-01-12', note: '' }, replace: true });
}

describe('a planned rank on the papers of a later day', () => {
  it('is on the Ημερήσια Διαταγή of that day, not before it', () => {
    const s = planned();
    expect(JSON.stringify(hdAuto(s, from))).toContain('ΕΠΛΧΙΑΣ Β΄');
    expect(JSON.stringify(hdAuto(s, '2027-01-09'))).not.toContain('ΕΠΛΧΙΑΣ');
  });
  it('is what a form of «Έντυπα» of that day reads', () => {
    const s = planned();
    const form = { id: 'r1', name: 'Στελέχη', kind: 'cadre', cols: [] } as unknown as Report;
    const rankOn = (d: string) => resolveForm(s, form, d, { today, now: 600 }).s.cadreList.at(-1)!.rank;
    expect(rankOn(from)).toBe('ΕΠΛΧΙΑΣ Β΄');
    expect(rankOn('2027-01-09')).toBe('ΛΧΙΑΣ');
  });
});
