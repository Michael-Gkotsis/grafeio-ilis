// A departure on a later day: what it empties at once, cadre who leave in the middle of a month, and the ΗΚΑΙ names
// (bugs of 2/1/2027). Made-up people only.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { autoFill, eligibility } from '../src/shared/cadreDuty';
import { monthBlock } from '../src/core/duty/dutyIndex';
import { outBlock } from '../src/core/duty/dutyCheck';
import { hkaiDiaLines, linesText } from '../src/core/hkai/hkaiText';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import { postsOn } from '../src/core/duty/posts';
import { cadreOn } from '../src/core/people/strengthDay';
import { fakeState } from './fixtures';

const TODAY = '2027-01-04';
let n = 0;
const res = (s: AppState, c: Command, today = TODAY) => apply(s, c, { today, newId: () => 'm' + ++n });
const run = (s: AppState, c: Command, today = TODAY): AppState => res(s, c, today).state;
const unit = () => run(fakeState(10), { t: 'setSettings', settings: { mode: 'unit' }, text: 'x' });

function withSeats(s: AppState, days: string[]) {
  const k = postsOn(s.settings, days[0])[0].k;
  return { k, s: days.reduce((w, d) => run(w, { t: 'assign', date: d, k, pid: 3, force: 'δοκιμή' }), s) };
}

describe('«Κίνηση δύναμης» and «Απόλυση ΕΣΣΟ» on a later day', () => {
  const days = ['2027-01-09', '2027-01-12', '2027-01-16'];
  it('empties the seats up to the return and says so', () => {
    const { k, s } = withSeats(unit(), days);
    const r = res(s, { t: 'addMove', pid: 3, dir: 'out', why: 'ΜΕΤΑΘΕΣΗ', on: '2027-01-10', back: '2027-01-15' });
    expect(days.map((d) => r.state.guards[d]?.[k])).toEqual([3, undefined, 3]);
    expect(r.text).toContain('αδειάζουν 1 θέση: ');
    expect(r.files).toContain('Υπηρεσίες');
  });
  it('a discharge does the same', () => {
    const { k, s } = withSeats(unit(), days);
    const r = res(s, { t: 'dischargeEsso', esso: '2026 Γ΄', pids: [3], on: '2027-01-10' });
    expect(days.map((d) => r.state.guards[d]?.[k])).toEqual([3, undefined, undefined]);
    expect(r.text).toContain('αδειάζουν 2 θέσεις: ');
  });
  it('the ΔΙΑΓΡΑΦΕΣ of the day name the man whose move is still to come', () => {
    const s = run(unit(), { t: 'addMove', pid: 3, dir: 'out', why: 'ΜΕΤΑΘΕΣΗ', on: '2027-01-10' });
    expect(linesText(hkaiDiaLines(s, '2027-01-10'))).toContain(s.people[2].last);
    expect(linesText(hkaiDiaLines(s, '2027-01-10'))).toContain('ΜΕΤΑΘΕΣΗ');
    expect(linesText(hkaiDiaLines(s, '2027-01-09'))).toBe('');
  });
  it('an exit from the day he leaves is refused', () => {
    const s = run(unit(), { t: 'addMove', pid: 3, dir: 'out', why: 'ΜΕΤΑΘΕΣΗ', on: '2027-01-10' });
    expect(outBlock(s, '2027-01-10', 3)).toContain('Φεύγει από τη δύναμη 10/01');
    expect(outBlock(s, '2027-01-09', 3)).toBeNull();
  });
});

const YM = '2027-02';
function cadreWorld() {
  let s = run(fakeState(5), {
    t: 'setSettings',
    settings: {
      cadreDuty: {
        groups: [
          {
            id: 'g',
            name: 'Πύλη',
            services: [{ id: 'sv', name: 'Πύλη', short: 'Π', perDay: 1, h24: true, hkCol: '' }],
          },
        ],
        limits: { off: { base: 30, extra: 0 }, nco: { base: 30, extra: 0 } },
        rest: 1,
      },
    },
    text: 'x',
  });
  for (const last of ['ΔΟΚΙΜΗΣ', 'ΠΛΑΣΤΟΣ', 'ΥΠΟΘΕΤΟΣ'])
    s = run(s, { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last, first: 'ΑΛΦΑΣ' } });
  for (const c of s.cadreList) s = run(s, { t: 'setCadreDutyOf', cid: c.id, person: { group: 'g' } });
  return s;
}

describe('a στέλεχος who leaves on the 15th', () => {
  const s0 = cadreWorld();
  const gone = s0.cadreList[0].id;
  const planned = run(s0, { t: 'leaveCadre', cid: gone, on: '2027-02-15', why: 'ΜΕΤΑΘΕΣΗ' });
  const done = run(planned, { t: 'applyMoves' }, '2027-03-01');

  it.each([
    ['planned', planned],
    ['done', done],
  ])('%s: he is there before the day and not from it', (_, s) => {
    const c = s.cadreList.find((x) => x.id === gone)!;
    expect([cadreOn(c, '2027-02-14'), cadreOn(c, '2027-02-15')]).toEqual([true, false]);
    expect(hkaiCounts(s, '2027-02-15').total).toBe(hkaiCounts(s, '2027-02-14').total - 1);
  });
  it('the month fill gives him no duty from the day, and by hand says why', () => {
    const add = autoFill(planned, YM).add;
    const mine = add.filter((a) => a.cid === gone);
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.filter((a) => a.date >= '2027-02-15')).toEqual([]);
    expect(add.filter((a) => a.date >= '2027-02-15').length).toBeGreaterThan(0);
    const c = planned.cadreList.find((x) => x.id === gone)!;
    expect(eligibility(planned, c, '2027-02-20').map((r) => r.text)).toContain('Φεύγει από τη δύναμη 15/02');
    expect(eligibility(planned, c, '2027-02-10').map((r) => r.code)).not.toContain('inactive');
    expect(monthBlock(planned, '2027-02-20', c.pid ?? -1000000)).toContain('Φεύγει από τη δύναμη 15/02');
  });
  it('unticked on the card while the departure is still to come: out from today', () => {
    const c = planned.cadreList.find((x) => x.id === gone)!;
    const s = run(planned, { t: 'saveCadre', cadre: { ...c, active: false } });
    expect(cadreOn(s.cadreList.find((x) => x.id === gone)!, TODAY)).toBe(false);
  });
});
