// «Αναλύσεις» and «Έντυπα»: the places of the weapons room («Θέση όπλου») and its two day numbers.
import { describe, expect, it } from 'vitest';
import { armoryNow, lostText } from '../src/core/armory/paper';
import { rackDefaults } from '../src/core/armory/pieces';
import type { RackItem, WeaponPlan } from '../src/core/model/weaponPlan';
import { mergeAnswers, runTable, catalogueOf, type TableAnswer, type TableDef } from '../src/core/tableview';
import { thingCols } from '../src/core/tableview/things/catalogue';
import { strengthAt } from '../src/core/duty/presence';
import { vctx } from '../src/core/reports/valueCtx';
import { rowValue } from '../src/core/reports/valueEval';
import type { AppState } from '../src/shared/domain';
import { typeCatId } from '../src/core/assets/assets';
import { offeredThings } from '../src/renderer/pages/tableview/model/things';
import { thingShown, idShown } from '../src/renderer/pages/tableview/model/shownCols';
import { fakeState } from './fixtures';
import { body, col, paperOf, recForm } from './support/rec-paper';
import { WHEN, TODAY, thingDef } from './support/tableview-things-world';

const rack = (letter: string, per: number): RackItem => ({
  id: 'r' + letter,
  k: 'stand',
  x: 0,
  y: 0,
  w: 250,
  h: 45,
  rack: letter,
  ...rackDefaults('stand')!,
  per,
});
const PLAN: WeaponPlan = { id: 'w1', name: 'Οπλαποθήκη', w: 800, h: 500, items: [rack('Α', 5)] };

/** Α1: one soldier; Α2: two weapons; Α3: a στέλεχος; Α4: unassigned; Α5: free; one soldier with no place. */
function world(): AppState {
  const s = fakeState(4);
  s.weaponPlans = [PLAN];
  s.weaponLog = [];
  s.people = s.people.map((p, i) => ({
    ...p,
    active: true,
    weapon: 'W' + i,
    rack: i < 3 ? 'Α' : '',
    wpos: ['1', '2', '2', ''][i]!,
  }));
  s.cadreList = [
    {
      id: 'k',
      pid: 900,
      active: true,
      rank: 'Λοχίας',
      last: 'ΝΙΚΟΥ',
      first: 'Α',
      weapon: 'C1',
      rack: 'Α',
      wpos: '3',
    },
  ] as AppState['cadreList'];
  s.assets = [
    { id: 'a1', cat: typeCatId('Τ'), type: 'Τ', no: 'F1', holder: undefined, rack: 'Α', wpos: '4', state: 'ok' },
  ] as never;
  return s;
}

const COLS = ['place.no', 'place.state', 'place.weapon', 'place.holder', 'place.rank'];
const run = (s: AppState, def: TableDef): TableAnswer => {
  const r = runTable(s, def, WHEN);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const rows = (a: TableAnswer) => a.rows.filter((r) => r.kind === 'row');
const day = (cols: string[]): TableDef => ({ v: 1, row: { by: 'day' }, cols, period: { k: 'today' }, ends: [] });

describe('the table of the places', () => {
  it('one row for each place, in the order of the rack, with no weapon lost', () => {
    const s = world();
    const a = run(s, thingDef('place', COLS));
    expect(rows(a).map((r) => r.label)).toEqual(['Α 1', 'Α 2', 'Α 3', 'Α 4', 'Α 5']);
    const cell = (i: number, c: number) => String(rows(a)[i]!.cells[c] ?? '—');
    expect(cell(1, 2)).toBe('W1, W2');
    expect(cell(1, 3)).toContain(', ');
    expect(cell(2, 3)).toContain('ΝΙΚΟΥ');
    expect(cell(3, 2)).toBe('F1');
    expect(cell(3, 3)).toBe('—');
    expect(cell(4, 1)).toBe('Κενή');
    expect(cell(4, 2)).toBe('—');
    expect(rows(a)[2]!.cid).toBe('k');
    expect(rows(a)[0]!.pid).toBe(s.people[0]!.id);
  });

  it('says no state on another day', () => {
    const s = world();
    const past = run(
      s,
      thingDef('place', ['place.state', 'place.why'], { period: { k: 'range', from: '2026-12-01', to: '2026-12-01' } }),
    );
    expect(rows(past).every((r) => r.cells.every((c) => c === null || c === ''))).toBe(true);
  });

  it('goes on a form of «Έντυπα»', async () => {
    const s = world();
    const cols = [
      col('x:place.rack', 'ΒΑΣΤΟΣ'),
      col('x:place.no', 'ΘΕΣΗ'),
      col('x:place.weapon', 'ΟΠΛΟ'),
      col('x:place.holder', 'ΧΡΕΩΜΕΝΟ'),
    ];
    const p = await paperOf(s, cols, recForm({ v: 1, of: 'place', period: { k: 'month' } }));
    const got = body(p.grid, ['ΒΑΣΤΟΣ', 'ΘΕΣΗ', 'ΟΠΛΟ', 'ΧΡΕΩΜΕΝΟ'], 5);
    expect(got.map((r) => r[1])).toEqual([1, 2, 3, 4, 5]);
    expect(got[1]![2]).toBe('W1, W2');
  });

  it('is offered only with a κάτοψη and while «Οπλισμός» is open', () => {
    const s = world();
    expect(offeredThings(s)).toContain('place');
    expect(offeredThings({ ...s, weaponPlans: undefined })).not.toContain('place');
    const closed = { hide: ['weapons'] };
    expect([thingShown(closed, 'place'), idShown(closed, 'place.rack'), idShown(closed, 'wp.free')]).toEqual([
      false,
      false,
      false,
    ]);
  });
});

describe('the two numbers', () => {
  const NUMS = ['wp.free', 'wp.noplace'];
  const nums = (s: AppState) => run(s, day(NUMS));

  it('equal the κάτοψη, on the page and on a values table', () => {
    const s = world();
    const a = armoryNow(s, TODAY, '09:41');
    const free = a.racks.reduce((t, r) => t + r.free, 0);
    const lost = a.noPlace.length + a.off.length;
    expect([free, lost]).toEqual([1, 1]);
    expect(lostText(a)).toMatch(/^1 /);
    expect(rows(nums(s))[0]!.cells).toEqual([free, lost]);
    const at = strengthAt(s.rules, TODAY, WHEN.today, WHEN.now);
    const ctx = vctx(s, TODAY, at, WHEN.today);
    const of = (m: string) => rowValue(s, TODAY, at, { label: m, expr: [{ sign: '+', metric: m }] }, ctx);
    expect(NUMS.map((id) => of('x:' + id))).toEqual([free, lost]);
  });

  it('are empty with no κάτοψη', () => {
    const s = { ...world(), weaponPlans: undefined };
    expect(rows(nums(s))[0]!.cells).toEqual([null, null]);
  });

  it('add up over the offices, one with no κάτοψη among them', () => {
    const s = world();
    const def: TableDef = { v: 1, row: { by: 'office' }, cols: NUMS, period: { k: 'today' } };
    const part = (name: string, st: AppState) => ({ id: name, name, day: TODAY, answer: run(st, def) });
    const parts = [part('α', s), part('β', { ...s, weaponPlans: undefined }), part('γ', s)];
    const m = mergeAnswers(def, catalogueOf(s), parts, { from: TODAY, to: TODAY, ref: TODAY });
    expect(m.ends.find((e) => e.key === 'total')?.cells).toEqual([2, 2]);
    expect(thingCols(s, 'place').length).toBe(11);
  });
});
