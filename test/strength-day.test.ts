// Who is in the strength on a day: the screens, the papers and the numbers of one day agree (bugs of 2/1/2027).
// Made-up people only.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import { strengthOn } from '../src/core/duty/indexes';
import { soldierOn } from '../src/core/people/strengthDay';
import { outsAndStay } from '../src/core/outs/outsStay';
import { strengthView } from '../src/core/outs/strengthView';
import { outCell } from '../src/core/statuses/imer';
import { candidates } from '../src/core/reports/candidates';
import { mergeStates } from '../src/core/org/merge';
import { runTable } from '../src/core/tableview';
import { evalTables, rowText } from '../src/shared/values';
import { fakeState } from './fixtures';

const TODAY = '2027-01-04';
const N = 10;
let n = 0;
const run = (s: AppState, c: Command, today = TODAY): AppState => apply(s, c, { today, newId: () => 'n' + ++n }).state;
const seed = (): AppState => fakeState(N);
const leave = (s: AppState, pid: number, on: string, at: string, today = TODAY): AppState =>
  run(s, { t: 'leaveStrength', pids: [pid], on, at, why: 'ΜΕΤΑΘΕΣΗ' }, today);

const AT = 8 * 60;
const inList = (s: AppState, pid: number, d: string) => ({
  view: strengthView(s, d, AT).total,
  hkai: hkaiCounts(s, d).total,
  report: candidates(s, { kind: 'people', pick: { from: 'all', mode: 'all' } }, d)
    .map((p) => p.id)
    .includes(pid),
  outs: strengthOn(s, d).some((p) => p.id === pid),
  stay: (({ stay, outs }) => [...stay, ...outs].some((x) => x.p.id === pid))(outsAndStay(s, d)),
  value: Number(
    rowText(
      evalTables(
        s,
        d,
        AT,
        [{ id: 'v', title: '', rows: [{ label: 'x', expr: [{ sign: '+', metric: 'str.total' }] }] }],
        d,
      )[0].rows[0],
    ),
  ),
  table: table(s, d),
});
function table(s: AppState, d: string): number {
  const r = runTable(
    s,
    { v: 1, row: { by: 'day' }, cols: ['str.total'], period: { k: 'range', from: d, to: d } },
    { today: TODAY, now: AT },
  );
  if (!r.ok) throw new Error(r.error);
  return r.rows[0].cells[0] as number;
}
const expectDay = (s: AppState, pid: number, d: string, here: boolean) => {
  const total = here ? N : N - 1;
  expect([d, inList(s, pid, d)]).toEqual([
    d,
    { view: total, hkai: total, report: here, outs: here, stay: here, value: total, table: total },
  ]);
};

describe('planned departure', () => {
  const s = leave(seed(), 3, '2027-01-10', '07:00');
  it('the day before he is in, from the day he is out, on every page', () => {
    expect(s.people[2].active).toBe(true);
    expectDay(s, 3, '2027-01-09', true);
    expectDay(s, 3, '2027-01-10', false);
    expectDay(s, 3, '2027-01-11', false);
    expect(outCell(s, s.people[2], '2027-01-10')).not.toBeNull();
    expect(outCell(s, s.people[2], '2027-01-09')).toBeNull();
  });
  it('after the ΗΚΑΙ time he still counts on the ΗΚΑΙ of his day', () => {
    const late = leave(seed(), 3, '2027-01-10', '14:00');
    expect(hkaiCounts(late, '2027-01-10').total).toBe(N);
    expect(hkaiCounts(late, '2027-01-11').total).toBe(N - 1);
    expect(strengthOn(late, '2027-01-10')).toHaveLength(N - 1);
  });
});

describe('done departure', () => {
  it('the days before it still count him (with and without an hour)', () => {
    const timed = leave(seed(), 3, TODAY, '07:00');
    expect(timed.people[2].active).toBe(false);
    expectDay(timed, 3, '2027-01-03', true);
    expectDay(timed, 3, TODAY, false);
    const card = run(seed(), { t: 'updatePerson', person: { ...seed().people[2], active: false } });
    expectDay(card, 3, '2027-01-03', true);
    expectDay(card, 3, TODAY, false);
  });
  it('a man out with no day is on no day', () => {
    const s = seed();
    s.people[2] = { ...s.people[2], active: false };
    expect(soldierOn(s, s.people[2], '2020-01-01')).toBe(false);
  });
});

describe('arrival and return', () => {
  it('a man who has not arrived is not offered', () => {
    const s = seed();
    s.people[2] = { ...s.people[2], inOn: '2027-01-10' };
    expectDay(s, 3, '2027-01-09', false);
    expectDay(s, 3, '2027-01-10', true);
  });
  it('a man who came after day one and left again: the days before he came are not his', () => {
    const s = seed();
    s.people[2] = { ...s.people[2], inOn: '2026-12-20' };
    const gone = leave(s, 3, TODAY, '07:00');
    expectDay(gone, 3, '2026-12-19', false);
    expectDay(gone, 3, '2026-12-20', true);
    expectDay(gone, 3, TODAY, false);
  });
  it('out and back', () => {
    let s = run(seed(), { t: 'setSettings', settings: { mode: 'unit' }, text: 'x' });
    s = run(s, { t: 'addMove', pid: 3, dir: 'out', why: 'ΜΕΤΑΘΕΣΗ', on: '2027-01-10', back: '2027-01-15' });
    expectDay(s, 3, '2027-01-09', true);
    expectDay(s, 3, '2027-01-12', false);
    expectDay(s, 3, '2027-01-15', true);
    const done = run(s, { t: 'applyMoves' }, '2027-01-20');
    expectDay(done, 3, '2027-01-09', true);
    expectDay(done, 3, '2027-01-12', false);
    expectDay(done, 3, '2027-01-15', true);
  });
});

describe('two offices', () => {
  it('a man who leaves one and comes to the other the same day counts once on each day', () => {
    const a = leave(seed(), 3, '2027-01-10', '07:00');
    const b = fakeState(0);
    b.people = [{ ...seed().people[2], id: 1, inOn: '2027-01-10' }];
    const office = (state: AppState, id: string) => ({ office: { id, name: id, level: 'company' as const }, state });
    const joined = mergeStates([office(a, 'A'), office(b, 'B')], a.settings);
    for (const d of ['2027-01-09', '2027-01-10', '2027-01-11'])
      expect([d, hkaiCounts(joined, d).total]).toEqual([d, N]);
  });
});
